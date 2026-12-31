
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Search,
  Plus,
  Users,
  Phone,
  Mail,
  MapPin,
  CalendarDays,
  Pencil,
  Trash2,
  X,
  UserRound,
  BriefcaseBusiness,
  IndianRupee,
  LoaderCircle,
  Package,
  Wallet,
} from 'lucide-react'

import {
  subscribeToClients,
  createClient,
  updateClient,
  deleteClient,
} from '../services/clientService'

import { subscribeToBookings } from '../services/bookingService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import ConfirmDialog from '../components/ConfirmDialog'

const emptyClient = {
  name: '',
  phone: '',
  email: '',
  notes: '',
  status: 'Active',
}

export default function Clients() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [clients, setClients] = useState([])
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingClient, setEditingClient] = useState(null)
  const [form, setForm] = useState(emptyClient)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [profileOverride, setProfileOverride] = useState(undefined)
  const selectedClientId =
    profileOverride === undefined ? searchParams.get('id') : profileOverride

  function openClientProfile(clientId) {
    setProfileOverride(clientId)
  }

  function closeClientProfile() {
    setProfileOverride(null)
    if (searchParams.get('id')) {
      setSearchParams({}, { replace: true })
    }
  }

  useEffect(() => {
    let clientsLoaded = false
    let bookingsLoaded = false

    const updateLoading = () => {
      if (clientsLoaded && bookingsLoaded) {
        setLoading(false)
      }
    }

    const unsubscribeClients = subscribeToClients(
      (data) => {
        setClients(data)
        clientsLoaded = true
        updateLoading()
      },
      () => {
        setError('Unable to load clients.')
        clientsLoaded = true
        updateLoading()
      },
    )

    const unsubscribeBookings = subscribeToBookings(
      (data) => {
        setBookings(data)
        bookingsLoaded = true
        updateLoading()
      },
      () => {
        setError('Unable to load booking history.')
        bookingsLoaded = true
        updateLoading()
      },
    )

    return () => {
      unsubscribeClients()
      unsubscribeBookings()
    }
  }, [])

  const bookingsByClient = useMemo(() => {
    const grouped = {}

    bookings.forEach((booking) => {
      if (!booking.clientId) return

      if (!grouped[booking.clientId]) {
        grouped[booking.clientId] = []
      }

      grouped[booking.clientId].push(booking)
    })

    Object.values(grouped).forEach((clientBookings) => {
      clientBookings.sort((a, b) => {
        return getDateKey(a.eventDate).localeCompare(
          getDateKey(b.eventDate),
        )
      })
    })

    return grouped
  }, [bookings])

  const clientSummaries = useMemo(() => {
    return clients.map((client) => {
      const clientBookings = bookingsByClient[client.id] || []

      const totalAmount = clientBookings.reduce(
        (sum, booking) => sum + Number(booking.totalAmount || 0),
        0,
      )

      const advancePaid = clientBookings.reduce(
        (sum, booking) => sum + Number(booking.advancePaid || 0),
        0,
      )

      const today = getTodayKey()

      const upcomingBookings = clientBookings.filter((booking) => {
        const date = getDateKey(booking.eventDate)

        return (
          date &&
          date >= today &&
          !['Cancelled', 'Completed'].includes(booking.bookingStatus)
        )
      })

      return {
        ...client,
        bookings: clientBookings,
        bookingCount: clientBookings.length,
        upcomingCount: upcomingBookings.length,
        totalAmount,
        advancePaid,
        balanceAmount: Math.max(0, totalAmount - advancePaid),
      }
    })
  }, [clients, bookingsByClient])

  const filteredClients = useMemo(() => {
    return clientSummaries.filter((client) => {
      const bookingSearch = client.bookings
        .map((booking) =>
          [
            booking.eventType,
            booking.eventDate,
            booking.venue,
            booking.packageName,
          ]
            .filter(Boolean)
            .join(' '),
        )
        .join(' ')

      const searchableText = [
        client.name,
        client.phone,
        client.email,
        bookingSearch,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      const matchesSearch = searchableText.includes(search.toLowerCase())

      const matchesStatus =
        statusFilter === 'All' || client.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [clientSummaries, search, statusFilter])

  const pagination = usePagination(
    filteredClients,
    `${search}|${statusFilter}`,
  )

  const activeCount = clients.filter((c) => c.status === 'Active').length
  const completedCount = clients.filter((c) => c.status === 'Completed').length
  const archivedCount = clients.filter((c) => c.status === 'Archived').length

  const selectedClient = clientSummaries.find(
    (client) => client.id === selectedClientId,
  )

  function openAddModal() {
    setEditingClient(null)
    setForm(emptyClient)
    setError('')
    setModalOpen(true)
  }

  function openEditModal(client) {
    setEditingClient(client)
    setForm({
      ...emptyClient,
      name: client.name || '',
      phone: client.phone || '',
      email: client.email || '',
      notes: client.notes || '',
      status: client.status || 'Active',
    })
    setError('')
    setModalOpen(true)
    closeClientProfile()
  }

  function handleChange(e) {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')

    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
      }

      if (editingClient) {
        await updateClient(editingClient.id, payload)
      } else {
        await createClient(payload)
      }

      setModalOpen(false)
      setForm(emptyClient)
      setEditingClient(null)
    } catch (err) {
      console.error(err)
      setError('Unable to save client. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  function handleDelete(client) {
    setDeleteTarget(client)
  }

  async function confirmDelete() {
    if (!deleteTarget?.id || deleting) return

    setDeleting(true)

    try {
      await deleteClient(deleteTarget.id)
      closeClientProfile()
      setError('')
      setDeleteTarget(null)
    } catch (err) {
      console.error(err)

      setError(
        err.message ||
          'Unable to delete client. Check whether this client has linked bookings.',
      )
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  const money = (value) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(Number(value || 0))

  return (
    <div className="min-h-screen bg-[#F3F0E8] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-[10px] uppercase tracking-[0.3em] text-[#A58B69]">
              Studio CRM
            </p>
            <h1 className="font-serif text-3xl text-[#171A18] sm:text-4xl">
              Clients
            </h1>
            <p className="mt-2 text-sm text-[#77796F]">
              Manage client profiles and their complete booking history.
            </p>
          </div>

          <button
            onClick={openAddModal}
            className="flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35]"
          >
            <Plus size={17} />
            Add Client
          </button>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total Clients" value={clients.length} icon={Users} />
          <StatCard label="Active" value={activeCount} icon={BriefcaseBusiness} />
          <StatCard label="Completed" value={completedCount} icon={CalendarDays} />
          <StatCard label="Archived" value={archivedCount} icon={UserRound} />
        </div>

        <div className="mb-6 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#92978F]"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client, phone, event, venue..."
              className="w-full border border-[#DED9CF] bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-[#A58B69]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none"
          >
            <option value="All">All statuses</option>
            <option value="Active">Active</option>
            <option value="Completed">Completed</option>
            <option value="Archived">Archived</option>
          </select>
        </div>

        {error && (
          <div className="mb-4 flex items-start justify-between gap-3 border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <span>{error}</span>
            <button onClick={() => setError('')}>
              <X size={16} />
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-20 text-[#A58B69]">
            <LoaderCircle size={30} className="animate-spin" />
          </div>
        ) : filteredClients.length === 0 ? (
          <div className="border border-[#DED9CF] bg-white px-6 py-20 text-center">
            <Users size={32} className="mx-auto mb-4 text-[#A58B69]" />
            <h3 className="font-serif text-xl text-[#171A18]">
              No clients found
            </h3>
            <p className="mt-2 text-sm text-[#77796F]">
              Add your first client or adjust your search.
            </p>
            <button
              onClick={openAddModal}
              className="mt-6 bg-[#171A18] px-5 py-3 text-sm text-white"
            >
              Add Client
            </button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pagination.pageItems.map((client) => (
              <div
                key={client.id}
                className="border border-[#DED9CF] bg-white p-5 transition hover:border-[#A58B69]"
              >
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-[#343B35] text-[#C6A982]">
                      <UserRound size={20} />
                    </div>

                    <div className="min-w-0">
                      <h3 className="truncate font-serif text-lg text-[#171A18]">
                        {client.name}
                      </h3>
                      <p className="text-xs text-[#77796F]">
                        {client.bookingCount}{' '}
                        {client.bookingCount === 1 ? 'booking' : 'bookings'}
                      </p>
                    </div>
                  </div>

                  <StatusBadge status={client.status} />
                </div>

                <div className="space-y-2 text-sm text-[#686C64]">
                  {client.phone && (
                    <a
                      href={`tel:${client.phone}`}
                      className="flex items-center gap-2 hover:text-[#A58B69]"
                    >
                      <Phone size={15} />
                      {client.phone}
                    </a>
                  )}

                  {client.email && (
                    <a
                      href={`mailto:${client.email}`}
                      className="flex items-center gap-2 break-all hover:text-[#A58B69]"
                    >
                      <Mail size={15} />
                      {client.email}
                    </a>
                  )}
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 border-y border-[#EEEAE2] py-4">
                  <div>
                    <p className="text-xs text-[#92978F]">Total bookings</p>
                    <p className="mt-1 font-medium text-[#171A18]">
                      {client.bookingCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#92978F]">Upcoming</p>
                    <p className="mt-1 font-medium text-[#171A18]">
                      {client.upcomingCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#92978F]">Total amount</p>
                    <p className="mt-1 text-sm font-medium text-[#171A18]">
                      {money(client.totalAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#92978F]">Advance paid</p>
                    <p className="mt-1 text-sm font-medium text-[#475B45]">
                      {money(client.advancePaid)}
                    </p>
                  </div>
                  <div className="col-span-2 flex justify-between border-t border-[#EEEAE2] pt-3">
                    <span className="text-xs text-[#77796F]">
                      Outstanding balance
                    </span>
                    <span className="text-sm font-medium text-[#A58B69]">
                      {money(client.balanceAmount)}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex gap-2">
                  <button
                    onClick={() => openClientProfile(client.id)}
                    className="flex-1 border border-[#DED9CF] px-3 py-2 text-xs text-[#171A18] transition hover:bg-[#F3F0E8]"
                  >
                    View Profile
                  </button>

                  <button
                    onClick={() => openEditModal(client)}
                    title="Edit"
                    className="border border-[#DED9CF] p-2 text-[#77796F] hover:text-[#A58B69]"
                  >
                    <Pencil size={16} />
                  </button>

                  <button
                    onClick={() => handleDelete(client)}
                    title="Delete"
                    className="border border-[#DED9CF] p-2 text-[#77796F] hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && filteredClients.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="clients"
            className="mt-4 border border-[#DED9CF] bg-white"
          />
        )}
      </div>

      {modalOpen && (
        <ClientModal
          form={form}
          editingClient={editingClient}
          saving={saving}
          error={error}
          onChange={handleChange}
          onSubmit={handleSubmit}
          onClose={() => setModalOpen(false)}
        />
      )}

      {selectedClient && (
        <ClientProfile
          client={selectedClient}
          money={money}
          onClose={closeClientProfile}
          onEdit={() => openEditModal(selectedClient)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this client?"
        message={
          deleteTarget?.name
            ? `Delete client "${deleteTarget.name}"? This cannot be undone.`
            : 'Delete this client? This cannot be undone.'
        }
        confirmLabel="Delete client"
        loading={deleting}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null)
        }}
        onConfirm={confirmDelete}
      />
    </div>
  )
}

function StatCard({ label, value, icon: Icon }) {
  return (
    <div className="border border-[#DED9CF] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[#77796F]">{label}</p>
        <Icon size={18} className="text-[#A58B69]" />
      </div>
      <p className="mt-3 font-serif text-2xl text-[#171A18]">{value}</p>
    </div>
  )
}

function StatusBadge({ status }) {
  const styles = {
    Active: 'bg-[#E8EDE6] text-[#475B45]',
    Completed: 'bg-[#EAE5DC] text-[#786347]',
    Archived: 'bg-[#ECECEC] text-[#6D6D6D]',
  }

  return (
    <span
      className={`shrink-0 px-2.5 py-1 text-[10px] uppercase tracking-wide ${
        styles[status] || styles.Active
      }`}
    >
      {status || 'Active'}
    </span>
  )
}

function BookingStatusBadge({ status }) {
  const styles = {
    Confirmed: 'bg-[#E8EDE6] text-[#475B45]',
    Completed: 'bg-[#EAE5DC] text-[#786347]',
    Pending: 'bg-[#F5EEDC] text-[#92733F]',
    Cancelled: 'bg-red-50 text-red-600',
  }

  return (
    <span
      className={`shrink-0 px-2.5 py-1 text-[10px] uppercase tracking-wide ${
        styles[status] || 'bg-[#ECECEC] text-[#6D6D6D]'
      }`}
    >
      {status || 'Pending'}
    </span>
  )
}

function ClientModal({
  form,
  editingClient,
  saving,
  error,
  onChange,
  onSubmit,
  onClose,
}) {
  const fields = [
    { label: 'Client Name', name: 'name', required: true },
    { label: 'Phone', name: 'phone', type: 'tel' },
    { label: 'Email', name: 'email', type: 'email' },
  ]

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto bg-[#F3F0E8]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DED9CF] bg-[#F3F0E8] px-5 py-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
              Client management
            </p>
            <h2 className="mt-1 font-serif text-2xl text-[#171A18]">
              {editingClient ? 'Edit Client' : 'New Client'}
            </h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-black/5">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <div key={field.name}>
                <label className="mb-1.5 block text-xs text-[#686C64]">
                  {field.label}
                </label>
                <input
                  name={field.name}
                  type={field.type || 'text'}
                  value={form[field.name] ?? ''}
                  onChange={onChange}
                  required={field.required}
                  className="w-full border border-[#DED9CF] bg-white px-3 py-3 text-sm outline-none focus:border-[#A58B69]"
                />
              </div>
            ))}

            <div>
              <label className="mb-1.5 block text-xs text-[#686C64]">
                Client Status
              </label>
              <select
                name="status"
                value={form.status}
                onChange={onChange}
                className="w-full border border-[#DED9CF] bg-white px-3 py-3 text-sm outline-none focus:border-[#A58B69]"
              >
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
                <option value="Archived">Archived</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs text-[#686C64]">
                Notes
              </label>
              <textarea
                name="notes"
                value={form.notes || ''}
                onChange={onChange}
                rows={4}
                className="w-full resize-y border border-[#DED9CF] bg-white px-3 py-3 text-sm outline-none focus:border-[#A58B69]"
                placeholder="Client preferences, details, special requests..."
              />
            </div>
          </div>

          <p className="mt-4 text-xs leading-5 text-[#77796F]">
            Event dates, packages and payment details are managed separately
            in each booking. You can view all of them from the client profile.
          </p>

          {error && (
            <p className="mt-4 text-sm text-red-600">{error}</p>
          )}

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="border border-[#DED9CF] px-5 py-3 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-white disabled:opacity-50"
            >
              {saving && <LoaderCircle size={16} className="animate-spin" />}
              {saving
                ? 'Saving...'
                : editingClient
                  ? 'Update Client'
                  : 'Save Client'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function ClientProfile({ client, money, onClose, onEdit }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto bg-[#F3F0E8]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#DED9CF] bg-[#F3F0E8] p-5">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
              Studio CRM
            </p>
            <h2 className="mt-1 font-serif text-2xl text-[#171A18]">
              Client Profile
            </h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-black/5">
            <X size={20} />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center bg-[#343B35] text-[#C6A982]">
                <UserRound size={26} />
              </div>
              <div>
                <h3 className="font-serif text-xl text-[#171A18]">
                  {client.name}
                </h3>
                <StatusBadge status={client.status} />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                to={`/admin/bookings?clientId=${client.id}`}
                className="flex items-center gap-2 bg-[#171A18] px-4 py-2 text-xs text-[#F3F0E8]"
              >
                Create booking
              </Link>
              <button
                onClick={onEdit}
                className="flex items-center gap-2 border border-[#DED9CF] px-4 py-2 text-xs hover:bg-white"
              >
                <Pencil size={14} />
                Edit Client
              </button>
            </div>
          </div>

          <div className="grid gap-4 border-b border-[#DED9CF] pb-6 sm:grid-cols-2">
            <ProfileRow icon={Phone} label="Phone" value={client.phone} />
            <ProfileRow icon={Mail} label="Email" value={client.email} />
          </div>

          <div className="my-6">
            <h4 className="mb-4 text-xs uppercase tracking-[0.2em] text-[#A58B69]">
              Client Overview
            </h4>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <SummaryCard
                label="Total Bookings"
                value={client.bookingCount}
                icon={CalendarDays}
              />
              <SummaryCard
                label="Upcoming"
                value={client.upcomingCount}
                icon={BriefcaseBusiness}
              />
              <SummaryCard
                label="Total Amount"
                value={money(client.totalAmount)}
                icon={IndianRupee}
              />
              <SummaryCard
                label="Advance Paid"
                value={money(client.advancePaid)}
                icon={Wallet}
              />
            </div>

            <div className="mt-3 flex items-center justify-between border border-[#DED9CF] bg-white p-4">
              <span className="text-sm text-[#77796F]">
                Outstanding Balance
              </span>
              <span className="font-serif text-xl text-[#A58B69]">
                {money(client.balanceAmount)}
              </span>
            </div>
          </div>

          <div className="border-t border-[#DED9CF] pt-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h4 className="font-serif text-xl text-[#171A18]">
                  Booking History
                </h4>
                <p className="mt-1 text-xs text-[#77796F]">
                  Every event booked under this client profile.
                </p>
              </div>
              <span className="text-xs text-[#A58B69]">
                {client.bookingCount} events
              </span>
            </div>

            {client.bookings.length === 0 ? (
              <div className="border border-dashed border-[#DED9CF] bg-white px-4 py-10 text-center">
                <CalendarDays
                  size={26}
                  className="mx-auto mb-3 text-[#A58B69]"
                />
                <p className="text-sm text-[#171A18]">
                  No bookings linked yet
                </p>
                <p className="mt-1 text-xs text-[#77796F]">
                  New bookings associated with this client will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {client.bookings.map((booking) => (
                  <BookingHistoryCard
                    key={booking.id}
                    booking={booking}
                    money={money}
                  />
                ))}
              </div>
            )}
          </div>

          {client.notes && (
            <div className="mt-6 border-t border-[#DED9CF] pt-5">
              <h4 className="mb-2 text-xs uppercase tracking-[0.2em] text-[#A58B69]">
                Client Notes
              </h4>
              <p className="whitespace-pre-wrap text-sm leading-6 text-[#686C64]">
                {client.notes}
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            {client.phone && (
              <a
                href={`https://wa.me/${client.phone.replace(/\D/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 bg-[#343B35] px-4 py-3 text-center text-sm text-white"
              >
                WhatsApp
              </a>
            )}
            <button
              onClick={onClose}
              className="flex-1 border border-[#DED9CF] px-4 py-3 text-sm text-[#171A18]"
            >
              Close Profile
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function SummaryCard({ label, value, icon: Icon }) {
  return (
    <div className="border border-[#DED9CF] bg-white p-3">
      <Icon size={17} className="mb-3 text-[#A58B69]" />
      <p className="text-[11px] text-[#77796F]">{label}</p>
      <p className="mt-1 break-words font-serif text-lg text-[#171A18]">
        {value}
      </p>
    </div>
  )
}

function BookingHistoryCard({ booking, money }) {
  return (
    <div className="border border-[#DED9CF] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#A58B69]">
            {booking.eventType || 'Event'}
          </p>
          <h5 className="mt-1 font-serif text-lg text-[#171A18]">
            {booking.packageName || 'Photography Booking'}
          </h5>
        </div>

        <BookingStatusBadge status={booking.bookingStatus} />
      </div>

      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <ProfileRow
          icon={CalendarDays}
          label="Event Date"
          value={formatDate(booking.eventDate)}
        />
        <ProfileRow
          icon={MapPin}
          label="Venue"
          value={booking.venue}
        />
        <ProfileRow
          icon={Package}
          label="Package"
          value={booking.packageName}
        />
        <ProfileRow
          icon={Wallet}
          label="Payment Status"
          value={booking.paymentStatus || 'Pending'}
        />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#EEEAE2] pt-4">
        <div>
          <p className="text-[10px] text-[#92978F]">Total</p>
          <p className="mt-1 text-xs font-medium text-[#171A18] sm:text-sm">
            {money(booking.totalAmount)}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-[#92978F]">Advance</p>
          <p className="mt-1 text-xs font-medium text-[#475B45] sm:text-sm">
            {money(booking.advancePaid)}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-[#92978F]">Balance</p>
          <p className="mt-1 text-xs font-medium text-[#A58B69] sm:text-sm">
            {money(
              Math.max(
                0,
                Number(booking.totalAmount || 0) -
                  Number(booking.advancePaid || 0),
              ),
            )}
          </p>
        </div>
      </div>
    </div>
  )
}

function ProfileRow({ icon: Icon, label, value }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      {Icon && <Icon size={16} className="mt-0.5 shrink-0 text-[#A58B69]" />}
      <div className="min-w-0 flex-1">
        <p className="text-xs text-[#92978F]">{label}</p>
        <p className="break-words text-sm text-[#171A18]">{value || '—'}</p>
      </div>
    </div>
  )
}

function getDateKey(value) {
  if (!value) return ''

  if (typeof value === 'string') {
    return value.slice(0, 10)
  }

  if (value?.toDate) {
    return value.toDate().toISOString().slice(0, 10)
  }

  return ''
}

function getTodayKey() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatDate(value) {
  const dateKey = getDateKey(value)

  if (!dateKey) return '—'

  const date = new Date(`${dateKey}T00:00:00`)

  if (Number.isNaN(date.getTime())) return dateKey

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}
