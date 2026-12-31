
import {
  collection,
  onSnapshot,
  doc,
  getDoc,
  addDoc,
  serverTimestamp,
  runTransaction,
  query,
  where,
  getDocs,
  limit,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'
import { getAutomationSettings } from './studioSettingsService'
import { createContract } from './contractService'

const bookingsRef = collection(db, 'bookings')
const clientsRef = collection(db, 'clients')
const contractsRef = collection(db, 'contracts')
const paymentsRef = collection(db, 'payments')
const projectsRef = collection(db, 'projects')

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '')
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function findMatchingClient(clients, data) {
  const phone = normalizePhone(data.phone)
  const email = normalizeEmail(data.email)

  if (phone) {
    const match = clients.find(
      (client) => normalizePhone(client.phone) === phone,
    )

    if (match) return match
  }

  if (email) {
    const match = clients.find(
      (client) => normalizeEmail(client.email) === email,
    )

    if (match) return match
  }

  return null
}

function getBookingContactDetails(client) {
  return {
    clientId: client.id,
    clientName: client.name || '',
    phone: client.phone || '',
    email: client.email || '',
  }
}

function getBookingContractDetails(booking) {
  return {
    bookingId: booking.id,
    clientId: booking.clientId || '',
    clientName: booking.clientName || '',
    phone: booking.phone || '',
    email: booking.email || '',
    eventType: booking.eventType || '',
    eventDate: booking.eventDate || '',
    venue: booking.venue || '',
    packageName: booking.packageName || '',
  }
}

function getAmount(value) {
  const amount = Number(value ?? 0)

  if (!Number.isFinite(amount)) {
    throw new Error('Please enter a valid financial amount.')
  }

  return amount
}

function validateBookingAmounts(totalAmount, advancePaid) {
  if (totalAmount < 0 || advancePaid < 0) {
    throw new Error('Booking amounts cannot be negative.')
  }

  if (advancePaid > totalAmount) {
    throw new Error(
      'Initial advance cannot exceed the booking total.',
    )
  }
}

function getBalance(totalAmount, paidAmount) {
  return Math.max(0, totalAmount - paidAmount)
}

function getPaymentStatus(totalAmount, paidAmount) {
  if (paidAmount <= 0) return 'Pending'
  if (paidAmount >= totalAmount) return 'Paid'
  return 'Partial'
}

export function subscribeToBookings(callback, onError) {
  return onSnapshot(
    bookingsRef,
    (snapshot) => {
      const bookings = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      callback(bookings)
    },
    onError,
  )
}

