
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Search,
  Plus,
  X,
  Phone,
  Mail,
  CalendarDays,
  MapPin,
  ChevronDown,
  MoreHorizontal,
  LoaderCircle,
  Inbox,
  Trash2,
  Package,
} from 'lucide-react'

import {
  createEnquiry,
  subscribeToEnquiries,
  updateEnquiry,
  deleteEnquiry,
} from '../services/enquiryService'

import {
  convertEnquiryToClient,
  findMatchingClientForEnquiry,
} from '../services/clientService'

import { subscribeToPackages } from '../services/packageService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import ConfirmDialog from '../components/ConfirmDialog'

const statuses = [
  'New',
  'Contacted',
  'Follow-up',
  'Confirmed',
  'Completed',
  'Cancelled',
]
const eventTypes = [
  'Wedding',
  'Pre-Wedding',
  'Engagement',
  'Reception',
  'Maternity',
  'Birthday',
  'Other',
]
const editableStatuses = statuses

const statusStyles = {
  New: 'bg-blue-50 text-blue-700 ring-blue-100',
  Contacted: 'bg-amber-50 text-amber-700 ring-amber-100',
  'Follow-up': 'bg-purple-50 text-purple-700 ring-purple-100',
  Confirmed: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  Completed: 'bg-teal-50 text-teal-700 ring-teal-100',
  Cancelled: 'bg-rose-50 text-rose-700 ring-rose-100',
  Converted: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  Lost: 'bg-stone-100 text-stone-600 ring-stone-200',
}

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  eventType: 'Wedding',
  eventDate: '',
  followUpDate: '',
  venue: '',
  packageId: '',
  packageName: '',
  budget: '',
  status: 'New',
  photographyRequirements: '',
  additionalMessage: '',
  notes: '',
}

