
import {
  collection,
  onSnapshot,
  doc,
  serverTimestamp,
  runTransaction,
  query,
  where,
  getDocs,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const contractsRef = collection(db, 'contracts')

function getAmount(value) {
  const amount = Number(value ?? 0)

  if (!Number.isFinite(amount)) {
    throw new Error('Please enter a valid financial amount.')
  }

  return amount
}

function validateContractFinancials(totalAmount, advancePaid) {
  if (totalAmount < 0 || advancePaid < 0) {
    throw new Error('Contract amounts cannot be negative.')
  }

  if (advancePaid > totalAmount) {
    throw new Error(
      'Advance paid cannot exceed the contract total.',
    )
  }
}

function getPaymentStatus(totalAmount, advancePaid) {
  if (advancePaid <= 0) return 'Pending'
  if (advancePaid >= totalAmount) return 'Paid'
  return 'Partial'
}

// Fields copied from the linked booking.
function getBookingDetails(booking) {
  const totalAmount = getAmount(booking.totalAmount)
  const advancePaid = getAmount(booking.advancePaid)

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
    totalAmount,
    advancePaid,
    balanceAmount: Math.max(0, totalAmount - advancePaid),
    paymentStatus: getPaymentStatus(totalAmount, advancePaid),
  }
}

// Fields copied from a client when no booking is linked.
function getClientDetails(client, clientId) {
  return {
    bookingId: '',
    clientId,
    clientName: client.name || '',
    phone: client.phone || '',
    email: client.email || '',
  }
}

// Subscribe to all contracts.
export function subscribeToContracts(callback, onError) {
  return onSnapshot(
    contractsRef,
    (snapshot) => {
      const contracts = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      callback(contracts)
    },
    onError,
  )
}

// Create a contract and prevent duplicate contracts for a booking.
export async function createContract(data) {
  const contractRef = doc(contractsRef)

  // Check for legacy contracts already linked to this booking.
  if (data.bookingId) {
    const existingContractsQuery = query(
      contractsRef,
      where('bookingId', '==', data.bookingId),
    )

    const existingContractsSnapshot = await getDocs(
      existingContractsQuery,
    )

    if (!existingContractsSnapshot.empty) {
      throw new Error(
        'A contract already exists for this booking.',
      )
    }
  }

  return runTransaction(db, async (transaction) => {
    let linkedDetails

    if (data.bookingId) {
      const bookingRef = doc(db, 'bookings', data.bookingId)
      const bookingSnapshot = await transaction.get(bookingRef)

      if (!bookingSnapshot.exists()) {
        throw new Error('The selected booking could not be found.')
      }

      const booking = {
        id: bookingSnapshot.id,
        ...bookingSnapshot.data(),
      }

      // Transactional duplicate protection.
      if (booking.contractId) {
        throw new Error(
          'A contract already exists for this booking.',
        )
      }

      linkedDetails = getBookingDetails(booking)

      // Reserve this booking for this contract.
      transaction.update(bookingRef, {
        contractId: contractRef.id,
        updatedAt: serverTimestamp(),
      })
    } else if (data.clientId) {
      const clientRef = doc(db, 'clients', data.clientId)
      const clientSnapshot = await transaction.get(clientRef)

      if (!clientSnapshot.exists()) {
        throw new Error('The selected client could not be found.')
      }

      linkedDetails = getClientDetails(
        clientSnapshot.data(),
        clientSnapshot.id,
      )
    }

    const contractData = {
      ...data,
      ...linkedDetails,
      contractStatus: data.contractStatus || 'Draft',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }

    // Client-only contracts may use manually entered financials.
    if (!data.bookingId) {
      const totalAmount = getAmount(data.totalAmount)
      const advancePaid = getAmount(data.advancePaid)

      validateContractFinancials(totalAmount, advancePaid)

      contractData.totalAmount = totalAmount
      contractData.advancePaid = advancePaid
      contractData.balanceAmount = Math.max(
        0,
        totalAmount - advancePaid,
      )
      contractData.paymentStatus = getPaymentStatus(
        totalAmount,
        advancePaid,
      )
    }

    transaction.set(contractRef, contractData)

    return contractRef.id
  })
}