export async function createBooking(data) {
  let matchingClient = null

  if (!data.clientId) {
    const clientsSnapshot = await getDocs(clientsRef)

    const clients = clientsSnapshot.docs.map((item) => ({
      id: item.id,
      ...item.data(),
    }))

    matchingClient = findMatchingClient(clients, data)
  }

  const bookingRef = doc(bookingsRef)
  const paymentRef = doc(paymentsRef)

  return runTransaction(db, async (transaction) => {
    let client = null
    let clientRef = null

    if (data.clientId) {
      clientRef = doc(db, 'clients', data.clientId)
      const clientSnapshot = await transaction.get(clientRef)

      if (!clientSnapshot.exists()) {
        throw new Error('Selected client was not found.')
      }

      client = {
        id: clientSnapshot.id,
        ...clientSnapshot.data(),
      }
    } else if (matchingClient) {
      clientRef = doc(db, 'clients', matchingClient.id)
      const clientSnapshot = await transaction.get(clientRef)

      if (clientSnapshot.exists()) {
        client = {
          id: clientSnapshot.id,
          ...clientSnapshot.data(),
        }
      }
    }

    const totalAmount = getAmount(data.totalAmount)
    const advancePaid = getAmount(data.advancePaid)

    validateBookingAmounts(totalAmount, advancePaid)

    const balanceAmount = getBalance(totalAmount, advancePaid)

    if (!client) {
      clientRef = doc(clientsRef)

      client = {
        id: clientRef.id,
        name: data.clientName || '',
        phone: data.phone || '',
        email: data.email || '',
        status: 'Active',
        totalAmount,
        advancePaid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }

      transaction.set(clientRef, client)
    } else {
      transaction.update(clientRef, {
        totalAmount: getAmount(client.totalAmount) + totalAmount,
        advancePaid: getAmount(client.advancePaid) + advancePaid,
        updatedAt: serverTimestamp(),
      })
    }

    const bookingData = {
      ...data,
      ...getBookingContactDetails(client),
      totalAmount,
      advancePaid,
      balanceAmount,
      bookingStatus: data.bookingStatus || 'Confirmed',
      paymentStatus: getPaymentStatus(totalAmount, advancePaid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }

    transaction.set(bookingRef, bookingData)

    // Record the initial advance as a real payment transaction.
    if (advancePaid > 0) {
      transaction.set(paymentRef, {
        bookingId: bookingRef.id,
        clientId: client.id,
        clientName: client.name || data.clientName || '',
        amount: advancePaid,
        paymentDate: serverTimestamp(),
        method: data.initialPaymentMethod || 'Unspecified',
        type: 'Advance',
        transactionReference: '',
        notes: 'Initial payment recorded during booking creation.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    }

    return bookingRef.id
  }).then(async (bookingId) => {
    try {
      await ensureBookingOperations(bookingId)
    } catch (error) {
      console.error('Booking follow-on records could not be created:', error)
    }

    return bookingId
  })
}

async function findLinkedProject(bookingId) {
  const snapshot = await getDocs(
    query(projectsRef, where('bookingId', '==', bookingId), limit(1)),
  )

  return snapshot.empty ? null : snapshot.docs[0]
}

export async function ensureBookingOperations(bookingId) {
  if (!bookingId) return

  const bookingSnapshot = await getDoc(doc(db, 'bookings', bookingId))
  if (!bookingSnapshot.exists()) return

  const booking = {
    id: bookingSnapshot.id,
    ...bookingSnapshot.data(),
  }

  const automations = await getAutomationSettings()
  const linkedProject = await findLinkedProject(bookingId)

  if (automations.autoCreateProject && !linkedProject) {
    const projectRef = await addDoc(projectsRef, {
      bookingId: booking.id,
      clientId: booking.clientId || '',
      clientName: booking.clientName || '',
      phone: booking.phone || '',
      email: booking.email || '',
      projectName: `${booking.clientName || 'Client'} ${booking.eventType || 'Photography'}`.trim(),
      eventType: booking.eventType || '',
      eventDate: booking.eventDate || '',
      venue: booking.venue || '',
      projectStatus: 'Not Started',
      deliveryDate: '',
      notes: booking.notes || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })

    await runTransaction(db, async (transaction) => {
      const latestBooking = await transaction.get(bookingSnapshot.ref)
      if (!latestBooking.exists()) return

      transaction.update(bookingSnapshot.ref, {
        projectId: projectRef.id,
        updatedAt: serverTimestamp(),
      })
    })
  }

  if (automations.autoCreateContract && !booking.contractId) {
    try {
      await createContract({
        bookingId: booking.id,
        clientId: booking.clientId || '',
        clientName: booking.clientName || '',
        phone: booking.phone || '',
        email: booking.email || '',
        eventType: booking.eventType || '',
        eventDate: booking.eventDate || '',
        venue: booking.venue || '',
        packageName: booking.packageName || '',
        totalAmount: booking.totalAmount || 0,
        advancePaid: booking.advancePaid || 0,
        contractTitle: 'Photography Service Agreement',
        contractNumber: '',
        contractDate: new Date().toISOString().slice(0, 10),
        signingDate: '',
        contractStatus: 'Draft',
        terms: '',
        notes: 'Draft contract created automatically from the booking.',
      })
    } catch (error) {
      if (!String(error.message || '').includes('already exists')) {
        throw error
      }
    }
  }
}

export async function backfillMissingBookingLinks(maxBookings = 20) {
  const snapshot = await getDocs(query(bookingsRef, limit(maxBookings)))
  let updated = 0

  for (const bookingDoc of snapshot.docs) {
    const booking = bookingDoc.data()
    const linkedProject = await findLinkedProject(bookingDoc.id)
    const needsProject = !linkedProject
    const needsContract = !booking.contractId

    if (!needsProject && !needsContract) continue

    await ensureBookingOperations(bookingDoc.id)
    updated += 1
  }

  return {
    checked: snapshot.size,
    updated,
  }
}

export async function updateBooking(bookingId, data) {
  const bookingRef = doc(db, 'bookings', bookingId)

  // Fetch client matching data and linked document references
  // outside the transaction.
  const [clientsSnapshot, paymentsSnapshotOutside, contractsSnapshotOutside] =
    await Promise.all([
      getDocs(clientsRef),
      getDocs(query(paymentsRef, where('bookingId', '==', bookingId))),
      getDocs(query(contractsRef, where('bookingId', '==', bookingId))),
    ])

  const clients = clientsSnapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }))

  const matchingClient = findMatchingClient(clients, data)

  const paymentRefs = paymentsSnapshotOutside.docs.map((item) => item.ref)
  const contractRefs = contractsSnapshotOutside.docs.map((item) => item.ref)

  return runTransaction(db, async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef)

    if (!bookingSnapshot.exists()) {
      throw new Error('Booking was not found.')
    }

    const existingBooking = {
      id: bookingSnapshot.id,
      ...bookingSnapshot.data(),
    }

    const oldClientId = existingBooking.clientId || ''

    const targetClientId =
      data.clientId || oldClientId || matchingClient?.id || ''

    const oldClientRef = oldClientId
      ? doc(db, 'clients', oldClientId)
      : null

    const targetClientRef = targetClientId
      ? doc(db, 'clients', targetClientId)
      : null

    // Read individual documents, not queries, inside transactions.
    const reads = []

    if (oldClientRef) reads.push(transaction.get(oldClientRef))

    if (targetClientRef && targetClientId !== oldClientId) {
      reads.push(transaction.get(targetClientRef))
    }

    paymentRefs.forEach((ref) => reads.push(transaction.get(ref)))
    contractRefs.forEach((ref) => reads.push(transaction.get(ref)))

    const snapshots = await Promise.all(reads)

    let index = 0

    let oldClientSnapshot = null
    let targetClientSnapshot = null

    if (oldClientRef) {
      oldClientSnapshot = snapshots[index++]
    }

    if (targetClientRef && targetClientId !== oldClientId) {
      targetClientSnapshot = snapshots[index++]
    } else if (targetClientRef && targetClientId === oldClientId) {
      targetClientSnapshot = oldClientSnapshot
    }

    const paymentSnapshots = snapshots.slice(
      index,
      index + paymentRefs.length,
    )

    index += paymentRefs.length

    const contractSnapshots = snapshots.slice(
      index,
      index + contractRefs.length,
    )

    let client = null
    let newClientRef = null

    if (targetClientSnapshot?.exists()) {
      client = {
        id: targetClientSnapshot.id,
        ...targetClientSnapshot.data(),
      }
    } else if (targetClientId) {
      throw new Error('Selected client was not found.')
    } else {
      newClientRef = doc(clientsRef)

      client = {
        id: newClientRef.id,
        name: data.clientName || '',
        phone: data.phone || '',
        email: data.email || '',
        status: 'Active',
        totalAmount: 0,
        advancePaid: 0,
        createdAt: serverTimestamp(),
      }
    }

    if (oldClientId && !oldClientSnapshot?.exists()) {
      throw new Error('The original linked client was not found.')
    }

    const oldTotal = getAmount(existingBooking.totalAmount)
    const paidAmount = getAmount(existingBooking.advancePaid)

    const totalAmount = getAmount(
      data.totalAmount ?? existingBooking.totalAmount,
    )

    if (totalAmount < 0) {
      throw new Error('Booking total cannot be negative.')
    }

    const balanceAmount = getBalance(totalAmount, paidAmount)

    const updatedBooking = {
      ...existingBooking,
      ...data,
      ...getBookingContactDetails(client),
      totalAmount,
      advancePaid: paidAmount,
      balanceAmount,
      paymentStatus: getPaymentStatus(totalAmount, paidAmount),
      updatedAt: serverTimestamp(),
    }

    const sameClient = oldClientId === client.id

    // Remove the booking totals from the previous client
    // when the booking is reassigned.
    if (
      oldClientId &&
      !sameClient &&
      oldClientSnapshot?.exists()
    ) {
      const oldClient = oldClientSnapshot.data()

      transaction.update(oldClientRef, {
        totalAmount: Math.max(
          0,
          getAmount(oldClient.totalAmount) - oldTotal,
        ),
        advancePaid: Math.max(
          0,
          getAmount(oldClient.advancePaid) - paidAmount,
        ),
        updatedAt: serverTimestamp(),
      })
    }

    // Update the new or existing client's totals.
    if (newClientRef) {
      transaction.set(newClientRef, {
        ...client,
        totalAmount,
        advancePaid: paidAmount,
        updatedAt: serverTimestamp(),
      })
    } else {
      const previousClientTotal = getAmount(client.totalAmount)
      const previousClientAdvance = getAmount(client.advancePaid)

      transaction.update(targetClientRef, {
        totalAmount: sameClient
          ? Math.max(0, previousClientTotal - oldTotal + totalAmount)
          : previousClientTotal + totalAmount,

        advancePaid: sameClient
          ? previousClientAdvance
          : previousClientAdvance + paidAmount,

        updatedAt: serverTimestamp(),
      })
    }

    transaction.update(bookingRef, updatedBooking)

    // Update payment ownership if the booking changes clients.
    paymentSnapshots.forEach((paymentSnapshot) => {
      if (paymentSnapshot.exists()) {
        transaction.update(paymentSnapshot.ref, {
          clientId: client.id,
          clientName: client.name || '',
          updatedAt: serverTimestamp(),
        })
      }
    })

    // Synchronize linked contracts.
    contractSnapshots.forEach((contractSnapshot) => {
      if (contractSnapshot.exists()) {
        transaction.update(contractSnapshot.ref, {
          ...getBookingContractDetails({
            ...updatedBooking,
            id: bookingId,
          }),
          totalAmount,
          advancePaid: paidAmount,
          balanceAmount,
          paymentStatus: updatedBooking.paymentStatus,
          updatedAt: serverTimestamp(),
        })
      }
    })

    return bookingId
  })
}

