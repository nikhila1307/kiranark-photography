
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

const invoicesRef = collection(db, 'invoices')
const bookingsRef = collection(db, 'bookings')
const paymentsRef = collection(db, 'payments')
const countersRef = collection(db, 'invoiceCounters')
const invoicePaymentsRef = collection(db, 'invoicePayments')

function getAmount(value) {
  const amount = Number(value ?? 0)

  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Please enter a valid non-negative amount.')
  }

  return amount
}

function roundAmount(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function getToday() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function getYear(value) {
  const year = String(value || getToday()).slice(0, 4)

  if (!/^\d{4}$/.test(year)) {
    throw new Error('Please enter a valid invoice date.')
  }

  return year
}

function getBalance(totalAmount, paidAmount) {
  return roundAmount(Math.max(0, totalAmount - paidAmount))
}

function getInvoiceStatus(data, totalAmount, paidAmount) {
  const balance = getBalance(totalAmount, paidAmount)

  if (balance <= 0.009 && totalAmount > 0) {
    return 'Paid'
  }

  if (paidAmount > 0) {
    return 'Partially Paid'
  }

  if (data.invoiceStatus === 'Draft') {
    return 'Draft'
  }

  if (data.dueDate && data.dueDate < getToday()) {
    return 'Overdue'
  }

  return data.invoiceStatus === 'Sent' ? 'Sent' : 'Draft'
}

function validateInvoice(data) {
  if (!data.clientName?.trim()) {
    throw new Error('Client name is required.')
  }

  if (!data.invoiceDate) {
    throw new Error('Invoice date is required.')
  }

  getYear(data.invoiceDate)

  if (!Array.isArray(data.lineItems) || data.lineItems.length === 0) {
    throw new Error('Please add at least one invoice item.')
  }

  data.lineItems.forEach((item) => {
    if (!item.description?.trim()) {
      throw new Error('Every invoice item needs a description.')
    }

    const quantity = Number(item.quantity ?? 1)
    const rate = Number(item.rate ?? 0)

    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error('Item quantity must be greater than zero.')
    }

    if (!Number.isFinite(rate) || rate < 0) {
      throw new Error('Item rate cannot be negative.')
    }
  })

  const gstRate = data.gstEnabled
    ? getAmount(data.gstRate ?? 18)
    : 0

  if (gstRate > 100) {
    throw new Error('GST rate cannot exceed 100%.')
  }

  if (!['CGST_SGST', 'IGST'].includes(data.gstType || 'CGST_SGST')) {
    throw new Error('Please select a valid GST type.')
  }
}

/**
 * Calculate invoice subtotal, GST and final amount.
 *
 * CGST_SGST = Intra-state
 * IGST = Inter-state
 */
export function calculateInvoiceTotals(data = {}) {
  const lineItems = Array.isArray(data.lineItems)
    ? data.lineItems
    : []

  const subtotal = roundAmount(
    lineItems.length > 0
      ? lineItems.reduce((sum, item) => {
          const quantity = getAmount(item.quantity ?? 1)
          const rate = getAmount(item.rate ?? 0)

          return sum + quantity * rate
        }, 0)
      : getAmount(data.subtotal ?? 0),
  )

  const gstEnabled = Boolean(data.gstEnabled)

  const gstRate = gstEnabled
    ? getAmount(data.gstRate ?? 18)
    : 0

  if (gstRate > 100) {
    throw new Error('GST rate cannot exceed 100%.')
  }

  const gstType = data.gstType || 'CGST_SGST'
  const gstAmount = roundAmount(subtotal * gstRate / 100)

  let cgstAmount = 0
  let sgstAmount = 0
  let igstAmount = 0

  if (gstEnabled) {
    if (gstType === 'IGST') {
      igstAmount = gstAmount
    } else {
      cgstAmount = roundAmount(gstAmount / 2)
      sgstAmount = roundAmount(gstAmount - cgstAmount)
    }
  }

  const totalAmount = roundAmount(
    subtotal + cgstAmount + sgstAmount + igstAmount,
  )

  const paidAmount = getAmount(data.paidAmount ?? 0)

  if (paidAmount > totalAmount) {
    throw new Error('Paid amount cannot exceed the invoice total.')
  }

  return {
    subtotal,
    gstEnabled,
    gstRate,
    gstType,
    cgstAmount,
    sgstAmount,
    igstAmount,
    gstAmount,
    totalAmount,
    paidAmount,
    balanceAmount: getBalance(totalAmount, paidAmount),
  }
}

