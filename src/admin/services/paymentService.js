
import {
  collection,
  onSnapshot,
  doc,
  query,
  where,
  getDocs,
  serverTimestamp,
  runTransaction,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const paymentsRef = collection(db, 'payments')
const clientsRef = collection(db, 'clients')
const contractsRef = collection(db, 'contracts')

function getAmount(value) {
  const amount = Number(value ?? 0)

  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Please enter a valid non-negative financial amount.')
  }

  return amount
}

function getPaymentStatus(totalAmount, paidAmount) {
  if (paidAmount <= 0) return 'Pending'
  if (paidAmount >= totalAmount) return 'Paid'
  return 'Partial'
}

function getPaymentDate(value) {
  if (!value) return new Date()

  if (value instanceof Date) return value

  if (typeof value === 'string') {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)

    if (match) {
      const date = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        12,
      )

      if (!Number.isNaN(date.getTime())) return date
    }

    const parsed = new Date(value)

    if (!Number.isNaN(parsed.getTime())) return parsed
  }

  if (value?.toDate) {
    const date = value.toDate()

    if (!Number.isNaN(date.getTime())) return date
  }

  throw new Error('Please enter a valid payment date.')
}

function getBookingFinancials(booking, paidAmount) {
  const totalAmount = getAmount(booking.totalAmount)

  return {
    totalAmount,
    advancePaid: paidAmount,
    balanceAmount: Math.max(0, totalAmount - paidAmount),
    paymentStatus: getPaymentStatus(totalAmount, paidAmount),
  }
}

function validatePaymentAmount(amount) {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Payment amount must be greater than zero.')
  }
}

function validatePaymentTotal(totalAmount, paidAmount) {
  if (paidAmount > totalAmount) {
    throw new Error(
      'Total payments cannot exceed the booking amount.',
    )
  }

  if (paidAmount < 0) {
    throw new Error('Total payments cannot be negative.')
  }
}

export function subscribeToPayments(callback, onError) {
  return onSnapshot(
    query(paymentsRef),
    (snapshot) => {
      const payments = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      callback(payments)
    },
    onError,
  )
}

export function subscribeToBookingPayments(
  bookingId,
  callback,
  onError,
) {
  const paymentsQuery = query(
    paymentsRef,
    where('bookingId', '==', bookingId),
  )

  return onSnapshot(
    paymentsQuery,
    (snapshot) => {
      const payments = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      callback(payments)
    },
    onError,
  )
}

export async function addPayment(data) {
  const bookingId = data.bookingId

  if (!bookingId) {
    throw new Error('A booking must be selected.')
  }

  const amount = getAmount(data.amount)
  validatePaymentAmount(amount)

  const paymentDate = getPaymentDate(data.paymentDate)

  const bookingRef = doc(db, 'bookings', bookingId)
  const paymentRef = doc(paymentsRef)

  const contractsSnapshotOutside = await getDocs(
    query(contractsRef, where('bookingId', '==', bookingId)),
  )

  const contractRefs = contractsSnapshotOutside.docs.map(
    (item) => item.ref,
  )

  return runTransaction(db, async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef)

    if (!bookingSnapshot.exists()) {
      throw new Error('Booking was not found.')
    }

    const booking = bookingSnapshot.data()
    const clientId = booking.clientId || ''

    let client = null
    let clientRef = null

    if (clientId) {
      clientRef = doc(clientsRef, clientId)

      const clientSnapshot = await transaction.get(clientRef)

      if (!clientSnapshot.exists()) {
        throw new Error('Linked client was not found.')
      }

      client = clientSnapshot.data()
    }

    const contractSnapshots = await Promise.all(
      contractRefs.map((ref) => transaction.get(ref)),
    )

    const currentPaid = getAmount(booking.advancePaid)
    const newPaid = currentPaid + amount
    const totalAmount = getAmount(booking.totalAmount)

    validatePaymentTotal(totalAmount, newPaid)

    const financials = getBookingFinancials(booking, newPaid)

    transaction.set(paymentRef, {
      bookingId,
      clientId,
      clientName: booking.clientName || '',
      amount,
      allocatedAmount: 0,
      paymentDate,
      method: data.method || 'Unspecified',
      type: data.type || 'Payment',
      transactionReference: data.transactionReference || '',
      notes: data.notes || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })

    transaction.update(bookingRef, {
      ...financials,
      updatedAt: serverTimestamp(),
    })

    if (clientRef && client) {
      transaction.update(clientRef, {
        advancePaid: getAmount(client.advancePaid) + amount,
        updatedAt: serverTimestamp(),
      })
    }

    contractSnapshots.forEach((contractSnapshot) => {
      if (contractSnapshot.exists()) {
        transaction.update(contractSnapshot.ref, {
          ...financials,
          updatedAt: serverTimestamp(),
        })
      }
    })

    return paymentRef.id
  })
}

