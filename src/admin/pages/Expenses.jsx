
import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  Plus,
  X,
  IndianRupee,
  CalendarDays,
  Pencil,
  Trash2,
  LoaderCircle,
  Wallet,
  TrendingDown,
  Receipt,
  AlertCircle,
  ChevronDown,
} from 'lucide-react'

import {
  subscribeToExpenses,
  addExpense,
  updateExpense,
  deleteExpense,
} from '../services/expenseService'
import { subscribeToBookings } from '../services/bookingService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import { subscribeToProjects } from '../services/projectService'

const categories = [
  'Equipment',
  'Travel',
  'Marketing',
  'Staff',
  'Office',
  'Software & Subscriptions',
  'Maintenance',
  'Food & Accommodation',
  'Other',
]

const paymentMethods = [
  'UPI',
  'Bank Transfer',
  'Cash',
  'Card',
  'Cheque',
  'Other',
]

const emptyForm = {
  title: '',
  category: 'Equipment',
  amount: '',
  expenseDate: new Date().toLocaleDateString('en-CA'),
  method: 'UPI',
  vendor: '',
  transactionReference: '',
  notes: '',
  bookingId: '',
  clientId: '',
  clientName: '',
  projectId: '',
  projectName: '',
}

function getAmount(value) {
  return Number(value) || 0
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(getAmount(value))
}