/**
 * Subscribe to invoices.
 */
export function subscribeToInvoices(callback, onError) {
  return onSnapshot(
    invoicesRef,
    (snapshot) => {
      const invoices = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      invoices.sort((a, b) => {
        return String(b.invoiceDate || '').localeCompare(
          String(a.invoiceDate || ''),
        )
      })

      callback(invoices)
    },
    onError,
  )
}

/**
 * Subscribe to allocations for one invoice.
 */
export function subscribeToInvoicePayments(
  invoiceId,
  callback,
  onError,
) {
  const allocationsQuery = query(
    invoicePaymentsRef,
    where('invoiceId', '==', invoiceId),
  )

  return onSnapshot(
    allocationsQuery,
    (snapshot) => {
      const allocations = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      allocations.sort((a, b) => {
        const dateA = a.paymentDate?.toDate
          ? a.paymentDate.toDate().getTime()
          : new Date(a.paymentDate || 0).getTime()

        const dateB = b.paymentDate?.toDate
          ? b.paymentDate.toDate().getTime()
          : new Date(b.paymentDate || 0).getTime()

        return dateB - dateA
      })

      callback(allocations)
    },
    onError,
  )
}

export async function getInvoicePayments(invoiceId) {
  const allocationsQuery = query(
    invoicePaymentsRef,
    where('invoiceId', '==', invoiceId),
  )

  const snapshot = await getDocs(allocationsQuery)

  return snapshot.docs
    .map((item) => ({
      id: item.id,
      ...item.data(),
    }))
    .sort((a, b) => {
      const dateA = a.paymentDate?.toDate
        ? a.paymentDate.toDate().getTime()
        : new Date(a.paymentDate || 0).getTime()

      const dateB = b.paymentDate?.toDate
        ? b.paymentDate.toDate().getTime()
        : new Date(b.paymentDate || 0).getTime()

      return dateB - dateA
    })
}

/**
 * Create an invoice with a sequential yearly invoice number.
 */
export async function createInvoice(data) {
  validateInvoice(data)

  const year = getYear(data.invoiceDate)

  const counterRef = doc(countersRef, year)
  const invoiceRef = doc(invoicesRef)

  const bookingRef = data.bookingId
    ? doc(bookingsRef, data.bookingId)
    : null

  return runTransaction(db, async (transaction) => {
    const reads = [
      transaction.get(counterRef),
      ...(bookingRef ? [transaction.get(bookingRef)] : []),
    ]

    const snapshots = await Promise.all(reads)

    const counterSnapshot = snapshots[0]
    const bookingSnapshot = bookingRef ? snapshots[1] : null

    if (bookingRef && !bookingSnapshot.exists()) {
      throw new Error('The linked booking was not found.')
    }

    const nextNumber = counterSnapshot.exists()
      ? Number(counterSnapshot.data().lastNumber || 0) + 1
      : 1

    const invoiceNumber =
      `KAR-INV-${year}-${String(nextNumber).padStart(4, '0')}`

    const totals = calculateInvoiceTotals({
      ...data,
      paidAmount: 0,
    })

    const invoiceData = {
      ...data,
      ...totals,
      invoiceNumber,
      clientName: data.clientName.trim(),
      invoiceStatus: data.invoiceStatus || 'Draft',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }

    transaction.set(counterRef, {
      year: Number(year),
      lastNumber: nextNumber,
      updatedAt: serverTimestamp(),
    })

    transaction.set(invoiceRef, invoiceData)

    return {
      id: invoiceRef.id,
      invoiceNumber,
    }
  })
}

/**
 * Update an invoice without changing its payment allocations.
 */
