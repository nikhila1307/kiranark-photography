
import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  Plus,
  X,
  CreditCard,
  IndianRupee,
  CalendarDays,
  Pencil,
  Trash2,
  LoaderCircle,
  Wallet,
  RefreshCw,
  AlertCircle,
} from 'lucide-react'

import {
  subscribeToPayments,
  addPayment,
  updatePayment,
  deletePayment,
  migrateLegacyAdvance,
} from '../services/paymentService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import ConfirmDialog from '../components/ConfirmDialog'

import { subscribeToBookings } from '../services/bookingService'

const paymentMethods = [
  'UPI',
  'Bank Transfer',
  'Cash',
  'Card',
  'Cheque',
  'Unspecified',
]

const paymentTypes = [
  'Advance',
  'Installment',
  'Final Payment',
  'Payment',
  'Legacy Advance',
]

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

function getToday() {
  return getDateValue(new Date())
}

const emptyForm = {
  bookingId: '',
  amount: '',
  paymentDate: getToday(),
  method: 'UPI',
  type: 'Advance',
  transactionReference: '',
  notes: '',
}

export default function Payments() {
  const [payments, setPayments] = useState([])
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [bookingLoading, setBookingLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPayment, setEditingPayment] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [migrationLoading, setMigrationLoading] = useState('')
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [migrateTarget, setMigrateTarget] = useState(null)

  useEffect(() => {
    const unsubPayments = subscribeToPayments(
      (data) => {
        setPayments(data)
        setLoading(false)
      },
      (err) => {
        setError(err.message || 'Unable to load payments.')
        setLoading(false)
      }
    )

    const unsubBookings = subscribeToBookings(
      (data) => {
        setBookings(data)
        setBookingLoading(false)
      },
      (err) => {
        setError(err.message || 'Unable to load bookings.')
        setBookingLoading(false)
      }
    )

    return () => {
      unsubPayments()
      unsubBookings()
    }
  }, [])

  const bookingMap = useMemo(() => {
    return new Map(bookings.map((booking) => [booking.id, booking]))
  }, [bookings])

  const sortedPayments = useMemo(() => {
    return [...payments].sort((a, b) => {
      const dateA = a.paymentDate?.toDate
        ? a.paymentDate.toDate().getTime()
        : new Date(a.paymentDate || 0).getTime()

      const dateB = b.paymentDate?.toDate
        ? b.paymentDate.toDate().getTime()
        : new Date(b.paymentDate || 0).getTime()

      return dateB - dateA
    })
  }, [payments])

  const totalCollected = useMemo(() => {
    return payments.reduce(
      (sum, payment) => sum + getAmount(payment.amount),
      0
    )
  }, [payments])

  const filteredPayments = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) return sortedPayments

    return sortedPayments.filter((payment) => {
      const booking = bookingMap.get(payment.bookingId)

      const searchable = [
        payment.clientName,
        payment.method,
        payment.type,
        payment.transactionReference,
        payment.notes,
        booking?.venue,
        booking?.packageName,
        booking?.eventType,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return searchable.includes(term)
    })
  }, [sortedPayments, search, bookingMap])

  const legacyBookings = useMemo(() => {
    const paymentBookingIds = new Set(
      payments.map((payment) => payment.bookingId)
    )

    return bookings.filter((booking) => {
      const paidAmount = getAmount(booking.advancePaid)

      return (
        paidAmount > 0 &&
        !paymentBookingIds.has(booking.id) &&
        !booking.legacyAdvanceMigrated
      )
    })
  }, [bookings, payments])

  const pagination = usePagination(filteredPayments, search)
  const legacyPagination = usePagination(legacyBookings, 'legacy')

  function openAddModal() {
    setEditingPayment(null)
    setForm(emptyForm)
    setError('')
    setModalOpen(true)
  }

  function openEditModal(payment) {
    setEditingPayment(payment)

    setForm({
      bookingId: payment.bookingId || '',
      amount: String(payment.amount ?? ''),
      paymentDate: getDateValue(payment.paymentDate) || getToday(),
      method: payment.method || 'Unspecified',
      type: payment.type || 'Payment',
      transactionReference: payment.transactionReference || '',
      notes: payment.notes || '',
    })

    setError('')
    setModalOpen(true)
  }

  function closeModal() {
    if (saving) return

    setModalOpen(false)
    setEditingPayment(null)
    setForm(emptyForm)
    setError('')
  }

  function handleChange(event) {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!editingPayment && !form.bookingId) {
      setError('Please select a booking.')
      return
    }

    if (getAmount(form.amount) <= 0) {
      setError('Enter a payment amount greater than zero.')
      return
    }

    setSaving(true)

    try {
      const payload = {
        ...form,
        amount: getAmount(form.amount),
        paymentDate: form.paymentDate,
      }

      if (editingPayment) {
        await updatePayment(editingPayment.id, payload)
      } else {
        await addPayment(payload)
      }

      setModalOpen(false)
      setEditingPayment(null)
      setForm(emptyForm)
    } catch (err) {
      setError(err.message || 'Unable to save payment.')
    } finally {
      setSaving(false)
    }
  }

  function handleDelete(payment) {
    setDeleteTarget(payment)
  }

  async function confirmDelete() {
    if (!deleteTarget?.id || deleting) return

    setDeleting(true)
    setError('')

    try {
      await deletePayment(deleteTarget.id)
      setDeleteTarget(null)
    } catch (err) {
      setError(err.message || 'Unable to delete payment.')
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  function handleMigration(booking) {
    setMigrateTarget(booking)
  }

  async function confirmMigration() {
    if (!migrateTarget?.id || migrationLoading) return

    setMigrationLoading(migrateTarget.id)
    setError('')

    try {
      await migrateLegacyAdvance(migrateTarget.id)
      setMigrateTarget(null)
    } catch (err) {
      setError(err.message || 'Unable to migrate the advance.')
      setMigrateTarget(null)
    } finally {
      setMigrationLoading('')
    }
  }

  const selectedBooking = bookingMap.get(form.bookingId)

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#A58B69]">
            Finance
          </p>

          <h1 className="mt-2 font-serif text-3xl text-[#171A18]">
            Payments
          </h1>

          <p className="mt-2 text-sm text-[#747970]">
            Track collections and payment history across bookings.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35]"
        >
          <Plus size={17} />
          Record payment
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
              <p className="text-xs text-[#747970]">Total collected</p>

              <h2 className="mt-3 font-serif text-2xl text-[#171A18]">
                {formatCurrency(totalCollected)}
              </h2>
            </div>

            <div className="rounded-xl bg-[#343B35] p-3 text-[#F3F0E8]">
              <IndianRupee size={19} />
            </div>
          </div>

          <p className="mt-4 text-xs text-[#8B9088]">
            Sum of recorded payment transactions
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4DFD4] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-[#747970]">Payment records</p>

              <h2 className="mt-3 font-serif text-2xl text-[#171A18]">
                {payments.length}
              </h2>
            </div>

            <div className="rounded-xl bg-[#A58B69]/15 p-3 text-[#A58B69]">
              <CreditCard size={19} />
            </div>
          </div>

          <p className="mt-4 text-xs text-[#8B9088]">
            Individual collection entries
          </p>
        </div>

        <div className="rounded-2xl border border-[#E4DFD4] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-[#747970]">Legacy advances</p>

              <h2 className="mt-3 font-serif text-2xl text-[#171A18]">
                {legacyBookings.length}
              </h2>
            </div>

            <div className="rounded-xl bg-[#F3F0E8] p-3 text-[#343B35]">
              <RefreshCw size={19} />
            </div>
          </div>

          <p className="mt-4 text-xs text-[#8B9088]">
            Existing advances pending import
          </p>
        </div>
      </div>

      {legacyBookings.length > 0 && (
        <div className="rounded-2xl border border-[#D8C8B3] bg-[#FBF8F2] p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-[#A58B69]/15 p-3 text-[#A58B69]">
              <RefreshCw size={18} />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-xl text-[#171A18]">
                Existing advances
              </h2>

              <p className="mt-1 text-sm text-[#747970]">
                These bookings have an advance amount but no payment
                record. Import each advance to include it in payment
                history.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {legacyPagination.pageItems.map((booking) => (
              <div
                key={booking.id}
                className="flex flex-col gap-3 rounded-xl border border-[#E4DFD4] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#171A18]">
                    {booking.clientName || 'Unnamed client'}
                  </p>

                  <p className="mt-1 text-xs text-[#747970]">
                    {booking.eventType || booking.packageName || 'Booking'}
                    {booking.eventDate
                      ? ` · ${booking.eventDate}`
                      : ''}
                  </p>

                  <p className="mt-2 text-sm font-medium text-[#A58B69]">
                    {formatCurrency(booking.advancePaid)}
                  </p>
                </div>

                <button
                  onClick={() => handleMigration(booking)}
                  disabled={migrationLoading === booking.id}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#D8C8B3] px-4 py-2.5 text-xs text-[#343B35] transition hover:bg-[#F3F0E8] disabled:opacity-50"
                >
                  {migrationLoading === booking.id ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <RefreshCw size={15} />
                  )}

                  Import advance
                </button>
              </div>
            ))}
          </div>

          {legacyBookings.length > 0 && (
            <Pagination
              page={legacyPagination.page}
              totalPages={legacyPagination.totalPages}
              total={legacyPagination.total}
              start={legacyPagination.start}
              end={legacyPagination.end}
              onPageChange={legacyPagination.setPage}
              label="advances"
              className="mt-4 bg-white"
            />
          )}
        </div>
      )}

      <div className="rounded-2xl border border-[#E4DFD4] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#EAE6DE] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="font-serif text-xl text-[#171A18]">
              Payment history
            </h2>

            <p className="mt-1 text-xs text-[#747970]">
              All recorded payments
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#92978F]"
            />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search payments..."
              className="w-full rounded-xl border border-[#E4DFD4] bg-[#FAF9F6] py-2.5 pl-9 pr-4 text-sm outline-none transition focus:border-[#A58B69]"
            />
          </div>
        </div>

        {loading || bookingLoading ? (
          <div className="flex items-center justify-center py-20">
            <LoaderCircle
              size={25}
              className="animate-spin text-[#A58B69]"
            />
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Wallet
              size={30}
              className="mx-auto text-[#A58B69]"
            />

            <p className="mt-4 font-serif text-lg text-[#171A18]">
              No payment records
            </p>

            <p className="mt-2 text-sm text-[#747970]">
              Payments will appear here once recorded.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[#EAE6DE] bg-[#FAF9F6]">
                    {[
                      'Client / Booking',
                      'Date',
                      'Type',
                      'Method',
                      'Amount',
                      '',
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="px-5 py-3 text-[10px] font-medium uppercase tracking-[0.15em] text-[#92978F]"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {pagination.pageItems.map((payment) => {
                    const booking = bookingMap.get(payment.bookingId)

                    return (
                      <tr
                        key={payment.id}
                        className="border-b border-[#F0ECE5] last:border-0 hover:bg-[#FAF9F6]"
                      >
                        <td className="px-5 py-4">
                          <p className="text-sm font-medium text-[#171A18]">
                            {payment.clientName || 'Unnamed client'}
                          </p>

                          <p className="mt-1 text-xs text-[#747970]">
                            {booking?.eventType ||
                              booking?.packageName ||
                              'Booking'}
                          </p>

                          <p className="mt-1 text-[11px] text-[#92978F]">
                            {booking?.venue || ''}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-sm text-[#747970]">
                          {formatDate(payment.paymentDate)}
                        </td>

                        <td className="px-5 py-4">
                          <span className="rounded-full bg-[#F3F0E8] px-3 py-1 text-xs text-[#343B35]">
                            {payment.type || 'Payment'}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-sm text-[#747970]">
                          {payment.method || '—'}
                        </td>

                        <td className="px-5 py-4">
                          <p className="text-sm font-medium text-[#171A18]">
                            {formatCurrency(payment.amount)}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-1">
                            <button
                              onClick={() => openEditModal(payment)}
                              title="Edit payment"
                              className="rounded-lg p-2 text-[#747970] hover:bg-[#F3F0E8] hover:text-[#171A18]"
                            >
                              <Pencil size={15} />
                            </button>

                            <button
                              onClick={() => handleDelete(payment)}
                              title="Delete payment"
                              className="rounded-lg p-2 text-[#747970] hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 p-4 md:hidden">
              {pagination.pageItems.map((payment) => {
                const booking = bookingMap.get(payment.bookingId)

                return (
                  <div
                    key={payment.id}
                    className="rounded-xl border border-[#EAE6DE] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#171A18]">
                          {payment.clientName || 'Unnamed client'}
                        </p>

                        <p className="mt-1 text-xs text-[#747970]">
                          {booking?.eventType ||
                            booking?.packageName ||
                            'Booking'}
                        </p>
                      </div>

                      <p className="shrink-0 text-sm font-medium text-[#171A18]">
                        {formatCurrency(payment.amount)}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#747970]">
                      <span>{formatDate(payment.paymentDate)}</span>
                      <span>·</span>
                      <span>{payment.method || '—'}</span>
                      <span>·</span>
                      <span>{payment.type || 'Payment'}</span>
                    </div>

                    {booking?.venue && (
                      <p className="mt-2 text-xs text-[#92978F]">
                        {booking.venue}
                      </p>
                    )}

                    <div className="mt-4 flex justify-end gap-2 border-t border-[#EAE6DE] pt-3">
                      <button
                        onClick={() => openEditModal(payment)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[#343B35] hover:bg-[#F3F0E8]"
                      >
                        <Pencil size={14} />
                        Edit
                      </button>

                      <button
                        onClick={() => handleDelete(payment)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}

        {!loading && !bookingLoading && filteredPayments.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="payments"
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
                  {editingPayment ? 'Edit payment' : 'Record payment'}
                </h2>
              </div>

              <button
                onClick={closeModal}
                className="rounded-lg p-2 text-[#747970] hover:bg-white"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
              {!editingPayment && (
                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Booking *
                  </label>

                  <select
                    name="bookingId"
                    value={form.bookingId}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    <option value="">Select a booking</option>

                    {bookings.map((booking) => (
                      <option
                        key={booking.id}
                        value={booking.id}
                      >
                        {booking.clientName || 'Unnamed client'}
                        {' — '}
                        {booking.eventDate || 'No date'}
                        {' — '}
                        {booking.venue || booking.packageName || 'Booking'}
                      </option>
                    ))}
                  </select>

                  {selectedBooking && (
                    <div className="mt-3 rounded-xl border border-[#E4DFD4] bg-white p-4">
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <p className="text-[#92978F]">Booking value</p>
                          <p className="mt-1 font-medium text-[#171A18]">
                            {formatCurrency(selectedBooking.totalAmount)}
                          </p>
                        </div>

                        <div>
                          <p className="text-[#92978F]">Already paid</p>
                          <p className="mt-1 font-medium text-[#171A18]">
                            {formatCurrency(selectedBooking.advancePaid)}
                          </p>
                        </div>

                        <div>
                          <p className="text-[#92978F]">Balance</p>
                          <p className="mt-1 font-medium text-[#171A18]">
                            {formatCurrency(
                              getAmount(selectedBooking.totalAmount) -
                                getAmount(selectedBooking.advancePaid)
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {editingPayment && (
                <div className="rounded-xl border border-[#E4DFD4] bg-white p-4">
                  <p className="text-xs text-[#747970]">
                    Linked booking
                  </p>

                  <p className="mt-1 text-sm font-medium text-[#171A18]">
                    {editingPayment.clientName || 'Unnamed client'}
                  </p>

                  <p className="mt-1 text-xs text-[#747970]">
                    {bookingMap.get(editingPayment.bookingId)?.eventType ||
                      bookingMap.get(editingPayment.bookingId)?.packageName ||
                      'Booking'}
                  </p>
                </div>
              )}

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
                    min="1"
                    step="0.01"
                    value={form.amount}
                    onChange={handleChange}
                    required
                    placeholder="0"
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white py-3 pl-9 pr-4 text-sm outline-none focus:border-[#A58B69]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#747970]">
                  Payment date *
                </label>

                <div className="relative">
                  <CalendarDays
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#92978F]"
                  />

                  <input
                    name="paymentDate"
                    type="date"
                    value={form.paymentDate}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white py-3 pl-9 pr-4 text-sm outline-none focus:border-[#A58B69]"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Payment method
                  </label>

                  <select
                    name="method"
                    value={form.method}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    {paymentMethods.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Payment type
                  </label>

                  <select
                    name="type"
                    value={form.type}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    {paymentTypes.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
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

                  {editingPayment ? 'Save changes' : 'Record payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this payment?"
        message={
          deleteTarget
            ? `Delete this payment of ${formatCurrency(deleteTarget.amount)}? This will recalculate the booking balance.`
            : ''
        }
        confirmLabel="Delete payment"
        loading={deleting}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null)
        }}
        onConfirm={confirmDelete}
      />

      <ConfirmDialog
        open={Boolean(migrateTarget)}
        title="Import this advance?"
        message={
          migrateTarget
            ? `Import the existing advance of ${formatCurrency(migrateTarget.advancePaid)} for ${migrateTarget.clientName || 'this client'}? This will create a legacy payment record.`
            : ''
        }
        confirmLabel="Import advance"
        tone="default"
        loading={Boolean(migrationLoading)}
        onCancel={() => {
          if (!migrationLoading) setMigrateTarget(null)
        }}
        onConfirm={confirmMigration}
      />
    </div>
  )
}