export async function updatePayment(paymentId, data) {
  const paymentRef = doc(paymentsRef, paymentId)

  const paymentSnapshotOutside = await getDocs(
    query(paymentsRef, where('__name__', '==', paymentId)),
  )

  if (paymentSnapshotOutside.empty) {
    throw new Error('Payment record was not found.')
  }

  const existingPayment = paymentSnapshotOutside.docs[0].data()
  const bookingId = existingPayment.bookingId

  if (!bookingId) {
    throw new Error('This payment is not linked to a booking.')
  }

  const bookingRef = doc(db, 'bookings', bookingId)

  const contractsSnapshotOutside = await getDocs(
    query(contractsRef, where('bookingId', '==', bookingId)),
  )

  const contractRefs = contractsSnapshotOutside.docs.map(
    (item) => item.ref,
  )

  const newAmount = getAmount(data.amount)
  validatePaymentAmount(newAmount)

  const paymentDate = getPaymentDate(data.paymentDate)

  return runTransaction(db, async (transaction) => {
    const paymentSnapshot = await transaction.get(paymentRef)
    const bookingSnapshot = await transaction.get(bookingRef)

    if (!paymentSnapshot.exists() || !bookingSnapshot.exists()) {
      throw new Error('Payment or booking was not found.')
    }

    const payment = paymentSnapshot.data()
    const booking = bookingSnapshot.data()

    const allocatedAmount = getAmount(payment.allocatedAmount || 0)

    // Never allow an edit to reduce a payment below its allocations.
    if (newAmount < allocatedAmount) {
      throw new Error(
        `This payment has ₹${allocatedAmount.toLocaleString('en-IN')} allocated to invoices. Remove the invoice allocations before reducing the payment below this amount.`
      )
    }

    const contractSnapshots = await Promise.all(
      contractRefs.map((ref) => transaction.get(ref)),
    )

    const oldAmount = getAmount(payment.amount)
    const difference = newAmount - oldAmount
    const currentPaid = getAmount(booking.advancePaid)
    const updatedPaid = currentPaid + difference
    const totalAmount = getAmount(booking.totalAmount)

    validatePaymentTotal(totalAmount, updatedPaid)

    const financials = getBookingFinancials(booking, updatedPaid)

    let clientRef = null
    let client = null

    if (booking.clientId) {
      clientRef = doc(clientsRef, booking.clientId)

      const clientSnapshot = await transaction.get(clientRef)

      if (!clientSnapshot.exists()) {
        throw new Error('Linked client was not found.')
      }

      client = clientSnapshot.data()
    }

    transaction.update(paymentRef, {
      amount: newAmount,
      paymentDate,
      method: data.method || 'Unspecified',
      type: data.type || 'Payment',
      transactionReference: data.transactionReference || '',
      notes: data.notes || '',
      updatedAt: serverTimestamp(),
    })

    transaction.update(bookingRef, {
      ...financials,
      updatedAt: serverTimestamp(),
    })

    if (clientRef && client) {
      transaction.update(clientRef, {
        advancePaid: Math.max(
          0,
          getAmount(client.advancePaid) + difference,
        ),
        updatedAt: serverTimestamp(),
      })
    }

    contractSnapshots.forEach((contractSnapshot) => {
      if (contractSnapshot.exists()) {
        transaction.update(contractSnapshot.ref, {
          ...financials,
          updatedAt: serverTimestamp(),
        })
      }
    })

    return paymentId
  })
}