function formatDate(dateValue) {
  if (!dateValue) return 'Not specified'

  const date = new Date(`${dateValue}T00:00:00`)

  if (Number.isNaN(date.getTime())) return dateValue

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function formatCurrency(value) {
  const amount = Number(value)

  if (!Number.isFinite(amount)) return 'Not specified'

  return `₹${amount.toLocaleString('en-IN')}`
}

function formatSubmittedAt(value) {
  const date = value?.toDate ? value.toDate() : new Date(value)
  if (!value || Number.isNaN(date.getTime())) return 'Not recorded'

  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  })
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
        statusStyles[status] || statusStyles.New
      }`}
    >
      {status || 'New'}
    </span>
  )
}

/* Portal-based action menu */
function EnquiryActionMenu({
  enquiry,
  open,
  onToggle,
  onStatusChange,
  onDelete,
}) {
  const [position, setPosition] = useState(null)
  const [buttonRef, setButtonRef] = useState(null)

  useEffect(() => {
    if (!open || !buttonRef) return

    function calculatePosition() {
      const rect = buttonRef.getBoundingClientRect()

      const menuHeight = 260
      const menuWidth = 192
      const gap = 8
      const viewportPadding = 12

      const spaceBelow = window.innerHeight - rect.bottom
      const openAbove = spaceBelow < menuHeight + gap

      let top = openAbove
        ? rect.top - menuHeight - gap
        : rect.bottom + gap

      top = Math.max(
        viewportPadding,
        Math.min(
          top,
          window.innerHeight - menuHeight - viewportPadding,
        ),
      )

      let left = rect.right - menuWidth

      left = Math.max(
        viewportPadding,
        Math.min(
          left,
          window.innerWidth - menuWidth - viewportPadding,
        ),
      )

      setPosition({ top, left })
    }

    calculatePosition()

    window.addEventListener('resize', calculatePosition)
    window.addEventListener('scroll', calculatePosition, true)

    return () => {
      window.removeEventListener('resize', calculatePosition)
      window.removeEventListener('scroll', calculatePosition, true)
    }
  }, [open, buttonRef])

  useEffect(() => {
    if (!open) return

    function handleOutsideClick(event) {
      if (
        !event.target.closest('[data-enquiry-menu-trigger]') &&
        !event.target.closest('[data-enquiry-menu-content]')
      ) {
        onToggle()
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape') {
        onToggle()
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open, onToggle])

  return (
    <>
      <button
        ref={setButtonRef}
        data-enquiry-menu-trigger
        onClick={onToggle}
        className="p-2 text-[#77766F] transition hover:bg-[#F3F0E8] hover:text-[#171A18]"
        aria-label="Enquiry actions"
        aria-expanded={open}
      >
        <MoreHorizontal size={18} />
      </button>

      {open &&
        position &&
        createPortal(
          <div
            data-enquiry-menu-content
            style={{
              position: 'fixed',
              top: position.top,
              left: position.left,
              zIndex: 9999,
            }}
            className="w-48 border border-[#E5E1D8] bg-white py-1 text-left shadow-xl"
          >
            <p className="px-3 py-2 text-[10px] uppercase tracking-wider text-[#88867E]">
              Change status
            </p>

            {editableStatuses.map((status) => (
              <button
                key={status}
                onClick={() => onStatusChange(enquiry.id, status)}
                className={`block w-full px-3 py-2 text-left text-sm transition hover:bg-[#F3F0E8] ${
                  enquiry.status === status
                    ? 'font-medium text-[#A58B69]'
                    : 'text-[#171A18]'
                }`}
              >
                {status}
              </button>
            ))}

            <div className="my-1 border-t border-[#EAE7E0]" />

            <button
              onClick={() => onDelete(enquiry.id)}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 transition hover:bg-red-50"
            >
              <Trash2 size={14} />
              Delete enquiry
            </button>
          </div>,
          document.body,
        )}
    </>
  )
}

export default function Enquiries() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [enquiries, setEnquiries] = useState([])
  const [packages, setPackages] = useState([])
  const [loading, setLoading] = useState(true)
  const [packagesLoading, setPackagesLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')
  const [eventTypeFilter, setEventTypeFilter] = useState('All')
  const [eventDateFilter, setEventDateFilter] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const [editingId, setEditingId] = useState(null)
  const [selectedEnquiry, setSelectedEnquiry] = useState(null)
  const [urlEnquiryClosed, setUrlEnquiryClosed] = useState(false)
  const urlEnquiry =
    !urlEnquiryClosed && searchParams.get('id')
      ? enquiries.find((item) => item.id === searchParams.get('id')) || null
      : null
  const activeEnquiry = selectedEnquiry || urlEnquiry
  const isLegacyWebsiteEnquiry =
    activeEnquiry?.source === 'website' &&
    activeEnquiry.additionalMessage === undefined &&
    activeEnquiry.photographyRequirements === undefined
  const activeAdditionalMessage =
    activeEnquiry?.additionalMessage ||
    (isLegacyWebsiteEnquiry ? activeEnquiry?.notes : '') ||
    ''
  const [menuId, setMenuId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // Conversion states
  const [convertingId, setConvertingId] = useState(null)
  const [checkingConversion, setCheckingConversion] = useState(false)
  const [conversionError, setConversionError] = useState('')
  const [conversionTarget, setConversionTarget] = useState(null)
  const [matchedClient, setMatchedClient] = useState(null)

  useEffect(() => {
    const unsubscribeEnquiries = subscribeToEnquiries(
      (data) => {
        setEnquiries(data)

        setSelectedEnquiry((previous) => {
          if (!previous) return null

          return data.find((item) => item.id === previous.id) || null
        })

        setConversionTarget((previous) => {
          if (!previous) return null

          return data.find((item) => item.id === previous.id) || null
        })

        setLoading(false)
        setError('')
      },
      (err) => {
        setError(err.message || 'Unable to load enquiries.')
        setLoading(false)
      },
    )

    return unsubscribeEnquiries
  }, [])

  // Subscribe to photography packages.
  useEffect(() => {
    const unsubscribe = subscribeToPackages(
      (data) => {
        setPackages(data)
        setPackagesLoading(false)
      },
      (err) => {
        console.error('Package listener error:', err)
        setPackagesLoading(false)
      },
    )

    return unsubscribe
  }, [])

  const activePackages = useMemo(
    () => packages.filter((item) => item.status === 'Active'),
    [packages],
  )

  const filteredEnquiries = useMemo(() => {
    return enquiries.filter((enquiry) => {
      const searchValue = search.toLowerCase().trim()

      const matchesSearch =
        !searchValue ||
        [
          enquiry.name,
          enquiry.email,
          enquiry.phone,
          enquiry.venue,
          enquiry.eventType,
          enquiry.packageName,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(searchValue),
          )

      const matchesStatus =
        activeFilter === 'All' || enquiry.status === activeFilter
      const matchesEventType =
        eventTypeFilter === 'All' || enquiry.eventType === eventTypeFilter
      const matchesEventDate =
        !eventDateFilter || enquiry.eventDate === eventDateFilter

      return (
        matchesSearch &&
        matchesStatus &&
        matchesEventType &&
        matchesEventDate
      )
    })
  }, [enquiries, search, activeFilter, eventTypeFilter, eventDateFilter])

  const pagination = usePagination(
    filteredEnquiries,
    `${search}|${activeFilter}|${eventTypeFilter}|${eventDateFilter}`,
  )

  const counts = useMemo(() => {
    return {
      total: enquiries.length,
      new: enquiries.filter((item) => item.status === 'New').length,
      contacted: enquiries.filter((item) => item.status === 'Contacted').length,
      followUp: enquiries.filter(
        (item) => item.status === 'Follow-up',
      ).length,
      confirmed: enquiries.filter((item) => item.status === 'Confirmed').length,
      completed: enquiries.filter((item) => item.status === 'Completed').length,
      converted: enquiries.filter(
        (item) =>
          item.status === 'Converted' || item.convertedToClientId,
      ).length,
    }
  }, [enquiries])
  const filterStatuses = [
    ...new Set([
      ...statuses,
      ...enquiries.map((item) => item.status).filter(Boolean),
    ]),
  ]
  const filterEventTypes = [
    ...new Set([
      ...eventTypes,
      ...enquiries.map((item) => item.eventType).filter(Boolean),
    ]),
  ]

  function handleFieldChange(e) {
    const { name, value } = e.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  function handlePackageChange(e) {
    const packageId = e.target.value

    if (!packageId) {
      setForm((previous) => ({
        ...previous,
        packageId: '',
        packageName: '',
      }))
      return
    }

    const selectedPackage = activePackages.find(
      (item) => item.id === packageId,
    )

    if (!selectedPackage) return

    setForm((previous) => ({
      ...previous,
      packageId: selectedPackage.id,
      packageName: selectedPackage.name,
    }))
  }

  function openNewEnquiry() {
    setEditingId(null)
    setForm(emptyForm)
    setSaveError('')
    setModalOpen(true)
  }

  function handleEdit(enquiry) {
    if (
      enquiry.convertedToClientId ||
      enquiry.status === 'Converted'
    ) {
      return
    }

    setEditingId(enquiry.id)

    setForm({
      name: enquiry.name || '',
      email: enquiry.email || '',
      phone: enquiry.phone || '',
      eventType: enquiry.eventType || 'Wedding',
      eventDate: enquiry.eventDate || '',
      followUpDate: enquiry.followUpDate || '',
      venue: enquiry.venue || '',
      packageId: enquiry.packageId || '',
      packageName: enquiry.packageName || '',
      budget: enquiry.budget ?? '',
      status: enquiry.status || 'New',
      photographyRequirements: enquiry.photographyRequirements || '',
      additionalMessage:
        enquiry.additionalMessage !== undefined
          ? enquiry.additionalMessage
          : enquiry.source === 'website' &&
              enquiry.photographyRequirements === undefined
            ? enquiry.notes || ''
            : '',
      notes:
        enquiry.source === 'website' &&
        enquiry.additionalMessage === undefined &&
        enquiry.photographyRequirements === undefined
          ? ''
          : enquiry.notes || '',
    })

    setSelectedEnquiry(null)
    setSaveError('')
    setModalOpen(true)
  }

  function closeForm() {
    setModalOpen(false)
    setEditingId(null)
    setForm(emptyForm)
    setSaveError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaveError('')

    if (saving) return

    setSaving(true)

    try {
      const enquiryData = {
        ...form,
        name: form.name.trim(),
        packageId: form.packageId || '',
        packageName: form.packageName || '',
        budget: form.budget ? Number(form.budget) : null,
      }

      if (
        enquiryData.budget !== null &&
        (!Number.isFinite(enquiryData.budget) ||
          enquiryData.budget < 0)
      ) {
        throw new Error('Please enter a valid non-negative budget.')
      }

      if (editingId) {
        await updateEnquiry(editingId, enquiryData)
      } else {
        await createEnquiry(enquiryData)
      }

      closeForm()
    } catch (err) {
      console.error('Save enquiry error:', err)
      setSaveError(err.message || 'Unable to save enquiry.')
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(id, status) {
    if (!editableStatuses.includes(status)) return

    try {
      await updateEnquiry(id, { status })
      setMenuId(null)
      setError('')
    } catch (err) {
      console.error('Status update error:', err)
      setError(err.message || 'Unable to update status.')
    }
  }

  // Check for an existing client before displaying confirmation.
  async function handleRequestConversion(enquiry) {
    if (checkingConversion || convertingId) return

    setCheckingConversion(true)
    setConversionError('')
    setMatchedClient(null)

    try {
      const match = await findMatchingClientForEnquiry(enquiry.id)

      setMatchedClient(match)
      setConversionTarget(enquiry)
    } catch (err) {
      console.error('Check existing client error:', err)
      setConversionError(
        err.message || 'Unable to check existing clients.',
      )
    } finally {
      setCheckingConversion(false)
    }
  }

  function closeConversionConfirmation() {
    if (convertingId) return

    setConversionTarget(null)
    setMatchedClient(null)
    setConversionError('')
  }

  // Create a new client or link the confirmed existing client.
  async function handleConvertToClient() {
    if (!conversionTarget || convertingId) return

    const targetId = conversionTarget.id

    setConvertingId(targetId)
    setConversionError('')

    try {
      const clientId = await convertEnquiryToClient(
        targetId,
        matchedClient?.id || null,
      )

      setConversionTarget(null)
      setMatchedClient(null)
      setSelectedEnquiry(null)
      setMenuId(null)

      if (clientId) {
        navigate(`/admin/bookings?clientId=${clientId}`)
      }
    } catch (err) {
      console.error('Convert enquiry error:', err)

      setConversionError(
        err.message || 'Unable to convert enquiry.',
      )
    } finally {
      setConvertingId(null)
    }
  }

  function handleDelete(id) {
    const enquiry = enquiries.find((item) => item.id === id) || { id }
    setMenuId(null)
    setDeleteTarget(enquiry)
  }

  async function confirmDelete() {
    if (!deleteTarget?.id || deleting) return

    setDeleting(true)

    try {
      await deleteEnquiry(deleteTarget.id)

      setError('')
      setDeleteTarget(null)

      if (selectedEnquiry?.id === deleteTarget.id) {
        setSelectedEnquiry(null)
      }

      if (conversionTarget?.id === deleteTarget.id) {
        setConversionTarget(null)
        setMatchedClient(null)
      }
    } catch (err) {
      console.error('Delete enquiry error:', err)
      setError(err.message || 'Unable to delete enquiry.')
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.25em] text-[#A58B69]">
            Client Management
          </p>

          <h1 className="font-serif text-3xl tracking-tight text-[#171A18] sm:text-4xl">
            Enquiries
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#77766F]">
            Every beautiful story begins with a conversation.
            Keep track of the couples who reach out to your studio.
          </p>
        </div>

        <button
          onClick={openNewEnquiry}
          className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35]"
        >
          <Plus size={17} />
          Add Enquiry
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Total Enquiries" value={counts.total} />
        <StatCard label="New Enquiries" value={counts.new} />
        <StatCard label="Contacted" value={counts.contacted} />
        <StatCard label="Confirmed" value={counts.confirmed} />
        <StatCard label="Completed" value={counts.completed} />
        <StatCard label="Follow-ups" value={counts.followUp} />
        <StatCard label="Clients Created" value={counts.converted} />
      </div>

      {/* Enquiry table */}
      <div className="overflow-hidden border border-[#E4E0D7] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#EAE7E0] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-serif text-xl text-[#171A18]">
              All Enquiries
            </h2>

            <p className="mt-1 text-xs text-[#88867E]">
              Manage and track your incoming enquiries
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#96938A]"
              />

              <input
                type="text"
                placeholder="Search enquiries..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border border-[#E5E1D8] bg-[#FAF9F6] py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-[#A58B69] sm:w-64"
              />
            </div>

            <div className="relative">
              <select
                value={activeFilter}
                onChange={(e) => setActiveFilter(e.target.value)}
                className="w-full appearance-none border border-[#E5E1D8] bg-[#FAF9F6] py-2.5 pl-3 pr-9 text-sm outline-none focus:border-[#A58B69] sm:w-44"
              >
                <option value="All">All statuses</option>

                {filterStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>

              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#88867E]"
              />
            </div>

            <div className="relative">
              <select
                value={eventTypeFilter}
                onChange={(event) => setEventTypeFilter(event.target.value)}
                aria-label="Filter by event type"
                className="w-full appearance-none border border-[#E5E1D8] bg-[#FAF9F6] py-2.5 pl-3 pr-9 text-sm outline-none focus:border-[#A58B69] sm:w-44"
              >
                <option value="All">All event types</option>
                {filterEventTypes.map((eventType) => (
                  <option key={eventType} value={eventType}>
                    {eventType}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#88867E]"
              />
            </div>

            <input
              type="date"
              value={eventDateFilter}
              onChange={(event) => setEventDateFilter(event.target.value)}
              aria-label="Filter by event date"
              title="Filter by event date"
              className="border border-[#E5E1D8] bg-[#FAF9F6] px-3 py-2.5 text-sm outline-none focus:border-[#A58B69]"
            />
          </div>
        </div>

        {error && (
          <div className="m-4 flex items-start justify-between gap-3 border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <span>{error}</span>

            <button
              onClick={() => setError('')}
              className="shrink-0 text-red-500 hover:text-red-700"
              aria-label="Dismiss error"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 items-center justify-center">
            <div className="text-center">
              <LoaderCircle
                size={24}
                className="mx-auto animate-spin text-[#A58B69]"
              />

              <p className="mt-3 text-sm text-[#77766F]">
                Loading enquiries...
              </p>
            </div>
          </div>
        ) : filteredEnquiries.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F0E8]">
              <Inbox size={24} className="text-[#A58B69]" />
            </div>

            <h3 className="mt-5 font-serif text-xl text-[#171A18]">
              {enquiries.length === 0
                ? 'Your enquiry inbox is empty'
                : 'No enquiries found'}
            </h3>

            <p className="mt-2 max-w-sm text-sm leading-6 text-[#77766F]">
              {enquiries.length === 0
                ? 'When couples reach out, their enquiries will appear here. You can also add one manually.'
                : 'Try changing your search or status filter.'}
            </p>

            {enquiries.length === 0 && (
              <button
                onClick={openNewEnquiry}
                className="mt-5 inline-flex items-center gap-2 border border-[#171A18] px-4 py-2.5 text-sm text-[#171A18] transition hover:bg-[#171A18] hover:text-[#F3F0E8]"
              >
                <Plus size={16} />
                Create your first enquiry
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1160px]">
              <thead>
                <tr className="bg-[#FAF9F6] text-left">
                  <TableHeading>Client</TableHeading>
                  <TableHeading>Event</TableHeading>
                  <TableHeading>Package</TableHeading>
                  <TableHeading>Event Date</TableHeading>
                  <TableHeading>Submitted</TableHeading>
                  <TableHeading>Follow-up</TableHeading>
                  <TableHeading>Venue</TableHeading>
                  <TableHeading>Status</TableHeading>

                  <th className="px-5 py-3 text-right text-[10px] font-medium uppercase tracking-[0.16em] text-[#88867E]">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EEEAE3]">
                {pagination.pageItems.map((enquiry) => (
                  <tr
                    key={enquiry.id}
                    className="transition hover:bg-[#FCFBF8]"
                  >
                    <td className="px-5 py-4">
                      <button
                        onClick={() => setSelectedEnquiry(enquiry)}
                        className="text-left font-medium text-[#171A18] transition hover:text-[#A58B69]"
                      >
                        {enquiry.name || 'Unnamed client'}
                      </button>

                      <div className="mt-1 flex flex-col gap-1 text-xs text-[#77766F]">
                        {enquiry.email && (
                          <span className="flex items-center gap-1.5">
                            <Mail size={12} />
                            {enquiry.email}
                          </span>
                        )}

                        {enquiry.phone && (
                          <span className="flex items-center gap-1.5">
                            <Phone size={12} />
                            {enquiry.phone}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <span className="text-sm text-[#171A18]">
                        {enquiry.eventType || '—'}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      {enquiry.packageName ? (
                        <span className="inline-flex items-center gap-1.5 text-sm text-[#171A18]">
                          <Package size={14} className="text-[#A58B69]" />
                          {enquiry.packageName}
                        </span>
                      ) : (
                        <span className="text-sm text-[#AAA69C]">—</span>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <span className="flex items-center gap-2 text-sm text-[#77766F]">
                        <CalendarDays size={14} />
                        {formatDate(enquiry.eventDate)}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="whitespace-nowrap text-sm text-[#77766F]">
                        {formatSubmittedAt(enquiry.createdAt)}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="text-sm text-[#77766F]">
                        {formatDate(enquiry.followUpDate)}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <span className="flex items-center gap-2 text-sm text-[#77766F]">
                        <MapPin size={14} />
                        {enquiry.venue || '—'}
                      </span>
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={enquiry.status || 'New'} />
                    </td>

                    <td className="px-5 py-4 text-right">
                      {enquiry.convertedToClientId ||
                      enquiry.status === 'Converted' ? (
                        <span className="text-xs text-[#88867E]">—</span>
                      ) : (
                        <EnquiryActionMenu
                          enquiry={enquiry}
                          open={menuId === enquiry.id}
                          onToggle={() =>
                            setMenuId((previous) =>
                              previous === enquiry.id
                                ? null
                                : enquiry.id,
                            )
                          }
                          onStatusChange={handleStatusChange}
                          onDelete={handleDelete}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredEnquiries.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="enquiries"
          />
        )}
      </div>

      {/* Add/Edit Enquiry Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5 sm:px-8">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Client Management
                </p>

                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {editingId ? 'Edit Enquiry' : 'New Enquiry'}
                </h2>
              </div>

              <button
                onClick={closeForm}
                className="p-2 text-[#77766F] transition hover:bg-white hover:text-[#171A18]"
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
                <FormField label="Client Name *">
                  <input
                    required
                    name="name"
                    value={form.name}
                    onChange={handleFieldChange}
                    placeholder="Full name"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Phone Number">
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleFieldChange}
                    placeholder="+91"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Email Address">
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleFieldChange}
                    placeholder="name@email.com"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Event Type">
                  <select
                    name="eventType"
                    value={form.eventType}
                    onChange={handleFieldChange}
                    className="form-input"
                  >
                    {eventTypes.map((eventType) => (
                      <option key={eventType} value={eventType}>
                        {eventType}
                      </option>
                    ))}
                    <option>Haldi</option>
                    <option>Mehendi</option>
                  </select>
                </FormField>

                <FormField label="Event Date">
                  <input
                    type="date"
                    name="eventDate"
                    value={form.eventDate}
                    onChange={handleFieldChange}
                    className="form-input"
                  />
                </FormField>

                <FormField label="Follow-up Date">
                  <input
                    type="date"
                    name="followUpDate"
                    value={form.followUpDate}
                    onChange={handleFieldChange}
                    className="form-input"
                  />
                </FormField>

                <FormField label="Venue / Location">
                  <input
                    name="venue"
                    value={form.venue}
                    onChange={handleFieldChange}
                    placeholder="Venue or city"
                    className="form-input"
                  />
                </FormField>

                {/* Package selection */}
                <div className="sm:col-span-2">
                  <FormField label="Photography Package">
                    <select
                      name="packageId"
                      value={form.packageId}
                      onChange={handlePackageChange}
                      className="form-input"
                    >
                      <option value="">No package selected</option>

                      {form.packageId &&
                        !activePackages.some(
                          (item) => item.id === form.packageId,
                        ) && (
                          <option value={form.packageId}>
                            {form.packageName || 'Previously selected package'}{' '}
                            (Inactive or unavailable)
                          </option>
                        )}

                      {activePackages.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} — {formatCurrency(item.price)}
                        </option>
                      ))}
                    </select>

                    {packagesLoading ? (
                      <p className="mt-2 flex items-center gap-2 text-xs text-[#88867E]">
                        <LoaderCircle size={13} className="animate-spin" />
                        Loading packages...
                      </p>
                    ) : activePackages.length === 0 ? (
                      <p className="mt-2 text-xs text-[#88867E]">
                        No active packages are available. You can still save
                        this enquiry without a package.
                      </p>
                    ) : (
                      <p className="mt-2 text-xs text-[#88867E]">
                        Choose the photography package the client is
                        interested in.
                      </p>
                    )}
                  </FormField>
                </div>

                {form.packageId && (
                  <div className="sm:col-span-2">
                    <div className="flex items-start gap-3 border border-[#DED9CF] bg-white p-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[#F3F0E8] text-[#A58B69]">
                        <Package size={18} />
                      </div>

                      <div className="min-w-0">
                        <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#A58B69]">
                          Selected package
                        </p>

                        <p className="mt-1 font-medium text-[#171A18]">
                          {form.packageName}
                        </p>

                        <p className="mt-1 text-xs text-[#77766F]">
                          The package selection will be saved with this
                          enquiry. The estimated budget remains separate.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <FormField label="Estimated Budget (₹)">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    name="budget"
                    value={form.budget}
                    onChange={handleFieldChange}
                    placeholder="Estimated budget"
                    className="form-input"
                  />
                </FormField>

                <FormField label="Enquiry Status">
                  <select
                    name="status"
                    value={form.status}
                    onChange={handleFieldChange}
                    className="form-input"
                  >
                    {editableStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </FormField>

                <div className="sm:col-span-2">
                  <FormField label="Photography Requirements">
                    <textarea
                      name="photographyRequirements"
                      value={form.photographyRequirements}
                      onChange={handleFieldChange}
                      rows={3}
                      className="form-input resize-y"
                    />
                  </FormField>
                </div>

                <div className="sm:col-span-2">
                  <FormField label="Additional Message">
                    <textarea
                      name="additionalMessage"
                      value={form.additionalMessage}
                      onChange={handleFieldChange}
                      rows={3}
                      className="form-input resize-y"
                    />
                  </FormField>
                </div>

                <div className="sm:col-span-2">
                  <FormField label="Internal Notes">
                    <textarea
                      name="notes"
                      value={form.notes}
                      onChange={handleFieldChange}
                      rows={4}
                      placeholder="Conversation details, requirements, follow-up information..."
                      className="form-input resize-y"
                    />
                  </FormField>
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
                  disabled={saving}
                  className="border border-[#D4CEC3] px-5 py-3 text-sm text-[#171A18] transition hover:bg-white disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-6 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && (
                    <LoaderCircle size={16} className="animate-spin" />
                  )}

                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Update Enquiry'
                      : 'Save Enquiry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enquiry Details */}
      {activeEnquiry && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Enquiry Profile
                </p>

                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {activeEnquiry.name}
                </h2>
              </div>

              <button
                onClick={() => {
                  setSelectedEnquiry(null)
                  setUrlEnquiryClosed(true)
                }}
                className="p-2 text-[#77766F] hover:bg-white"
                aria-label="Close details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 px-6 py-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <StatusBadge status={activeEnquiry.status || 'New'} />

                <div className="flex flex-wrap gap-2">
                  {(activeEnquiry.convertedToClientId ||
                    activeEnquiry.status === 'Converted') && (
                    <>
                      {activeEnquiry.convertedToClientId && (
                        <Link
                          to={`/admin/clients?id=${activeEnquiry.convertedToClientId}`}
                          className="bg-[#171A18] px-4 py-2 text-sm text-[#F3F0E8] hover:bg-[#343B35]"
                        >
                          View client
                        </Link>
                      )}

                      <Link
                        to={`/admin/bookings?clientId=${activeEnquiry.convertedToClientId || ''}`}
                        className="bg-[#A58B69] px-4 py-2 text-sm text-white hover:bg-[#8F7556]"
                      >
                        Create booking
                      </Link>
                    </>
                  )}

                  {!activeEnquiry.convertedToClientId &&
                    activeEnquiry.status !== 'Converted' && (
                      <>
                        <button
                          onClick={() => handleEdit(activeEnquiry)}
                          className="bg-[#171A18] px-4 py-2 text-sm text-[#F3F0E8] hover:bg-[#343B35]"
                        >
                          Edit Enquiry
                        </button>

                        <button
                          onClick={() =>
                            handleRequestConversion(activeEnquiry)
                          }
                          disabled={
                            checkingConversion ||
                            convertingId === activeEnquiry.id
                          }
                          className="inline-flex items-center gap-2 bg-[#A58B69] px-4 py-2 text-sm text-white transition hover:bg-[#8F7556] disabled:opacity-60"
                        >
                          {checkingConversion && (
                            <LoaderCircle
                              size={14}
                              className="animate-spin"
                            />
                          )}

                          {checkingConversion
                            ? 'Checking...'
                            : 'Convert to Client'}
                        </button>
                      </>
                    )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <DetailItem label="Phone" value={activeEnquiry.phone} />
                <DetailItem label="Email" value={activeEnquiry.email} />

                <DetailItem
                  label="Event Type"
                  value={activeEnquiry.eventType}
                />

                <DetailItem
                  label="Event Date"
                  value={formatDate(activeEnquiry.eventDate)}
                />

                <DetailItem
                  label="Submitted"
                  value={formatSubmittedAt(activeEnquiry.createdAt)}
                />

                <DetailItem
                  label="Follow-up Date"
                  value={formatDate(activeEnquiry.followUpDate)}
                />

                <DetailItem label="Venue" value={activeEnquiry.venue} />

                <DetailItem
                  label="Photography Package"
                  value={activeEnquiry.packageName}
                />

                <DetailItem
                  label="Estimated Budget"
                  value={
                    activeEnquiry.budget !== null &&
                    activeEnquiry.budget !== undefined &&
                    activeEnquiry.budget !== ''
                      ? formatCurrency(activeEnquiry.budget)
                      : 'Not specified'
                  }
                />
              </div>

              {activeEnquiry.packageName && (
                <div className="flex items-start gap-3 border border-[#DED9CF] bg-white p-4">
                  <Package
                    size={18}
                    className="mt-0.5 shrink-0 text-[#A58B69]"
                  />

                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#A58B69]">
                      Interested package
                    </p>

                    <p className="mt-1 text-sm font-medium text-[#171A18]">
                      {activeEnquiry.packageName}
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-medium text-[#55544E]">
                    Photography Requirements
                  </p>
                  <div className="whitespace-pre-wrap bg-white p-4 text-sm leading-6 text-[#77766F]">
                    {activeEnquiry.photographyRequirements || 'Not provided.'}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-[#55544E]">
                    Additional Message
                  </p>
                  <div className="whitespace-pre-wrap bg-white p-4 text-sm leading-6 text-[#77766F]">
                    {activeAdditionalMessage || 'No additional message.'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                {activeEnquiry.phone && (
                  <a
                    href={`tel:${activeEnquiry.phone}`}
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] transition hover:bg-white"
                  >
                    <Phone size={15} />
                    Call
                  </a>
                )}

                {activeEnquiry.email && (
                  <a
                    href={`mailto:${activeEnquiry.email}`}
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] transition hover:bg-white"
                  >
                    <Mail size={15} />
                    Email
                  </a>
                )}

                {activeEnquiry.phone && (
                  <a
                    href={`https://wa.me/${activeEnquiry.phone.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] transition hover:bg-white"
                  >
                    WhatsApp
                  </a>
                )}
              </div>

              <div className="border-t border-[#DED9CF] pt-5">
                <p className="mb-2 text-xs font-medium text-[#55544E]">
                  Internal Notes
                </p>

                <div className="whitespace-pre-wrap bg-white p-4 text-sm leading-6 text-[#77766F]">
                  {isLegacyWebsiteEnquiry
                    ? 'No notes added.'
                    : activeEnquiry.notes || 'No notes added.'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Existing Client / New Client Confirmation */}
      {conversionTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#171A18]/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md border border-[#DED9CF] bg-[#F3F0E8] p-6 shadow-2xl sm:p-8">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Client Management
                </p>

                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {matchedClient
                    ? 'Existing Client Found'
                    : 'Create New Client'}
                </h2>
              </div>

              <button
                onClick={closeConversionConfirmation}
                disabled={convertingId === conversionTarget.id}
                className="p-2 text-[#77766F] transition hover:bg-white hover:text-[#171A18] disabled:opacity-50"
                aria-label="Close confirmation"
              >
                <X size={20} />
              </button>
            </div>

            {matchedClient ? (
              <>
                <p className="text-sm leading-6 text-[#55544E]">
                  A client with these contact details already exists.
                </p>

                <div className="mt-4 border border-[#DED9CF] bg-white p-4">
                  <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-[#A58B69]">
                    Existing client record
                  </p>

                  <h3 className="mt-2 font-serif text-xl text-[#171A18]">
                    {matchedClient.name || 'Unnamed client'}
                  </h3>

                  {matchedClient.phone && (
                    <p className="mt-2 flex items-center gap-2 text-sm text-[#77766F]">
                      <Phone size={14} />
                      {matchedClient.phone}
                    </p>
                  )}

                  {matchedClient.email && (
                    <p className="mt-2 flex items-center gap-2 text-sm text-[#77766F]">
                      <Mail size={14} />
                      {matchedClient.email}
                    </p>
                  )}
                </div>

                <p className="mt-4 text-sm leading-6 text-[#55544E]">
                  Would you like to link this enquiry to{' '}
                  <span className="font-medium text-[#171A18]">
                    {matchedClient.name || 'this existing client'}
                  </span>
                  ? No new client record will be created.
                </p>
              </>
            ) : (
              <p className="text-sm leading-6 text-[#55544E]">
                No existing client with matching contact details was found.
                Would you like to create a new client for{' '}
                <span className="font-medium text-[#171A18]">
                  {conversionTarget.name || 'this enquiry'}
                </span>
                ?
              </p>
            )}

            {conversionError && (
              <div className="mt-4 border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {conversionError}
              </div>
            )}

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                onClick={closeConversionConfirmation}
                disabled={convertingId === conversionTarget.id}
                className="border border-[#D4CEC3] px-5 py-3 text-sm text-[#171A18] transition hover:bg-white disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={handleConvertToClient}
                disabled={convertingId === conversionTarget.id}
                className="inline-flex items-center justify-center gap-2 bg-[#A58B69] px-5 py-3 text-sm text-white transition hover:bg-[#8F7556] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {convertingId === conversionTarget.id && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}

                {convertingId === conversionTarget.id
                  ? 'Processing...'
                  : matchedClient
                    ? 'Yes, Link Client'
                    : 'Create Client'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this enquiry?"
        message={
          deleteTarget?.name
            ? `Are you sure you want to delete the enquiry from ${deleteTarget.name}? This action cannot be undone.`
            : 'Are you sure you want to delete this enquiry? This action cannot be undone.'
        }
        confirmLabel="Delete enquiry"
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

      <p className="mt-3 font-serif text-3xl text-[#171A18]">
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

function TableHeading({ children }) {
  return (
    <th className="px-5 py-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[#88867E]">
      {children}
    </th>
  )
}
