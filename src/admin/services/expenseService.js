
import {
  collection,
  onSnapshot,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const expensesRef = collection(db, 'expenses')

// Validate and normalize expense amounts.
function getAmount(value) {
  const amount = Number(value ?? 0)

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Expense amount must be greater than zero.')
  }

  return amount
}

// Normalize expense dates.
function getExpenseDate(value) {
  if (!value) return new Date()

  if (value instanceof Date) {
    if (!Number.isNaN(value.getTime())) return value
  }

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

  throw new Error('Please enter a valid expense date.')
}

// Validate expense details.
function validateExpense(data) {
  if (!data.title?.trim()) {
    throw new Error('Please enter an expense title.')
  }

  if (!data.category?.trim()) {
    throw new Error('Please select an expense category.')
  }

  if (!data.method?.trim()) {
    throw new Error('Please select a payment method.')
  }
}

// Subscribe to all expenses in real time.
export function subscribeToExpenses(callback, onError) {
  return onSnapshot(
    query(expensesRef),
    (snapshot) => {
      const expenses = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      expenses.sort((a, b) => {
        const dateA = a.expenseDate?.toDate
          ? a.expenseDate.toDate()
          : new Date(a.expenseDate || 0)

        const dateB = b.expenseDate?.toDate
          ? b.expenseDate.toDate()
          : new Date(b.expenseDate || 0)

        return dateB.getTime() - dateA.getTime()
      })

      callback(expenses)
    },
    onError,
  )
}

// Add a new expense.
export async function addExpense(data) {
  validateExpense(data)

  const amount = getAmount(data.amount)
  const expenseDate = getExpenseDate(data.expenseDate)

  const expense = {
    title: data.title.trim(),
    category: data.category.trim(),
    amount,
    expenseDate,
    method: data.method.trim(),
    vendor: data.vendor?.trim() || '',
    transactionReference: data.transactionReference?.trim() || '',
    notes: data.notes?.trim() || '',
    bookingId: data.bookingId || '',
    clientId: data.clientId || '',
    clientName: data.clientName || '',
    projectId: data.projectId || '',
    projectName: data.projectName || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }

  const expenseRef = await addDoc(expensesRef, expense)

  return expenseRef.id
}

// Update an existing expense.
export async function updateExpense(expenseId, data) {
  if (!expenseId) {
    throw new Error('Expense record was not found.')
  }

  validateExpense(data)

  const amount = getAmount(data.amount)
  const expenseDate = getExpenseDate(data.expenseDate)

  const expenseRef = doc(expensesRef, expenseId)

  await updateDoc(expenseRef, {
    title: data.title.trim(),
    category: data.category.trim(),
    amount,
    expenseDate,
    method: data.method.trim(),
    vendor: data.vendor?.trim() || '',
    transactionReference: data.transactionReference?.trim() || '',
    notes: data.notes?.trim() || '',
    bookingId: data.bookingId || '',
    clientId: data.clientId || '',
    clientName: data.clientName || '',
    projectId: data.projectId || '',
    projectName: data.projectName || '',
    updatedAt: serverTimestamp(),
  })

  return expenseId
}

// Delete an expense.
export async function deleteExpense(expenseId) {
  if (!expenseId) {
    throw new Error('Expense record was not found.')
  }

  const expenseRef = doc(expensesRef, expenseId)

  await deleteDoc(expenseRef)

  return expenseId
}