export async function updateInvoice(invoiceId, data) {
  validateInvoice(data)

  const invoiceRef = doc(invoicesRef, invoiceId)

  const bookingRef = data.bookingId
    ? doc(bookingsRef, data.bookingId)
    : null

  const allocationsQuery = query(
    invoicePaymentsRef,
    where('invoiceId', '==', invoiceId),
  )

  const allocationSnapshot = await getDocs(allocationsQuery)

  return runTransaction(db, async (transaction) => {
    const reads = [
      transaction.get(invoiceRef),
      ...(bookingRef ? [transaction.get(bookingRef)] : []),
    ]

    const snapshots = await Promise.all(reads)

    const invoiceSnapshot = snapshots[0]
    const bookingSnapshot = bookingRef ? snapshots[1] : null

    if (!invoiceSnapshot.exists()) {
      throw new Error('Invoice was not found.')
    }

    if (bookingRef && !bookingSnapshot.exists()) {
      throw new Error('The linked booking was not found.')
    }

    const existingInvoice = invoiceSnapshot.data()

    if (
      allocationSnapshot.size > 0 &&
      existingInvoice.bookingId !== data.bookingId
    ) {
      throw new Error(
        'Remove the allocated payments before changing the linked booking.',
      )
    }

    const updatedData = {
      ...existingInvoice,
      ...data,
      paidAmount: existingInvoice.paidAmount || 0,
    }

    const totals = calculateInvoiceTotals(updatedData)

    transaction.update(invoiceRef, {
      ...data,
      ...totals,
      clientName: updatedData.clientName.trim(),
      invoiceNumber: existingInvoice.invoiceNumber,
      invoiceStatus: getInvoiceStatus(
        updatedData,
        totals.totalAmount,
        totals.paidAmount,
      ),
      updatedAt: serverTimestamp(),
    })

    return invoiceId
  })
}

/**
 * Allocate an existing booking payment to an invoice.
 *
 * Does not create a payment or change booking balances.
 */
export async function allocatePaymentToInvoice({
  invoiceId,
  paymentId,
  amount,
}) {
  const allocationAmount = roundAmount(getAmount(amount))

  if (allocationAmount <= 0) {
    throw new Error('Allocation amount must be greater than zero.')
  }

  const invoiceRef = doc(invoicesRef, invoiceId)
  const paymentRef = doc(paymentsRef, paymentId)
  const allocationRef = doc(invoicePaymentsRef)

  return runTransaction(db, async (transaction) => {
    const [invoiceSnapshot, paymentSnapshot] = await Promise.all([
      transaction.get(invoiceRef),
      transaction.get(paymentRef),
    ])

    if (!invoiceSnapshot.exists()) {
      throw new Error('Invoice was not found.')
    }

    if (!paymentSnapshot.exists()) {
      throw new Error('Payment was not found.')
    }

    const invoice = invoiceSnapshot.data()
    const payment = paymentSnapshot.data()

    if (!invoice.bookingId) {
      throw new Error('This invoice is not linked to a booking.')
    }

    if (invoice.bookingId !== payment.bookingId) {
      throw new Error(
        'The payment and invoice must belong to the same booking.',
      )
    }

    const paymentAmount = getAmount(payment.amount)
    const alreadyAllocated = getAmount(payment.allocatedAmount || 0)
    const invoicePaid = getAmount(invoice.paidAmount || 0)

    const availablePayment = roundAmount(
      paymentAmount - alreadyAllocated,
    )

    const invoiceBalance = getBalance(
      getAmount(invoice.totalAmount),
      invoicePaid,
    )

    if (allocationAmount > availablePayment + 0.009) {
      throw new Error(
        `Only ₹${availablePayment.toLocaleString('en-IN')} is available from this payment.`,
      )
    }

    if (allocationAmount > invoiceBalance + 0.009) {
      throw new Error(
        `The invoice has only ₹${invoiceBalance.toLocaleString('en-IN')} outstanding.`,
      )
    }

    const newPaidAmount = roundAmount(
      invoicePaid + allocationAmount,
    )

    const newAllocatedAmount = roundAmount(
      alreadyAllocated + allocationAmount,
    )

    const newBalanceAmount = getBalance(
      getAmount(invoice.totalAmount),
      newPaidAmount,
    )

    transaction.set(allocationRef, {
      invoiceId,
      paymentId,
      bookingId: invoice.bookingId,
      clientId: invoice.clientId || payment.clientId || null,
      amount: allocationAmount,
      paymentDate: payment.paymentDate || null,
      method: payment.method || 'Unspecified',
      transactionReference: payment.transactionReference || '',
      createdAt: serverTimestamp(),
    })

    transaction.update(paymentRef, {
      allocatedAmount: newAllocatedAmount,
      updatedAt: serverTimestamp(),
    })

    transaction.update(invoiceRef, {
      paidAmount: newPaidAmount,
      balanceAmount: newBalanceAmount,
      invoiceStatus: getInvoiceStatus(
        {
          ...invoice,
          paidAmount: newPaidAmount,
          balanceAmount: newBalanceAmount,
        },
        getAmount(invoice.totalAmount),
        newPaidAmount,
      ),
      updatedAt: serverTimestamp(),
    })

    return {
      allocationId: allocationRef.id,
      paidAmount: newPaidAmount,
      balanceAmount: newBalanceAmount,
    }
  })
}