export async function deleteBooking(bookingId) {
  const linkedContractsQuery = query(
    contractsRef,
    where('bookingId', '==', bookingId),
  )

  const linkedPaymentsQuery = query(
    paymentsRef,
    where('bookingId', '==', bookingId),
  )

  const [contractsSnapshot, paymentsSnapshot] = await Promise.all([
    getDocs(linkedContractsQuery),
    getDocs(linkedPaymentsQuery),
  ])

  const contractRefsToCheck = contractsSnapshot.docs.map((item) => item.ref)
  const paymentRefsToCheck = paymentsSnapshot.docs.map((item) => item.ref)

  return runTransaction(db, async (transaction) => {
    const bookingRef = doc(db, 'bookings', bookingId)
    const bookingSnapshot = await transaction.get(bookingRef)

    if (!bookingSnapshot.exists()) {
      return
    }

    // Recheck linked records inside the transaction.
    const linkedRecordReads = [
      ...contractRefsToCheck.map((ref) => transaction.get(ref)),
      ...paymentRefsToCheck.map((ref) => transaction.get(ref)),
    ]

    const linkedRecordSnapshots = await Promise.all(linkedRecordReads)

    const checkedContracts = linkedRecordSnapshots.slice(
      0,
      contractRefsToCheck.length,
    )

    const checkedPayments = linkedRecordSnapshots.slice(
      contractRefsToCheck.length,
    )

    if (checkedContracts.some((item) => item.exists())) {
      throw new Error(
        'This booking has linked contracts. Delete or unlink the contracts first.',
      )
    }

    if (checkedPayments.some((item) => item.exists())) {
      throw new Error(
        'This booking has payment records. Remove its payment records first.',
      )
    }

    const booking = bookingSnapshot.data()
    const clientId = booking.clientId

    if (clientId) {
      const clientRef = doc(db, 'clients', clientId)
      const clientSnapshot = await transaction.get(clientRef)

      if (clientSnapshot.exists()) {
        const client = clientSnapshot.data()

        transaction.update(clientRef, {
          totalAmount: Math.max(
            0,
            getAmount(client.totalAmount) - getAmount(booking.totalAmount),
          ),
          advancePaid: Math.max(
            0,
            getAmount(client.advancePaid) - getAmount(booking.advancePaid),
          ),
          updatedAt: serverTimestamp(),
        })
      }
    }

    transaction.delete(bookingRef)
  })
}