// Update a contract and safely maintain booking references.
export async function updateContract(contractId, data) {
  const contractRef = doc(db, 'contracts', contractId)

  return runTransaction(db, async (transaction) => {
    // Read the contract first.
    const contractSnapshot = await transaction.get(contractRef)

    if (!contractSnapshot.exists()) {
      throw new Error('Contract not found.')
    }

    const existingContract = contractSnapshot.data()

    const oldBookingId = existingContract.bookingId || ''

    const newBookingId =
      data.bookingId !== undefined
        ? data.bookingId || ''
        : oldBookingId

    let oldBookingRef = null
    let oldBookingSnapshot = null

    let newBookingRef = null
    let newBookingSnapshot = null

    // Read the previous booking if it exists.
    if (oldBookingId) {
      oldBookingRef = doc(db, 'bookings', oldBookingId)
      oldBookingSnapshot = await transaction.get(oldBookingRef)
    }

    // Read the new booking only if it differs from the old one.
    if (newBookingId && newBookingId !== oldBookingId) {
      newBookingRef = doc(db, 'bookings', newBookingId)
      newBookingSnapshot = await transaction.get(newBookingRef)
    } else if (newBookingId) {
      // The contract is staying linked to the same booking.
      newBookingRef = oldBookingRef
      newBookingSnapshot = oldBookingSnapshot
    }

    let linkedDetails

    // Handle booking reassignment or maintaining the existing link.
    if (newBookingId) {
      if (!newBookingSnapshot?.exists()) {
        throw new Error('The linked booking could not be found.')
      }

      const booking = {
        id: newBookingSnapshot.id,
        ...newBookingSnapshot.data(),
      }

      // Prevent linking this contract to another contract's booking.
      if (
        booking.contractId &&
        booking.contractId !== contractId
      ) {
        throw new Error(
          'This booking already has another contract.',
        )
      }

      linkedDetails = getBookingDetails(booking)
    } else {
      // Handle client-only contracts or unlinking a booking.
      const clientId =
        data.clientId !== undefined
          ? data.clientId
          : existingContract.clientId || ''

      if (clientId) {
        const clientRef = doc(db, 'clients', clientId)
        const clientSnapshot = await transaction.get(clientRef)

        if (!clientSnapshot.exists()) {
          throw new Error('The linked client could not be found.')
        }

        linkedDetails = getClientDetails(
          clientSnapshot.data(),
          clientSnapshot.id,
        )
      } else {
        linkedDetails = {
          bookingId: '',
          clientId: '',
          clientName: '',
          phone: '',
          email: '',
        }
      }
    }

    // All transaction reads are completed before any writes.

    // Release the previous booking if the contract is being moved
    // or detached from it.
    if (
      oldBookingId &&
      oldBookingId !== newBookingId &&
      oldBookingSnapshot?.exists() &&
      oldBookingSnapshot.data().contractId === contractId
    ) {
      transaction.update(oldBookingRef, {
        contractId: '',
        updatedAt: serverTimestamp(),
      })
    }

    // Reserve or maintain the new booking reference.
    if (newBookingId && newBookingSnapshot?.exists()) {
      transaction.update(newBookingRef, {
        contractId,
        updatedAt: serverTimestamp(),
      })
    }

    const updatedContract = {
      ...data,
      ...linkedDetails,
      updatedAt: serverTimestamp(),
    }

    // Booking-linked financial values always come from the booking.
    // Client-only contracts retain manually entered financial values.
    if (!newBookingId) {
      const totalAmount = getAmount(
        data.totalAmount ?? existingContract.totalAmount,
      )

      const advancePaid = getAmount(
        data.advancePaid ?? existingContract.advancePaid,
      )

      validateContractFinancials(totalAmount, advancePaid)

      updatedContract.totalAmount = totalAmount
      updatedContract.advancePaid = advancePaid
      updatedContract.balanceAmount = Math.max(
        0,
        totalAmount - advancePaid,
      )
      updatedContract.paymentStatus = getPaymentStatus(
        totalAmount,
        advancePaid,
      )
    }

    transaction.update(contractRef, updatedContract)

    return contractId
  })
}

export async function markContractSent(contractId) {
  const contractRef = doc(db, 'contracts', contractId)

  return runTransaction(db, async (transaction) => {
    const contractSnapshot = await transaction.get(contractRef)

    if (!contractSnapshot.exists()) {
      throw new Error('Contract not found.')
    }

    const contract = contractSnapshot.data()
    const status = contract.contractStatus || 'Draft'

    if (status === 'Cancelled') {
      throw new Error('A cancelled contract cannot be sent.')
    }

    if (status !== 'Draft') {
      return status
    }

    transaction.update(contractRef, {
      contractStatus: 'Sent',
      updatedAt: serverTimestamp(),
    })

    return 'Sent'
  })
}

// Delete the contract and release its linked booking.
export async function deleteContract(contractId) {
  const contractRef = doc(db, 'contracts', contractId)

  return runTransaction(db, async (transaction) => {
    const contractSnapshot = await transaction.get(contractRef)

    if (!contractSnapshot.exists()) {
      throw new Error('Contract not found.')
    }

    const contract = contractSnapshot.data()
    const bookingId = contract.bookingId || ''

    let bookingRef = null
    let bookingSnapshot = null

    if (bookingId) {
      bookingRef = doc(db, 'bookings', bookingId)
      bookingSnapshot = await transaction.get(bookingRef)
    }

    // Only release the marker if this contract owns it.
    if (
      bookingSnapshot?.exists() &&
      bookingSnapshot.data().contractId === contractId
    ) {
      transaction.update(bookingRef, {
        contractId: '',
        updatedAt: serverTimestamp(),
      })
    }

    transaction.delete(contractRef)

    return contractId
  })
}
