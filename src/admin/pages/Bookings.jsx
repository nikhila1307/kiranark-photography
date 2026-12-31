
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Plus,
  Search,
  X,
  CalendarDays,
  Phone,
  Mail,
  MoreHorizontal,
  LoaderCircle,
  Trash2,
  BriefcaseBusiness,
  AlertTriangle,
} from 'lucide-react'

import {
  createBooking,
  subscribeToBookings,
  updateBooking,
  deleteBooking,
} from '../services/bookingService'

import { subscribeToClients } from '../services/clientService'
import { subscribeToPackages } from '../services/packageService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import ConfirmDialog from '../components/ConfirmDialog'

const bookingStatuses = ['Confirmed', 'Pending', 'Completed', 'Cancelled']
const paymentStatuses = ['Pending', 'Partial', 'Paid']

const bookingStatusStyles = {
  Confirmed: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  Pending: 'bg-amber-50 text-amber-700 ring-amber-100',
  Completed: 'bg-blue-50 text-blue-700 ring-blue-100',
  Cancelled: 'bg-red-50 text-red-700 ring-red-100',
}

const paymentStatusStyles = {
  Pending: 'bg-red-50 text-red-700 ring-red-100',
  Partial: 'bg-amber-50 text-amber-700 ring-amber-100',
  Paid: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
}

const emptyForm = {
  clientId: '',
  clientName: '',
  phone: '',
  email: '',
  eventType: 'Wedding',
  eventDate: '',
  venue: '',
  packageId: '',
  packageName: '',
  packageSnapshot: null,
  totalAmount: '',
  advancePaid: '',
  bookingStatus: 'Confirmed',
  paymentStatus: 'Pending',
  notes: '',
}

function formatDate(value) {
  if (!value) return 'Not specified'

  const date = new Date(`${value}T00:00:00`)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`
}

function getPaymentStatus(total, advance) {
  const totalAmount = Number(total || 0)
  const paidAmount = Number(advance || 0)

  if (totalAmount > 0 && paidAmount >= totalAmount) return 'Paid'
  if (paidAmount > 0) return 'Partial'
  return 'Pending'
}

function StatusBadge({ status, styles }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
        styles[status] || styles.Pending
      }`}
    >
      {status}
    </span>
  )
}

function buildFormFromClient(client) {
  return {
    ...emptyForm,
    clientId: client.id,
    clientName: client.name || '',
    phone: client.phone || '',
    email: client.email || '',
    eventType: client.eventType || 'Wedding',
    eventDate: client.eventDate || '',
    venue: client.venue || '',
    packageName: client.packageName || '',
    totalAmount:
      client.totalAmount && Number(client.totalAmount) > 0
        ? client.totalAmount
        : '',
    advancePaid: client.advancePaid ?? '',
  }
}

function createPackageSnapshot(item) {
  return {
    id: item.id,
    name: item.name || '',
    category: item.category || '',
    description: item.description || '',
    price: Number(item.price || 0),
    duration: item.duration || '',
    deliverables: Array.isArray(item.deliverables)
      ? [...item.deliverables]
      : [],
    addOns: Array.isArray(item.addOns)
      ? item.addOns.map((addon) => ({ ...addon }))
      : [],
  }
}