function getDateValue(value) {
  if (!value) return ''

  const date = value?.toDate
    ? value.toDate()
    : value instanceof Date
      ? value
      : new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatDate(value) {
  if (!value) return '—'

  const date = value?.toDate
    ? value.toDate()
    : value instanceof Date
      ? value
      : new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function isSameMonth(value) {
  if (!value) return false

  const date = value?.toDate
    ? value.toDate()
    : value instanceof Date
      ? value
      : new Date(value)

  const today = new Date()

  return (
    !Number.isNaN(date.getTime()) &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  )
}

export default function Expenses() {
  const [expenses, setExpenses] = useState([])
  const [bookings, setBookings] = useState([])
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState(null)
  const [deletingExpense, setDeletingExpense] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const unsubscribe = subscribeToExpenses(
      (data) => {
        setExpenses(data)
        setLoading(false)
      },
      (err) => {
        setError(err.message || 'Unable to load expenses.')
        setLoading(false)
      },
    )

    return () => unsubscribe()
  }, [])

  useEffect(() => {
    const unsubscribeBookings = subscribeToBookings(
      (data) => setBookings(data),
      (err) => console.error('Expense booking link error:', err),
    )
    const unsubscribeProjects = subscribeToProjects(
      (data) => setProjects(data),
      (err) => console.error('Expense project link error:', err),
    )

    return () => {
      unsubscribeBookings()
      unsubscribeProjects()
    }
  }, [])

  const totalExpenses = useMemo(
    () => expenses.reduce((sum, item) => sum + getAmount(item.amount), 0),
    [expenses],
  )

  const monthlyExpenses = useMemo(
    () =>
      expenses
        .filter((item) => isSameMonth(item.expenseDate))
        .reduce((sum, item) => sum + getAmount(item.amount), 0),
    [expenses],
  )

  const categoryTotals = useMemo(() => {
    const totals = {}

    expenses.forEach((item) => {
      const category = item.category || 'Other'
      totals[category] =
        (totals[category] || 0) + getAmount(item.amount)
    })

    return Object.entries(totals).sort((a, b) => b[1] - a[1])
  }, [expenses])

  const filteredExpenses = useMemo(() => {
    const term = search.trim().toLowerCase()

    return expenses.filter((item) => {
      const matchesCategory =
        categoryFilter === 'All' || item.category === categoryFilter

      const searchable = [
        item.title,
        item.category,
        item.vendor,
        item.method,
        item.transactionReference,
        item.notes,
        item.clientName,
        item.projectName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return matchesCategory && (!term || searchable.includes(term))
    })
  }, [expenses, search, categoryFilter])

  const pagination = usePagination(
    filteredExpenses,
    `${search}|${categoryFilter}`,
  )

  function openAddModal() {
    setEditingExpense(null)
    setForm({
      ...emptyForm,
      expenseDate: new Date().toLocaleDateString('en-CA'),
    })
    setError('')
    setModalOpen(true)
  }

  function openEditModal(expense) {
    setEditingExpense(expense)

    setForm({
      title: expense.title || '',
      category: expense.category || 'Other',
      amount: String(expense.amount ?? ''),
      expenseDate: getDateValue(expense.expenseDate),
      method: expense.method || 'UPI',
      vendor: expense.vendor || '',
      transactionReference: expense.transactionReference || '',
      notes: expense.notes || '',
      bookingId: expense.bookingId || '',
      clientId: expense.clientId || '',
      clientName: expense.clientName || '',
      projectId: expense.projectId || '',
      projectName: expense.projectName || '',
    })

    setError('')
    setModalOpen(true)
  }

  function closeModal() {
    if (saving) return

    setModalOpen(false)
    setEditingExpense(null)
    setForm(emptyForm)
    setError('')
  }

  function handleChange(event) {
    const { name, value } = event.target

    if (name === 'bookingId') {
      const booking = bookings.find((item) => item.id === value)
      setForm((current) => ({
        ...current,
        bookingId: value,
        clientId: booking?.clientId || '',
        clientName: booking?.clientName || '',
      }))
      return
    }

    if (name === 'projectId') {
      const project = projects.find((item) => item.id === value)
      setForm((current) => ({
        ...current,
        projectId: value,
        projectName: project?.projectName || '',
        bookingId: current.bookingId || project?.bookingId || '',
        clientId: current.clientId || project?.clientId || '',
        clientName: current.clientName || project?.clientName || '',
      }))
      return
    }

    setForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!form.title.trim()) {
      setError('Please enter an expense title.')
      return
    }

    if (getAmount(form.amount) <= 0) {
      setError('Enter an amount greater than zero.')
      return
    }

    if (!form.expenseDate) {
      setError('Please select an expense date.')
      return
    }

    setSaving(true)

    try {
      const payload = {
        ...form,
        amount: getAmount(form.amount),
      }

      if (editingExpense) {
        await updateExpense(editingExpense.id, payload)
      } else {
        await addExpense(payload)
      }

      setModalOpen(false)
      setEditingExpense(null)
      setForm(emptyForm)
    } catch (err) {
      setError(err.message || 'Unable to save expense.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deletingExpense) return

    setDeleting(true)
    setError('')

    try {
      await deleteExpense(deletingExpense.id)
      setDeletingExpense(null)
    } catch (err) {
      setError(err.message || 'Unable to delete expense.')
    } finally {
      setDeleting(false)
    }
  }

  const highestCategory = categoryTotals[0]?.[1] || 0

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#A58B69]">
            Finance
          </p>

          <h1 className="mt-2 font-serif text-3xl text-[#171A18]">
            Expenses
          </h1>

          <p className="mt-2 text-sm text-[#747970]">
            Monitor studio spending and keep track of business expenses.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35]"
        >
          <Plus size={17} />
          Record expense
        </button>
      </div>

      {error && !modalOpen && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>

          <button
            onClick={() => setError('')}
            className="ml-auto text-red-500"
          >
            <X size={17} />
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl border border-[#E4DFD4] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-[#747970]">Total expenses</p>
              <h2 className="mt-3 font-serif text-2xl text-[#171A18]">
                {formatCurrency(totalExpenses)}
              </h2>
            </div>

            <div className="rounded-xl bg-[#343B35] p-3 text-[#F3F0E8]">
              <IndianRupee size={19} />
            </div>
          </div>

          <p className="mt-4 text-xs text-[#8B9088]">
            Total recorded business spending
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4DFD4] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-[#747970]">This month</p>
              <h2 className="mt-3 font-serif text-2xl text-[#171A18]">
                {formatCurrency(monthlyExpenses)}
              </h2>
            </div>

            <div className="rounded-xl bg-[#A58B69]/15 p-3 text-[#A58B69]">
              <TrendingDown size={19} />
            </div>
          </div>

          <p className="mt-4 text-xs text-[#8B9088]">
            Expenses recorded this calendar month
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4DFD4] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-[#747970]">Expense records</p>
              <h2 className="mt-3 font-serif text-2xl text-[#171A18]">
                {expenses.length}
              </h2>
            </div>

            <div className="rounded-xl bg-[#F3F0E8] p-3 text-[#343B35]">
              <Receipt size={19} />
            </div>
          </div>

          <p className="mt-4 text-xs text-[#8B9088]">
            Individual expense entries
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E4DFD4] bg-white p-5 sm:p-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#A58B69]">
            Spending overview
          </p>

          <h2 className="mt-1 font-serif text-xl text-[#171A18]">
            Expenses by category
          </h2>
        </div>

        {categoryTotals.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#92978F]">
            Category breakdown will appear once expenses are recorded.
          </p>
        ) : (
          <div className="mt-6 space-y-5">
            {categoryTotals.map(([category, amount]) => (
              <div key={category}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="text-sm text-[#343B35]">{category}</p>
                  <p className="text-sm font-medium text-[#171A18]">
                    {formatCurrency(amount)}
                  </p>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-[#F0ECE5]">
                  <div
                    className="h-full rounded-full bg-[#A58B69] transition-all"
                    style={{
                      width: `${highestCategory > 0 ? (amount / highestCategory) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[#E4DFD4] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#EAE6DE] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="font-serif text-xl text-[#171A18]">
              Expense history
            </h2>

            <p className="mt-1 text-xs text-[#747970]">
              All recorded business expenses
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:max-w-md sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#92978F]"
              />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search expenses..."
                className="w-full rounded-xl border border-[#E4DFD4] bg-[#FAF9F6] py-2.5 pl-9 pr-4 text-sm outline-none transition focus:border-[#A58B69]"
              />
            </div>

            <div className="relative sm:w-44">
              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="w-full appearance-none rounded-xl border border-[#E4DFD4] bg-[#FAF9F6] px-4 py-2.5 pr-9 text-sm outline-none focus:border-[#A58B69]"
              >
                <option value="All">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>

              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#92978F]"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <LoaderCircle
              size={25}
              className="animate-spin text-[#A58B69]"
            />
          </div>
        ) : filteredExpenses.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Wallet size={30} className="mx-auto text-[#A58B69]" />

            <p className="mt-4 font-serif text-lg text-[#171A18]">
              No expense records
            </p>

            <p className="mt-2 text-sm text-[#747970]">
              {expenses.length === 0
                ? 'Your recorded expenses will appear here.'
                : 'Try changing your search or category filter.'}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[#EAE6DE] bg-[#FAF9F6]">
                    {[
                      'Expense',
                      'Category',
                      'Date',
                      'Vendor',
                      'Method',
                      'Amount',
                      '',
                    ].map((heading, index) => (
                      <th
                        key={`${heading}-${index}`}
                        className="px-5 py-3 text-[10px] font-medium uppercase tracking-[0.15em] text-[#92978F]"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {pagination.pageItems.map((expense) => (
                    <tr
                      key={expense.id}
                      className="border-b border-[#F0ECE5] last:border-0 hover:bg-[#FAF9F6]"
                    >
                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-[#171A18]">
                          {expense.title}
                        </p>

                        {expense.notes && (
                          <p className="mt-1 max-w-xs truncate text-xs text-[#92978F]">
                            {expense.notes}
                          </p>
                        )}
                        {(expense.clientName || expense.projectName) && (
                          <p className="mt-1 text-xs text-[#A58B69]">
                            {[expense.clientName, expense.projectName]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-full bg-[#F3F0E8] px-3 py-1 text-xs text-[#343B35]">
                          {expense.category}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm text-[#747970]">
                        {formatDate(expense.expenseDate)}
                      </td>

                      <td className="px-5 py-4 text-sm text-[#747970]">
                        {expense.vendor || '—'}
                      </td>

                      <td className="px-5 py-4 text-sm text-[#747970]">
                        {expense.method || '—'}
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-[#171A18]">
                          {formatCurrency(expense.amount)}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => openEditModal(expense)}
                            title="Edit expense"
                            className="rounded-lg p-2 text-[#747970] hover:bg-[#F3F0E8] hover:text-[#171A18]"
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            onClick={() => setDeletingExpense(expense)}
                            title="Delete expense"
                            className="rounded-lg p-2 text-[#747970] hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 p-4 md:hidden">
              {pagination.pageItems.map((expense) => (
                <div
                  key={expense.id}
                  className="rounded-xl border border-[#EAE6DE] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#171A18]">
                        {expense.title}
                      </p>

                      <p className="mt-1 text-xs text-[#747970]">
                        {expense.category}
                      </p>
                    </div>

                    <p className="shrink-0 text-sm font-medium text-[#171A18]">
                      {formatCurrency(expense.amount)}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#747970]">
                    <span>{formatDate(expense.expenseDate)}</span>
                    <span>·</span>
                    <span>{expense.method || '—'}</span>
                  </div>

                  {expense.vendor && (
                    <p className="mt-2 text-xs text-[#92978F]">
                      {expense.vendor}
                    </p>
                  )}

                  <div className="mt-4 flex justify-end gap-2 border-t border-[#EAE6DE] pt-3">
                    <button
                      onClick={() => openEditModal(expense)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#343B35] hover:bg-[#F3F0E8]"
                    >
                      <Pencil size={14} />
                      Edit
                    </button>

                    <button
                      onClick={() => setDeletingExpense(expense)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {!loading && filteredExpenses.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="expenses"
          />
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4DFD4] px-5 py-4 sm:px-6">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Finance
                </p>

                <h2 className="mt-1 font-serif text-xl text-[#171A18]">
                  {editingExpense ? 'Edit expense' : 'Record expense'}
                </h2>
              </div>

              <button
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-[#747970] hover:bg-white disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
              <div>
                <label className="mb-2 block text-xs text-[#747970]">
                  Expense title *
                </label>

                <input
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  required
                  placeholder="Camera lens, studio rent, travel..."
                  className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Category *
                  </label>

                  <select
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Amount *
                  </label>

                  <div className="relative">
                    <IndianRupee
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#92978F]"
                    />

                    <input
                      name="amount"
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={form.amount}
                      onChange={handleChange}
                      required
                      placeholder="0"
                      className="w-full rounded-xl border border-[#E4DFD4] bg-white py-3 pl-9 pr-4 text-sm outline-none focus:border-[#A58B69]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Expense date *
                  </label>

                  <div className="relative">
                    <CalendarDays
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#92978F]"
                    />

                    <input
                      name="expenseDate"
                      type="date"
                      value={form.expenseDate}
                      onChange={handleChange}
                      required
                      className="w-full rounded-xl border border-[#E4DFD4] bg-white py-3 pl-9 pr-4 text-sm outline-none focus:border-[#A58B69]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Payment method *
                  </label>

                  <select
                    name="method"
                    value={form.method}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    {paymentMethods.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Linked booking
                  </label>
                  <select
                    name="bookingId"
                    value={form.bookingId}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    <option value="">No booking</option>
                    {bookings.map((booking) => (
                      <option key={booking.id} value={booking.id}>
                        {booking.clientName || 'Client'} · {booking.eventType || 'Event'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Linked project
                  </label>
                  <select
                    name="projectId"
                    value={form.projectId}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    <option value="">No project</option>
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.projectName || project.clientName || 'Project'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#747970]">
                  Vendor / Paid to
                </label>

                <input
                  name="vendor"
                  value={form.vendor}
                  onChange={handleChange}
                  placeholder="Store, supplier or person"
                  className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#747970]">
                  Transaction reference
                </label>

                <input
                  name="transactionReference"
                  value={form.transactionReference}
                  onChange={handleChange}
                  placeholder="UTR, transaction ID, cheque number..."
                  className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#747970]">
                  Notes
                </label>

                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Additional details..."
                  className="w-full resize-none rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-[#E4DFD4] pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-xl border border-[#D8D2C7] px-5 py-3 text-sm text-[#343B35] hover:bg-white disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] hover:bg-[#343B35] disabled:opacity-50"
                >
                  {saving && (
                    <LoaderCircle size={16} className="animate-spin" />
                  )}

                  {editingExpense ? 'Save changes' : 'Record expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingExpense && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#F3F0E8] p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-red-600">
                  Confirm deletion
                </p>

                <h2 className="mt-2 font-serif text-xl text-[#171A18]">
                  Delete this expense?
                </h2>
              </div>

              <button
                onClick={() => setDeletingExpense(null)}
                disabled={deleting}
                className="rounded-lg p-2 text-[#747970] hover:bg-white disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </div>

            <p className="mt-4 text-sm leading-6 text-[#747970]">
              You are about to delete{' '}
              <span className="font-medium text-[#171A18]">
                {deletingExpense.title}
              </span>{' '}
              worth{' '}
              <span className="font-medium text-[#171A18]">
                {formatCurrency(deletingExpense.amount)}
              </span>
              . This action cannot be undone.
            </p>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                onClick={() => setDeletingExpense(null)}
                disabled={deleting}
                className="rounded-xl border border-[#D8D2C7] px-5 py-3 text-sm text-[#343B35] hover:bg-white disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center justify-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-sm text-white hover:bg-red-800 disabled:opacity-50"
              >
                {deleting && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}
                Delete expense
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