export async function deletePayment(paymentId) {
  const paymentRef = doc(paymentsRef, paymentId)

  const paymentSnapshotOutside = await getDocs(
    query(paymentsRef, where('__name__', '==', paymentId)),
  )

  if (paymentSnapshotOutside.empty) {
    throw new Error('Payment record was not found.')
  }

  const payment = paymentSnapshotOutside.docs[0].data()
  const bookingId = payment.bookingId

  if (!bookingId) {
    throw new Error('This payment is not linked to a booking.')
  }

  const bookingRef = doc(db, 'bookings', bookingId)

  const contractsSnapshotOutside = await getDocs(
    query(contractsRef, where('bookingId', '==', bookingId)),
  )

  const contractRefs = contractsSnapshotOutside.docs.map(
    (item) => item.ref,
  )

  return runTransaction(db, async (transaction) => {
    const paymentSnapshot = await transaction.get(paymentRef)
    const bookingSnapshot = await transaction.get(bookingRef)

    if (!paymentSnapshot.exists() || !bookingSnapshot.exists()) {
      throw new Error('Payment or booking was not found.')
    }

    const currentPayment = paymentSnapshot.data()
    const booking = bookingSnapshot.data()

    const allocatedAmount = getAmount(
      currentPayment.allocatedAmount || 0
    )

    // A payment must be unallocated before it can be deleted.
    if (allocatedAmount > 0) {
      throw new Error(
        `This payment has ₹${allocatedAmount.toLocaleString('en-IN')} allocated to invoices. Remove its invoice allocations before deleting this payment.`
      )
    }

    const contractSnapshots = await Promise.all(
      contractRefs.map((ref) => transaction.get(ref)),
    )

    const amount = getAmount(currentPayment.amount)
    const currentPaid = getAmount(booking.advancePaid)
    const updatedPaid = currentPaid - amount

    validatePaymentTotal(
      getAmount(booking.totalAmount),
      updatedPaid,
    )

    const financials = getBookingFinancials(booking, updatedPaid)

    let clientRef = null
    let client = null

    if (booking.clientId) {
      clientRef = doc(clientsRef, booking.clientId)

      const clientSnapshot = await transaction.get(clientRef)

      if (clientSnapshot.exists()) {
        client = clientSnapshot.data()
      }
    }

    transaction.delete(paymentRef)

    transaction.update(bookingRef, {
      ...financials,
      updatedAt: serverTimestamp(),
    })

    if (clientRef && client) {
      transaction.update(clientRef, {
        advancePaid: Math.max(
          0,
          getAmount(client.advancePaid) - amount,
        ),
        updatedAt: serverTimestamp(),
      })
    }

    contractSnapshots.forEach((contractSnapshot) => {
      if (contractSnapshot.exists()) {
        transaction.update(contractSnapshot.ref, {
          ...financials,
          updatedAt: serverTimestamp(),
        })
      }
    })

    return paymentId
  })
}

// One-time migration for bookings with legacy advances.
export async function migrateLegacyAdvance(bookingId) {
  const bookingRef = doc(db, 'bookings', bookingId)

  const existingPaymentsSnapshot = await getDocs(
    query(paymentsRef, where('bookingId', '==', bookingId)),
  )

  const migrationPaymentRef = doc(
    db,
    'payments',
    `legacy_${bookingId}`,
  )

  return runTransaction(db, async (transaction) => {
    const bookingSnapshot = await transaction.get(bookingRef)
    const migrationPaymentSnapshot = await transaction.get(
      migrationPaymentRef,
    )

    if (!bookingSnapshot.exists()) {
      throw new Error('Booking was not found.')
    }

    const booking = bookingSnapshot.data()

    if (booking.legacyAdvanceMigrated) {
      return false
    }

    if (migrationPaymentSnapshot.exists()) {
      transaction.update(bookingRef, {
        legacyAdvanceMigrated: true,
        updatedAt: serverTimestamp(),
      })

      return false
    }

    if (!existingPaymentsSnapshot.empty) {
      transaction.update(bookingRef, {
        legacyAdvanceMigrated: true,
        updatedAt: serverTimestamp(),
      })

      return false
    }

    const advancePaid = getAmount(booking.advancePaid)

    transaction.update(bookingRef, {
      legacyAdvanceMigrated: true,
      updatedAt: serverTimestamp(),
    })

    if (advancePaid <= 0) {
      return false
    }

    transaction.set(migrationPaymentRef, {
      bookingId,
      clientId: booking.clientId || '',
      clientName: booking.clientName || '',
      amount: advancePaid,
      allocatedAmount: 0,
      paymentDate: booking.createdAt?.toDate
        ? booking.createdAt.toDate()
        : new Date(),
      method: 'Unspecified',
      type: 'Legacy Advance',
      transactionReference: '',
      notes:
        'Legacy advance imported. Original payment date and method were unavailable.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      legacy: true,
    })

    return true
  })
}