export default function Bookings() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [incomingDismissed, setIncomingDismissed] = useState(false)
  const [bookings, setBookings] = useState([])
  const [clients, setClients] = useState([])
  const [packages, setPackages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const [selectedBooking, setSelectedBooking] = useState(null)

  const [menuId, setMenuId] = useState(null)
  const [menuPosition, setMenuPosition] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const [conflictBookings, setConflictBookings] = useState([])
  const [pendingBookingData, setPendingBookingData] = useState(null)

  useEffect(() => {
    const unsubscribeBookings = subscribeToBookings(
      (data) => {
        setBookings(data)
        setLoading(false)
      },
      (err) => {
        console.error(err)
        setError(err.message || 'Unable to load bookings.')
        setLoading(false)
      },
    )

    const unsubscribeClients = subscribeToClients(
      (data) => setClients(data),
      (err) => console.error('Clients loading error:', err),
    )

    const unsubscribePackages = subscribeToPackages(
      (data) => setPackages(data),
      (err) => {
        console.error('Packages loading error:', err)
        setError(err.message || 'Unable to load packages.')
      },
    )

    return () => {
      unsubscribeBookings()
      unsubscribeClients()
      unsubscribePackages()
    }
  }, [])

  const incomingClient = clients.find(
    (item) => item.id === searchParams.get('clientId'),
  )
  const incomingActive = Boolean(incomingClient) && !incomingDismissed
  const activeForm =
    incomingActive && !modalOpen ? buildFormFromClient(incomingClient) : form
  const isFormOpen = modalOpen || incomingActive

  function adoptIncomingForm() {
    if (!incomingActive || modalOpen) return activeForm

    const nextForm = buildFormFromClient(incomingClient)
    setForm(nextForm)
    setEditingId(null)
    setModalOpen(true)
    setIncomingDismissed(true)
    setSearchParams({}, { replace: true })
    return nextForm
  }

  useEffect(() => {
    if (!menuId) return

    function closeMenu() {
      setMenuId(null)
      setMenuPosition(null)
    }

    window.addEventListener('scroll', closeMenu, true)
    window.addEventListener('resize', closeMenu)

    return () => {
      window.removeEventListener('scroll', closeMenu, true)
      window.removeEventListener('resize', closeMenu)
    }
  }, [menuId])

  const filteredBookings = useMemo(() => {
    return bookings.filter((booking) => {
      const value = search.toLowerCase().trim()

      const matchesSearch =
        !value ||
        [
          booking.clientName,
          booking.phone,
          booking.email,
          booking.eventType,
          booking.venue,
          booking.packageName,
        ]
          .filter(Boolean)
          .some((item) => String(item).toLowerCase().includes(value))

      const matchesFilter =
        filter === 'All' ||
        booking.bookingStatus === filter ||
        booking.paymentStatus === filter

      return matchesSearch && matchesFilter
    })
  }, [bookings, search, filter])

  const pagination = usePagination(filteredBookings, `${search}|${filter}`)

  const stats = useMemo(() => {
    const active = bookings.filter(
      (item) =>
        item.bookingStatus !== 'Cancelled' &&
        item.bookingStatus !== 'Completed',
    )

    const validBookings = bookings.filter(
      (item) => item.bookingStatus !== 'Cancelled',
    )

    const totalRevenue = validBookings.reduce(
      (sum, item) => sum + Number(item.totalAmount || 0),
      0,
    )

    const totalCollected = validBookings.reduce(
      (sum, item) => sum + Number(item.advancePaid || 0),
      0,
    )

    const outstanding = validBookings.reduce(
      (sum, item) =>
        sum +
        Math.max(
          0,
          Number(item.totalAmount || 0) - Number(item.advancePaid || 0),
        ),
      0,
    )

    return {
      active: active.length,
      totalRevenue,
      totalCollected,
      outstanding,
    }
  }, [bookings])

  const selectedPackage = useMemo(() => {
    if (!activeForm.packageId) return null

    return packages.find((item) => item.id === activeForm.packageId) || null
  }, [packages, activeForm.packageId])

  function handleFieldChange(e) {
    const { name, value } = e.target
    const baseForm = adoptIncomingForm()

    setForm({
      ...baseForm,
      [name]: value,
    })
  }

  function handlePackageSelect(e) {
    const value = e.target.value
    const previous = adoptIncomingForm()

    if (!value) {
      setForm({
        ...previous,
        packageId: '',
        packageName: '',
        packageSnapshot: null,
      })
      return
    }

    if (value === '__custom__') {
      setForm({
        ...previous,
        packageId: '',
        packageName: '',
        packageSnapshot: null,
      })
      return
    }

    const selected = packages.find((item) => item.id === value)

    if (!selected) return

    const snapshot = createPackageSnapshot(selected)

    setForm({
      ...previous,
      packageId: selected.id,
      packageName: selected.name || '',
      packageSnapshot: snapshot,
      totalAmount: Number(selected.price || 0),
    })
  }

  function openNewBooking() {
    setMenuId(null)
    setMenuPosition(null)
    setIncomingDismissed(true)
    setEditingId(null)
    setForm(emptyForm)
    setSaveError('')
    setConflictBookings([])
    setPendingBookingData(null)
    setModalOpen(true)
  }

  function openEditBooking(booking) {
    setEditingId(booking.id)

    setForm({
      clientId: booking.clientId || '',
      clientName: booking.clientName || '',
      phone: booking.phone || '',
      email: booking.email || '',
      eventType: booking.eventType || 'Wedding',
      eventDate: booking.eventDate || '',
      venue: booking.venue || '',
      packageId: booking.packageId || '',
      packageName: booking.packageName || '',
      packageSnapshot: booking.packageSnapshot || null,
      totalAmount: booking.totalAmount ?? '',
      advancePaid: booking.advancePaid ?? '',
      bookingStatus: booking.bookingStatus || 'Confirmed',
      paymentStatus:
        booking.paymentStatus ||
        getPaymentStatus(booking.totalAmount, booking.advancePaid),
      notes: booking.notes || '',
    })

    setSelectedBooking(null)
    setSaveError('')
    setConflictBookings([])
    setPendingBookingData(null)
    setModalOpen(true)
  }

  function handleClientSelect(e) {
    const clientId = e.target.value
    const previous = adoptIncomingForm()
    const client = clients.find((item) => item.id === clientId)

    if (!client) {
      setForm({
        ...previous,
        clientId: '',
      })
      return
    }

    setForm({
      ...previous,
      clientId: client.id,
      clientName: client.name || '',
      phone: client.phone || '',
      email: client.email || '',
      eventType: client.eventType || previous.eventType,
      eventDate: client.eventDate || previous.eventDate,
      venue: client.venue || previous.venue,
      packageName: client.packageName || previous.packageName,
      totalAmount:
        client.totalAmount && Number(client.totalAmount) > 0
          ? client.totalAmount
          : previous.totalAmount,
      advancePaid: client.advancePaid ?? previous.advancePaid,
    })
  }

  function closeForm() {
    setModalOpen(false)
    setIncomingDismissed(true)
    if (searchParams.get('clientId')) {
      setSearchParams({}, { replace: true })
    }
    setEditingId(null)
    setForm(emptyForm)
    setSaveError('')
    setConflictBookings([])
    setPendingBookingData(null)
  }

  async function persistBooking(bookingData) {
    setSaving(true)
    setSaveError('')

    try {
      if (editingId) {
        await updateBooking(editingId, bookingData)
      } else {
        await createBooking(bookingData)
      }

      setConflictBookings([])
      setPendingBookingData(null)
      closeForm()
    } catch (err) {
      console.error('Booking save error:', err)
      setSaveError(err.message || 'Unable to save booking.')
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaveError('')

    const currentForm = adoptIncomingForm()
    const total = Number(currentForm.totalAmount || 0)
    const advance = Number(currentForm.advancePaid || 0)

    if (advance > total && total > 0) {
      setSaveError('Advance paid cannot exceed the total booking amount.')
      return
    }

    const bookingData = {
      ...currentForm,
      totalAmount: total,
      advancePaid: advance,
      paymentStatus: getPaymentStatus(total, advance),
    }

    const conflictingBookings = bookings.filter((booking) => {
      const sameDate = booking.eventDate === currentForm.eventDate
      const notCurrentBooking = booking.id !== editingId
      const notCancelled = booking.bookingStatus !== 'Cancelled'

      return (
        currentForm.eventDate &&
        sameDate &&
        notCurrentBooking &&
        notCancelled
      )
    })

    if (conflictingBookings.length > 0) {
      setPendingBookingData(bookingData)
      setConflictBookings(conflictingBookings)
      return
    }

    await persistBooking(bookingData)
  }

  async function confirmDateConflict() {
    if (!pendingBookingData) return

    const bookingData = pendingBookingData

    setConflictBookings([])
    setPendingBookingData(null)

    await persistBooking(bookingData)
  }

  function cancelDateConflict() {
    setConflictBookings([])
    setPendingBookingData(null)
  }

  async function handleBookingStatus(id, status) {
    try {
      await updateBooking(id, {
        bookingStatus: status,
      })

      setMenuId(null)
      setMenuPosition(null)

      if (selectedBooking?.id === id) {
        setSelectedBooking((previous) => ({
          ...previous,
          bookingStatus: status,
        }))
      }
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to update booking status.')
    }
  }

  function handleDelete(id) {
    const booking = bookings.find((item) => item.id === id) || { id }
    setMenuId(null)
    setMenuPosition(null)
    setDeleteTarget(booking)
  }

  async function confirmDelete() {
    if (!deleteTarget?.id || deleting) return

    setDeleting(true)

    try {
      await deleteBooking(deleteTarget.id)

      if (selectedBooking?.id === deleteTarget.id) {
        setSelectedBooking(null)
      }

      setDeleteTarget(null)
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to delete booking.')
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  function toggleActionMenu(e, bookingId) {
    if (menuId === bookingId) {
      setMenuId(null)
      setMenuPosition(null)
      return
    }

    const rect = e.currentTarget.getBoundingClientRect()

    const menuWidth = 192
    const menuHeight = 230
    const screenPadding = 12

    const spaceBelow = window.innerHeight - rect.bottom
    const openAbove = spaceBelow < menuHeight + 16

    let top = openAbove
      ? rect.top - menuHeight - 8
      : rect.bottom + 8

    let left = rect.right - menuWidth

    top = Math.max(
      screenPadding,
      Math.min(top, window.innerHeight - menuHeight - screenPadding),
    )

    left = Math.max(
      screenPadding,
      Math.min(left, window.innerWidth - menuWidth - screenPadding),
    )

    setMenuPosition({ top, left })
    setMenuId(bookingId)
  }

  const isCustomPackage =
    !activeForm.packageId && Boolean(activeForm.packageName)

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.25em] text-[#A58B69]">
            Studio Operations
          </p>

          <h1 className="font-serif text-3xl tracking-tight text-[#171A18] sm:text-4xl">
            Bookings
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#77766F]">
            Manage confirmed events, packages, payments and client bookings.
          </p>
        </div>

        <button
          onClick={openNewBooking}
          className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35]"
        >
          <Plus size={17} />
          Add Booking
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active Bookings" value={stats.active} />
        <StatCard label="Booking Revenue" value={formatCurrency(stats.totalRevenue)} />
        <StatCard label="Collected" value={formatCurrency(stats.totalCollected)} />
        <StatCard label="Outstanding" value={formatCurrency(stats.outstanding)} />
      </div>

      <div className="overflow-hidden border border-[#E4E0D7] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#EAE7E0] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-serif text-xl text-[#171A18]">
              All Bookings
            </h2>

            <p className="mt-1 text-xs text-[#88867E]">
              Your studio's confirmed and upcoming events
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#96938A]"
              />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search bookings..."
                className="w-full border border-[#E5E1D8] bg-[#FAF9F6] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#A58B69] sm:w-64"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="border border-[#E5E1D8] bg-[#FAF9F6] px-3 py-2.5 text-sm outline-none focus:border-[#A58B69]"
            >
              <option value="All">All bookings</option>

              {bookingStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}

              {paymentStatuses.map((status) => (
                <option key={`payment-${status}`} value={status}>
                  Payment: {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="m-4 border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 items-center justify-center">
            <LoaderCircle size={24} className="animate-spin text-[#A58B69]" />
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F0E8]">
              <BriefcaseBusiness size={24} className="text-[#A58B69]" />
            </div>

            <h3 className="mt-5 font-serif text-xl text-[#171A18]">
              {bookings.length === 0 ? 'No bookings yet' : 'No bookings found'}
            </h3>

            <p className="mt-2 max-w-sm text-sm leading-6 text-[#77766F]">
              {bookings.length === 0
                ? 'Add your first booking to start managing confirmed events.'
                : 'Try adjusting your search or filter.'}
            </p>

            {bookings.length === 0 && (
              <button
                onClick={openNewBooking}
                className="mt-5 border border-[#171A18] px-4 py-2.5 text-sm text-[#171A18] transition hover:bg-[#171A18] hover:text-[#F3F0E8]"
              >
                <Plus size={15} className="mr-2 inline" />
                Create Booking
              </button>
            )}
          </div>
        ) : (
          <div
            className="overflow-x-auto"
            onScroll={() => {
              setMenuId(null)
              setMenuPosition(null)
            }}
          >
            <table className="w-full min-w-[1000px]">
              <thead>
                <tr className="bg-[#FAF9F6] text-left">
                  <TableHeading>Client</TableHeading>
                  <TableHeading>Event</TableHeading>
                  <TableHeading>Event Date</TableHeading>
                  <TableHeading>Package</TableHeading>
                  <TableHeading>Amount</TableHeading>
                  <TableHeading>Payment</TableHeading>
                  <TableHeading>Status</TableHeading>
                  <TableHeading align="right">Actions</TableHeading>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EEEAE3]">
                {pagination.pageItems.map((booking) => (
                  <tr key={booking.id} className="transition hover:bg-[#FCFBF8]">
                    <td className="px-5 py-4">
                      <button
                        onClick={() => setSelectedBooking(booking)}
                        className="text-left font-medium text-[#171A18] transition hover:text-[#A58B69]"
                      >
                        {booking.clientName || 'Unnamed client'}
                      </button>

                      <div className="mt-1 text-xs text-[#77766F]">
                        {booking.phone || ''}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-sm text-[#171A18]">
                      {booking.eventType || '—'}
                    </td>

                    <td className="px-5 py-4">
                      <span className="flex items-center gap-2 text-sm text-[#77766F]">
                        <CalendarDays size={14} />
                        {formatDate(booking.eventDate)}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-sm text-[#77766F]">
                      {booking.packageName || '—'}
                    </td>

                    <td className="px-5 py-4 text-sm text-[#171A18]">
                      {formatCurrency(booking.totalAmount)}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge
                        status={
                          booking.paymentStatus ||
                          getPaymentStatus(booking.totalAmount, booking.advancePaid)
                        }
                        styles={paymentStatusStyles}
                      />
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge
                        status={booking.bookingStatus || 'Pending'}
                        styles={bookingStatusStyles}
                      />
                    </td>

                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={(e) => toggleActionMenu(e, booking.id)}
                        className="inline-flex p-2 text-[#77766F] transition hover:bg-[#F3F0E8] hover:text-[#171A18]"
                        aria-label="Booking actions"
                        aria-expanded={menuId === booking.id}
                      >
                        <MoreHorizontal size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredBookings.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="bookings"
          />
        )}
      </div>

      {menuId && menuPosition && (
        <>
          <button
            type="button"
            aria-label="Close booking actions"
            className="fixed inset-0 z-[90] cursor-default"
            onClick={() => {
              setMenuId(null)
              setMenuPosition(null)
            }}
          />

          <div
            className="fixed z-[100] w-48 border border-[#E5E1D8] bg-white py-1 text-left shadow-xl"
            style={{ top: menuPosition.top, left: menuPosition.left }}
          >
            <p className="px-3 py-2 text-[10px] uppercase tracking-wider text-[#88867E]">
              Booking status
            </p>

            {bookingStatuses.map((status) => (
              <button
                key={status}
                onClick={() => handleBookingStatus(menuId, status)}
                className="block w-full px-3 py-2 text-left text-sm text-[#171A18] transition hover:bg-[#F3F0E8]"
              >
                {status}
              </button>
            ))}

            <div className="my-1 border-t border-[#EAE7E0]" />

            <button
              onClick={() => handleDelete(menuId)}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 transition hover:bg-red-50"
            >
              <Trash2 size={14} />
              Delete booking
            </button>
          </div>
        </>
      )}

      {isFormOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5 sm:px-8">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Studio Operations
                </p>

                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {editingId ? 'Edit Booking' : 'New Booking'}
                </h2>
              </div>

              <button
                onClick={closeForm}
                className="p-2 text-[#77766F] hover:bg-white"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="overflow-y-auto px-6 py-6 sm:px-8"
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <FormField label="Select Existing Client">
                    <select
                      value={activeForm.clientId}
                      onChange={handleClientSelect}
                      className="form-input"
                    >
                      <option value="">Select client or enter manually</option>

                      {clients.map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.name}
                          {client.phone ? ` — ${client.phone}` : ''}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </div>

                <FormField label="Client Name *">
                  <input
                    required
                    name="clientName"
                    value={activeForm.clientName}
                    onChange={handleFieldChange}
                    placeholder="Client name"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Phone">
                  <input
                    name="phone"
                    value={activeForm.phone}
                    onChange={handleFieldChange}
                    placeholder="Phone number"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Email">
                  <input
                    type="email"
                    name="email"
                    value={activeForm.email}
                    onChange={handleFieldChange}
                    placeholder="Email address"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Event Type">
                  <select
                    name="eventType"
                    value={activeForm.eventType}
                    onChange={handleFieldChange}
                    className="form-input"
                  >
                    <option>Wedding</option>
                    <option>Engagement</option>
                    <option>Pre-wedding</option>
                    <option>Reception</option>
                    <option>Haldi</option>
                    <option>Mehendi</option>
                    <option>Other</option>
                  </select>
                </FormField>

                <FormField label="Event Date">
                  <input
                    type="date"
                    name="eventDate"
                    value={activeForm.eventDate}
                    onChange={handleFieldChange}
                    className="form-input"
                  />
                </FormField>

                <FormField label="Venue">
                  <input
                    name="venue"
                    value={activeForm.venue}
                    onChange={handleFieldChange}
                    placeholder="Venue / location"
                    className="form-input"
                  />
                </FormField>

                <div className="sm:col-span-2">
                  <FormField label="Select Photography Package">
                    <select
                      value={
                        activeForm.packageId
                          ? activeForm.packageId
                          : isCustomPackage
                            ? '__custom__'
                            : ''
                      }
                      onChange={handlePackageSelect}
                      className="form-input"
                    >
                      <option value="">Select a package</option>
                      {packages.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                          {item.status === 'Inactive' ? ' (Inactive)' : ''}
                        </option>
                      ))}
                      <option value="__custom__">Custom Package</option>
                    </select>
                  </FormField>

                  {activeForm.packageId && !selectedPackage && (
                    <p className="mt-2 text-xs text-amber-700">
                      This package is no longer in your package list. Its saved
                      booking details have been retained.
                    </p>
                  )}
                </div>

                {isCustomPackage && (
                  <div className="sm:col-span-2">
                    <FormField label="Custom Package Name">
                      <input
                        name="packageName"
                        value={activeForm.packageName}
                        onChange={handleFieldChange}
                        placeholder="Enter custom package name"
                        className="form-input"
                      />
                    </FormField>
                  </div>
                )}

                {selectedPackage && (
                  <div className="sm:col-span-2 border border-[#DED9CF] bg-white p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-serif text-lg text-[#171A18]">
                          {selectedPackage.name}
                        </p>
                        <p className="mt-1 text-xs text-[#88867E]">
                          {selectedPackage.category || 'Photography package'}
                          {selectedPackage.duration
                            ? ` · ${selectedPackage.duration}`
                            : ''}
                        </p>
                      </div>

                      <p className="font-serif text-lg text-[#A58B69]">
                        {formatCurrency(selectedPackage.price)}
                      </p>
                    </div>

                    {selectedPackage.description && (
                      <p className="mt-3 text-sm leading-6 text-[#77766F]">
                        {selectedPackage.description}
                      </p>
                    )}

                    {selectedPackage.deliverables?.length > 0 && (
                      <div className="mt-4">
                        <p className="text-xs font-medium text-[#55544E]">
                          Package inclusions
                        </p>
                        <ul className="mt-2 space-y-1">
                          {selectedPackage.deliverables.map((item, index) => (
                            <li
                              key={`${item}-${index}`}
                              className="flex items-start gap-2 text-sm text-[#77766F]"
                            >
                              <span className="text-[#A58B69]">•</span>
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {selectedPackage.addOns?.length > 0 && (
                      <div className="mt-4 border-t border-[#EEEAE3] pt-3">
                        <p className="text-xs font-medium text-[#55544E]">
                          Available add-ons
                        </p>
                        <div className="mt-2 space-y-1">
                          {selectedPackage.addOns.map((addon, index) => (
                            <div
                              key={`${addon.name}-${index}`}
                              className="flex justify-between gap-3 text-sm text-[#77766F]"
                            >
                              <span>{addon.name}</span>
                              <span>
                                {addon.price != null
                                  ? formatCurrency(addon.price)
                                  : 'Price not specified'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <FormField label="Total Booking Amount (₹)">
                  <input
                    type="number"
                    min="0"
                    name="totalAmount"
                    value={activeForm.totalAmount}
                    onChange={handleFieldChange}
                    placeholder="Total amount"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Advance Paid (₹)">
                  <input
                    type="number"
                    min="0"
                    name="advancePaid"
                    value={activeForm.advancePaid}
                    onChange={handleFieldChange}
                    placeholder="Amount received"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Booking Status">
                  <select
                    name="bookingStatus"
                    value={activeForm.bookingStatus}
                    onChange={handleFieldChange}
                    className="form-input"
                  >
                    {bookingStatuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Payment Status">
                  <select
                    value={getPaymentStatus(activeForm.totalAmount, activeForm.advancePaid)}
                    disabled
                    className="form-input"
                  >
                    {paymentStatuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </FormField>

                <div className="sm:col-span-2">
                  <FormField label="Notes">
                    <textarea
                      name="notes"
                      value={activeForm.notes}
                      onChange={handleFieldChange}
                      rows={4}
                      placeholder="Booking details, requirements, schedule..."
                      className="form-input resize-y"
                    />
                  </FormField>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="border border-[#DED9CF] bg-white p-4">
                  <p className="text-xs text-[#77766F]">Advance Received</p>
                  <p className="mt-2 font-serif text-xl text-[#171A18]">
                    {formatCurrency(activeForm.advancePaid)}
                  </p>
                </div>

                <div className="border border-[#DED9CF] bg-white p-4">
                  <p className="text-xs text-[#77766F]">Balance Due</p>
                  <p className="mt-2 font-serif text-xl text-[#171A18]">
                    {formatCurrency(
                      Math.max(
                        0,
                        Number(activeForm.totalAmount || 0) -
                          Number(activeForm.advancePaid || 0),
                      ),
                    )}
                  </p>
                </div>
              </div>

              {saveError && (
                <div className="mt-5 border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {saveError}
                </div>
              )}

              <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[#DED9CF] pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeForm}
                  className="border border-[#D4CEC3] px-5 py-3 text-sm text-[#171A18] transition hover:bg-white"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-6 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35] disabled:opacity-60"
                >
                  {saving && (
                    <LoaderCircle size={16} className="animate-spin" />
                  )}
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Update Booking'
                      : 'Save Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {conflictBookings.length > 0 && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-[#171A18]/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#F3F0E8] shadow-2xl">
            <div className="border-b border-[#DED9CF] px-6 py-5 sm:px-7">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                  <AlertTriangle size={21} />
                </div>

                <div>
                  <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                    Schedule Conflict
                  </p>

                  <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                    Existing booking found
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-[#77766F]">
                    There {conflictBookings.length === 1 ? 'is already' : 'are already'}{' '}
                    {conflictBookings.length === 1
                      ? 'a booking'
                      : `${conflictBookings.length} bookings`}{' '}
                    scheduled for {formatDate(activeForm.eventDate)}.
                    Please review the details before continuing.
                  </p>
                </div>
              </div>
            </div>

            <div className="max-h-64 space-y-3 overflow-y-auto px-6 py-5 sm:px-7">
              {conflictBookings.map((booking) => (
                <div
                  key={booking.id}
                  className="border border-[#DED9CF] bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-[#171A18]">
                      {booking.clientName || 'Unnamed client'}
                    </p>

                    <StatusBadge
                      status={booking.bookingStatus || 'Pending'}
                      styles={bookingStatusStyles}
                    />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-[#88867E]">Event</p>
                      <p className="mt-1 text-[#171A18]">
                        {booking.eventType || 'Not specified'}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[#88867E]">Venue</p>
                      <p className="mt-1 text-[#171A18]">
                        {booking.venue || 'Not specified'}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[#88867E]">Client phone</p>
                      <p className="mt-1 text-[#171A18]">
                        {booking.phone || 'Not specified'}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-[#88867E]">Booking amount</p>
                      <p className="mt-1 text-[#171A18]">
                        {formatCurrency(booking.totalAmount)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#DED9CF] px-6 py-5 sm:px-7">
              <p className="mb-4 text-xs leading-5 text-[#77766F]">
                You can still create this booking, but make sure the studio is
                available for all events scheduled on this date.
              </p>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={cancelDateConflict}
                  disabled={saving}
                  className="border border-[#D4CEC3] px-5 py-3 text-sm text-[#171A18] transition hover:bg-white disabled:opacity-60"
                >
                  Go Back
                </button>

                <button
                  type="button"
                  onClick={confirmDateConflict}
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35] disabled:opacity-60"
                >
                  {saving && (
                    <LoaderCircle size={16} className="animate-spin" />
                  )}
                  {saving ? 'Saving...' : 'Continue Anyway'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedBooking && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Booking Profile
                </p>

                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {selectedBooking.clientName}
                </h2>
              </div>

              <button
                onClick={() => setSelectedBooking(null)}
                className="p-2 text-[#77766F] hover:bg-white"
                aria-label="Close profile"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 px-6 py-6">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  status={selectedBooking.bookingStatus || 'Pending'}
                  styles={bookingStatusStyles}
                />

                <StatusBadge
                  status={
                    selectedBooking.paymentStatus ||
                    getPaymentStatus(
                      selectedBooking.totalAmount,
                      selectedBooking.advancePaid,
                    )
                  }
                  styles={paymentStatusStyles}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => openEditBooking(selectedBooking)}
                  className="bg-[#171A18] px-4 py-2 text-sm text-[#F3F0E8] hover:bg-[#343B35]"
                >
                  Edit Booking
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <DetailItem label="Phone" value={selectedBooking.phone} />
                <DetailItem label="Email" value={selectedBooking.email} />
                <DetailItem label="Event Type" value={selectedBooking.eventType} />
                <DetailItem label="Event Date" value={formatDate(selectedBooking.eventDate)} />
                <DetailItem label="Venue" value={selectedBooking.venue} />
                <DetailItem label="Package" value={selectedBooking.packageName} />
                <DetailItem label="Total Amount" value={formatCurrency(selectedBooking.totalAmount)} />
                <DetailItem label="Advance Paid" value={formatCurrency(selectedBooking.advancePaid)} />
                <DetailItem
                  label="Balance Due"
                  value={formatCurrency(
                    Math.max(
                      0,
                      Number(selectedBooking.totalAmount || 0) -
                        Number(selectedBooking.advancePaid || 0),
                    ),
                  )}
                />
              </div>

              {selectedBooking.packageSnapshot?.deliverables?.length > 0 && (
                <div className="border-t border-[#DED9CF] pt-5">
                  <p className="mb-3 text-xs font-medium text-[#55544E]">
                    Package inclusions at booking
                  </p>
                  <ul className="space-y-2">
                    {selectedBooking.packageSnapshot.deliverables.map((item, index) => (
                      <li key={`${item}-${index}`} className="text-sm text-[#77766F]">
                        • {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                {selectedBooking.phone && (
                  <a
                    href={`tel:${selectedBooking.phone}`}
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] hover:bg-white"
                  >
                    <Phone size={15} />
                    Call
                  </a>
                )}

                {selectedBooking.email && (
                  <a
                    href={`mailto:${selectedBooking.email}`}
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] hover:bg-white"
                  >
                    <Mail size={15} />
                    Email
                  </a>
                )}

                {selectedBooking.phone && (
                  <a
                    href={`https://wa.me/${selectedBooking.phone.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] hover:bg-white"
                  >
                    WhatsApp
                  </a>
                )}
              </div>

              <div className="border-t border-[#DED9CF] pt-5">
                <p className="mb-2 text-xs font-medium text-[#55544E]">
                  Notes
                </p>

                <div className="whitespace-pre-wrap bg-white p-4 text-sm leading-6 text-[#77766F]">
                  {selectedBooking.notes || 'No notes added.'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this booking?"
        message={
          deleteTarget?.clientName
            ? `Are you sure you want to delete the booking for ${deleteTarget.clientName}? This action cannot be undone.`
            : 'Are you sure you want to delete this booking? This action cannot be undone.'
        }
        confirmLabel="Delete booking"
        loading={deleting}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null)
        }}
        onConfirm={confirmDelete}
      />
    </div>
  )
}

function StatCard({ label, value }) {
  return (
    <div className="border border-[#E4E0D7] bg-white p-5 sm:p-6">
      <p className="text-xs text-[#77766F]">{label}</p>
      <p className="mt-3 font-serif text-2xl text-[#171A18] sm:text-3xl">
        {value}
      </p>
      <div className="mt-4 h-px w-10 bg-[#A58B69]" />
    </div>
  )
}

function FormField({ label, children }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-medium text-[#55544E]">
        {label}
      </span>
      {children}
    </label>
  )
}

function DetailItem({ label, value }) {
  return (
    <div>
      <p className="mb-1 text-[10px] font-medium uppercase tracking-[0.15em] text-[#88867E]">
        {label}
      </p>
      <p className="break-words text-sm text-[#171A18]">
        {value || 'Not specified'}
      </p>
    </div>
  )
}

function TableHeading({ children, align }) {
  return (
    <th
      className={`px-5 py-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[#88867E] ${
        align === 'right' ? 'text-right' : 'text-left'
      }`}
    >
      {children}
    </th>
  )
}