/**
 * Remove an allocation and restore the available payment amount.
 */
export async function removeInvoicePayment(allocationId) {
  const allocationRef = doc(invoicePaymentsRef, allocationId)

  return runTransaction(db, async (transaction) => {
    const allocationSnapshot = await transaction.get(allocationRef)

    if (!allocationSnapshot.exists()) {
      throw new Error('Payment allocation was not found.')
    }

    const allocation = allocationSnapshot.data()

    const invoiceRef = doc(invoicesRef, allocation.invoiceId)
    const paymentRef = doc(paymentsRef, allocation.paymentId)

    const [invoiceSnapshot, paymentSnapshot] = await Promise.all([
      transaction.get(invoiceRef),
      transaction.get(paymentRef),
    ])

    if (!invoiceSnapshot.exists()) {
      throw new Error('The linked invoice was not found.')
    }

    if (!paymentSnapshot.exists()) {
      throw new Error('The original payment was not found.')
    }

    const invoice = invoiceSnapshot.data()
    const payment = paymentSnapshot.data()

    const amount = getAmount(allocation.amount)

    const newPaidAmount = roundAmount(
      Math.max(0, getAmount(invoice.paidAmount || 0) - amount),
    )

    const newAllocatedAmount = roundAmount(
      Math.max(0, getAmount(payment.allocatedAmount || 0) - amount),
    )

    const newBalanceAmount = getBalance(
      getAmount(invoice.totalAmount),
      newPaidAmount,
    )

    transaction.update(invoiceRef, {
      paidAmount: newPaidAmount,
      balanceAmount: newBalanceAmount,
      invoiceStatus: getInvoiceStatus(
        {
          ...invoice,
          paidAmount: newPaidAmount,
          balanceAmount: newBalanceAmount,
        },
        getAmount(invoice.totalAmount),
        newPaidAmount,
      ),
      updatedAt: serverTimestamp(),
    })

    transaction.update(paymentRef, {
      allocatedAmount: newAllocatedAmount,
      updatedAt: serverTimestamp(),
    })

    transaction.delete(allocationRef)

    return {
      paidAmount: newPaidAmount,
      balanceAmount: newBalanceAmount,
    }
  })
}

/**
 * Delete an invoice only when it has no allocated payments.
 */
export async function deleteInvoice(invoiceId) {
  const invoiceRef = doc(invoicesRef, invoiceId)

  const allocationsQuery = query(
    invoicePaymentsRef,
    where('invoiceId', '==', invoiceId),
  )

  const allocationSnapshot = await getDocs(allocationsQuery)

  if (!allocationSnapshot.empty) {
    throw new Error(
      'Remove the invoice payment allocations before deleting this invoice.',
    )
  }

  return runTransaction(db, async (transaction) => {
    const invoiceSnapshot = await transaction.get(invoiceRef)

    if (!invoiceSnapshot.exists()) {
      return
    }

    const invoice = invoiceSnapshot.data()

    if (getAmount(invoice.paidAmount || 0) > 0) {
      throw new Error(
        'Remove the invoice payment allocations before deleting this invoice.',
      )
    }

    transaction.delete(invoiceRef)
  })
}

/**
 * Mark a draft invoice as sent after it is shared with the client.
 */
export async function markInvoiceSent(invoiceId) {
  const invoiceRef = doc(invoicesRef, invoiceId)

  return runTransaction(db, async (transaction) => {
    const invoiceSnapshot = await transaction.get(invoiceRef)

    if (!invoiceSnapshot.exists()) {
      throw new Error('Invoice was not found.')
    }

    const invoice = invoiceSnapshot.data()

    if ((invoice.invoiceStatus || 'Draft') !== 'Draft') {
      return invoice.invoiceStatus
    }

    transaction.update(invoiceRef, {
      invoiceStatus: 'Sent',
      updatedAt: serverTimestamp(),
    })

    return 'Sent'
  })
}
