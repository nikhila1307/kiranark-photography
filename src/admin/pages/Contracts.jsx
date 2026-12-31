
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Plus,
  Search,
  X,
  FileText,
  Phone,
  Mail,
  LoaderCircle,
  MoreHorizontal,
  Trash2,
  Pencil,
  Eye,
  Send,
  MessageCircle,
} from 'lucide-react'

import {
  createContract,
  subscribeToContracts,
  updateContract,
  deleteContract,
  markContractSent,
} from '../services/contractService'
import { getStudioProfile } from '../services/studioSettingsService'
import {
  createContractPdfFile,
  downloadContractPdf,
} from '../utils/contractPdf'

import { subscribeToBookings } from '../services/bookingService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'

const contractStatuses = ['Draft', 'Sent', 'Signed', 'Cancelled']

const statusStyles = {
  Draft: 'bg-gray-100 text-gray-700 ring-gray-200',
  Sent: 'bg-amber-50 text-amber-700 ring-amber-100',
  Signed: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  Cancelled: 'bg-red-50 text-red-700 ring-red-100',
}

const emptyForm = {
  bookingId: '',
  clientId: '',
  clientName: '',
  phone: '',
  email: '',
  eventType: '',
  eventDate: '',
  venue: '',
  packageName: '',
  totalAmount: '',
  advancePaid: '',
  contractTitle: 'Photography Service Agreement',
  contractNumber: '',
  contractDate: new Date().toISOString().slice(0, 10),
  signingDate: '',
  contractStatus: 'Draft',
  terms: '',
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

function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '')
}

function whatsappNumber(phone) {
  let digits = digitsOnly(phone)

  if (digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '')
  }

  if (digits.length === 10) {
    return `91${digits}`
  }

  return digits
}

function isWhatsAppNumber(phone) {
  return whatsappNumber(phone).length >= 11
}

function contractShareMessage(contract, studio = {}) {
  const businessName = studio.studioName || 'KIRANARK Photography'
  const lines = [
    `Hello ${contract.clientName || 'there'},`,
    '',
    `Please find attached your service agreement PDF from ${businessName}.`,
    '',
    `Contract: ${contract.contractNumber || '—'}`,
    `Title: ${contract.contractTitle || 'Photography Service Agreement'}`,
    `Date: ${formatDate(contract.contractDate)}`,
    `Amount: ${formatCurrency(contract.totalAmount)}`,
    `Advance: ${formatCurrency(contract.advancePaid)}`,
  ]

  if (contract.eventType) {
    lines.push(`Event: ${contract.eventType}`)
  }

  if (contract.eventDate) {
    lines.push(`Event date: ${formatDate(contract.eventDate)}`)
  }

  lines.push('', 'Thank you.')

  return lines.join('\n')
}

function contractEmailHref(contract, studio = {}) {
  const email = String(contract.email || '').trim()
  if (!email) return ''

  const subject = `Contract ${contract.contractNumber || ''} from ${studio.studioName || 'KIRANARK Photography'}`.trim()
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(contractShareMessage(contract, studio))}`
}

function contractWhatsAppHref(contract, studio = {}) {
  const phone = whatsappNumber(contract.phone)
  if (!phone) return ''

  return `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(contractShareMessage(contract, studio))}`
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
        statusStyles[status] || statusStyles.Draft
      }`}
    >
      {status}
    </span>
  )
}

export default function Contracts() {
  const [contracts, setContracts] = useState([])
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const [selectedContract, setSelectedContract] = useState(null)

  // Action menu state
  const [menuId, setMenuId] = useState(null)
  const [menuPosition, setMenuPosition] = useState(null)

  // Custom delete confirmation
  const [deleteId, setDeleteId] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const [sendTarget, setSendTarget] = useState(null)
  const [sendStudio, setSendStudio] = useState(null)
  const [sendReady, setSendReady] = useState(false)
  const [sendError, setSendError] = useState('')
  const [sendNotice, setSendNotice] = useState('')
  const [sendingChannel, setSendingChannel] = useState('')

  useEffect(() => {
    const unsubscribeContracts = subscribeToContracts(
      (data) => {
        setContracts(data)
        setLoading(false)
      },
      (err) => {
        console.error(err)
        setError(err.message || 'Unable to load contracts.')
        setLoading(false)
      },
    )

    const unsubscribeBookings = subscribeToBookings(
      (data) => setBookings(data),
      (err) => console.error('Bookings loading error:', err),
    )

    return () => {
      unsubscribeContracts()
      unsubscribeBookings()
    }
  }, [])

  // Close the floating action menu when the user scrolls or resizes.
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

  const filteredContracts = useMemo(() => {
    const value = search.toLowerCase().trim()

    return contracts.filter((contract) => {
      const matchesSearch =
        !value ||
        [
          contract.clientName,
          contract.contractNumber,
          contract.contractTitle,
          contract.eventType,
          contract.venue,
          contract.packageName,
        ]
          .filter(Boolean)
          .some((item) => String(item).toLowerCase().includes(value))

      const matchesFilter =
        filter === 'All' || contract.contractStatus === filter

      return matchesSearch && matchesFilter
    })
  }, [contracts, search, filter])

  const pagination = usePagination(filteredContracts, `${search}|${filter}`)

  const stats = useMemo(
    () => ({
      total: contracts.length,
      drafts: contracts.filter(
        (item) => item.contractStatus === 'Draft',
      ).length,
      sent: contracts.filter(
        (item) => item.contractStatus === 'Sent',
      ).length,
      signed: contracts.filter(
        (item) => item.contractStatus === 'Signed',
      ).length,
    }),
    [contracts],
  )

  const menuContract = contracts.find((item) => item.id === menuId)

  function handleFieldChange(e) {
    const { name, value } = e.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  function handleBookingSelect(e) {
    const bookingId = e.target.value
    const booking = bookings.find((item) => item.id === bookingId)

    if (!booking) {
      setForm((previous) => ({
        ...previous,
        bookingId: '',
        clientId: '',
        clientName: '',
        phone: '',
        email: '',
        eventType: '',
        eventDate: '',
        venue: '',
        packageName: '',
        totalAmount: '',
        advancePaid: '',
      }))
      return
    }

    setForm((previous) => ({
      ...previous,
      bookingId: booking.id,
      clientId: booking.clientId || '',
      clientName: booking.clientName || '',
      phone: booking.phone || '',
      email: booking.email || '',
      eventType: booking.eventType || '',
      eventDate: booking.eventDate || '',
      venue: booking.venue || '',
      packageName: booking.packageName || '',
      totalAmount: booking.totalAmount ?? '',
      advancePaid: booking.advancePaid ?? '',
    }))
  }

  function openNewContract() {
    setEditingId(null)

    setForm({
      ...emptyForm,
      contractDate: new Date().toISOString().slice(0, 10),
      contractNumber: `KAR-${Date.now().toString().slice(-8)}`,
    })

    setSaveError('')
    setModalOpen(true)
  }

  function openEditContract(contract) {
    setEditingId(contract.id)

    setForm({
      ...emptyForm,
      ...contract,
      totalAmount: contract.totalAmount ?? '',
      advancePaid: contract.advancePaid ?? '',
    })

    setSelectedContract(null)
    setSaveError('')
    setModalOpen(true)
  }

  function closeForm() {
    setModalOpen(false)
    setEditingId(null)
    setForm(emptyForm)
    setSaveError('')
  }

  function closeActionMenu() {
    setMenuId(null)
    setMenuPosition(null)
  }

  function toggleActionMenu(event, contractId) {
    event.stopPropagation()

    if (menuId === contractId) {
      closeActionMenu()
      return
    }

    const rect = event.currentTarget.getBoundingClientRect()

    const menuWidth = 192
    const estimatedMenuHeight = 430
    const margin = 12

    let left = rect.right - menuWidth
    let top = rect.bottom + 6

    // Keep the menu inside the visible screen horizontally.
    left = Math.max(
      margin,
      Math.min(left, window.innerWidth - menuWidth - margin),
    )

    // If there is not enough room below, show it above the trigger.
    if (top + estimatedMenuHeight > window.innerHeight - margin) {
      top = rect.top - estimatedMenuHeight - 6
    }

    top = Math.max(
      margin,
      Math.min(top, window.innerHeight - estimatedMenuHeight - margin),
    )

    setMenuPosition({ top, left })
    setMenuId(contractId)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSaveError('')

    if (!form.clientName.trim()) {
      setSaveError('Please enter the client name.')
      return
    }

    if (!form.contractTitle.trim()) {
      setSaveError('Please enter a contract title.')
      return
    }

    setSaving(true)

    try {
      const contractData = {
        ...form,
        clientName: form.clientName.trim(),
        totalAmount: Number(form.totalAmount || 0),
        advancePaid: Number(form.advancePaid || 0),
      }

      if (editingId) {
        await updateContract(editingId, contractData)
      } else {
        await createContract(contractData)
      }

      closeForm()
    } catch (err) {
      console.error('Contract save error:', err)
      setSaveError(err.message || 'Unable to save contract.')
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(id, status) {
    const signingDate =
      status === 'Signed'
        ? new Date().toISOString().slice(0, 10)
        : undefined

    try {
      await updateContract(id, {
        contractStatus: status,
        ...(signingDate ? { signingDate } : {}),
      })

      closeActionMenu()

      if (selectedContract?.id === id) {
        setSelectedContract((previous) => ({
          ...previous,
          contractStatus: status,
          ...(signingDate ? { signingDate } : {}),
        }))
      }
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to update contract status.')
      closeActionMenu()
    }
  }

  async function handleDelete() {
    if (!deleteId) return

    setDeleting(true)

    try {
      await deleteContract(deleteId)

      if (selectedContract?.id === deleteId) {
        setSelectedContract(null)
      }

      setDeleteId(null)
      closeActionMenu()
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to delete contract.')
    } finally {
      setDeleting(false)
    }
  }

  function openDeleteConfirmation(id) {
    closeActionMenu()
    setDeleteId(id)
  }

  function openSend(contract) {
    closeActionMenu()
    setSendError('')
    setSendNotice('')
    setSendTarget(contract)
    setSendReady(false)

    getStudioProfile()
      .then((profile) => {
        setSendStudio(profile)
        setSendReady(true)
      })
      .catch(() => {
        setSendStudio({})
        setSendReady(true)
      })
  }

  async function markSharedContract(contract) {
    const nextStatus = await markContractSent(contract.id)

    setSendTarget((current) =>
      current ? { ...current, contractStatus: nextStatus || current.contractStatus } : current,
    )
    setSelectedContract((current) =>
      current?.id === contract.id
        ? { ...current, contractStatus: nextStatus || current.contractStatus }
        : current,
    )
  }

  async function shareContract(channel) {
    if (!sendTarget || sendingChannel) return

    if ((sendTarget.contractStatus || 'Draft') === 'Cancelled') {
      setSendError('A cancelled contract cannot be sent.')
      return
    }

    const studio = sendStudio || {}
    const href =
      channel === 'email'
        ? contractEmailHref(sendTarget, studio)
        : contractWhatsAppHref(sendTarget, studio)

    if (!href) {
      setSendError(
        channel === 'email'
          ? 'This contract has no client email. Add an email address, then send again.'
          : 'This contract has no client phone number. Add a phone number, then send again.',
      )
      return
    }

    if (channel === 'whatsapp' && !isWhatsAppNumber(sendTarget.phone)) {
      setSendError(
        'Add a full client phone number with country code, for example 9876543210, so WhatsApp can open that chat automatically.',
      )
      return
    }

    setSendingChannel(channel)
    setSendError('')
    setSendNotice('')

    try {
      const pdfFile = createContractPdfFile(sendTarget, studio)
      const shareData = {
        files: [pdfFile],
        title: `Contract ${sendTarget.contractNumber || ''}`.trim(),
        text: contractShareMessage(sendTarget, studio),
      }

      if (navigator.canShare?.(shareData)) {
        try {
          await navigator.share(shareData)
          await markSharedContract(sendTarget)
          setSendNotice(
            channel === 'whatsapp'
              ? 'Contract PDF is attached. Choose WhatsApp, then send it to this client.'
              : 'Contract PDF is attached. Choose email, then send it to this client.',
          )
          return
        } catch (err) {
          if (err?.name === 'AbortError') return
        }
      }

      downloadContractPdf(pdfFile)

      const link = document.createElement('a')
      link.href = href
      if (channel === 'whatsapp') {
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
      }
      document.body.appendChild(link)
      link.click()
      link.remove()

      await markSharedContract(sendTarget)
      setSendNotice(
        channel === 'email'
          ? 'Contract PDF downloaded. Attach that file in the email before sending.'
          : `WhatsApp opened for ${sendTarget.clientName || 'the client'} (${sendTarget.phone}). Attach the downloaded PDF in that chat.`,
      )
    } catch (err) {
      setSendError(err.message || 'Unable to prepare the contract PDF.')
    } finally {
      setSendingChannel('')
    }
  }

  return (
    <>
      <div className="space-y-8">
        {/* Heading */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.25em] text-[#A58B69]">
              Studio Operations
            </p>

            <h1 className="font-serif text-3xl tracking-tight text-[#171A18] sm:text-4xl">
              Contracts
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#77766F]">
              Manage client agreements, photography service contracts and
              signing status.
            </p>
          </div>

          <button
            onClick={openNewContract}
            className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35]"
          >
            <Plus size={17} />
            Create Contract
          </button>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatCard label="Total Contracts" value={stats.total} />
          <StatCard label="Drafts" value={stats.drafts} />
          <StatCard label="Sent" value={stats.sent} />
          <StatCard label="Signed" value={stats.signed} />
        </div>

        {/* Contract List */}
        <div className="overflow-hidden border border-[#E4E0D7] bg-white">
          <div className="flex flex-col gap-4 border-b border-[#EAE7E0] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-serif text-xl text-[#171A18]">
                All Contracts
              </h2>

              <p className="mt-1 text-xs text-[#88867E]">
                Client agreements and service documentation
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
                  placeholder="Search contracts..."
                  className="w-full border border-[#E5E1D8] bg-[#FAF9F6] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#A58B69] sm:w-64"
                />
              </div>

              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="border border-[#E5E1D8] bg-[#FAF9F6] px-3 py-2.5 text-sm outline-none focus:border-[#A58B69]"
              >
                <option value="All">All contracts</option>

                {contractStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <div className="m-4 border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
              <button
                onClick={() => setError('')}
                className="ml-3 font-medium underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex min-h-64 items-center justify-center">
              <LoaderCircle
                size={24}
                className="animate-spin text-[#A58B69]"
              />
            </div>
          ) : filteredContracts.length === 0 ? (
            <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F0E8]">
                <FileText size={24} className="text-[#A58B69]" />
              </div>

              <h3 className="mt-5 font-serif text-xl text-[#171A18]">
                {contracts.length === 0
                  ? 'No contracts yet'
                  : 'No contracts found'}
              </h3>

              <p className="mt-2 max-w-sm text-sm leading-6 text-[#77766F]">
                {contracts.length === 0
                  ? 'Create your first client agreement to start managing contracts.'
                  : 'Try adjusting your search or status filter.'}
              </p>

              {contracts.length === 0 && (
                <button
                  onClick={openNewContract}
                  className="mt-5 border border-[#171A18] px-4 py-2.5 text-sm text-[#171A18] transition hover:bg-[#171A18] hover:text-[#F3F0E8]"
                >
                  <Plus size={15} className="mr-2 inline" />
                  Create Contract
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px]">
                <thead>
                  <tr className="bg-[#FAF9F6] text-left">
                    <TableHeading>Contract</TableHeading>
                    <TableHeading>Client</TableHeading>
                    <TableHeading>Event</TableHeading>
                    <TableHeading>Contract Date</TableHeading>
                    <TableHeading>Amount</TableHeading>
                    <TableHeading>Status</TableHeading>
                    <TableHeading align="right">Actions</TableHeading>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#EEEAE3]">
                  {pagination.pageItems.map((contract) => (
                    <tr
                      key={contract.id}
                      className="transition hover:bg-[#FCFBF8]"
                    >
                      <td className="px-5 py-4">
                        <button
                          onClick={() => setSelectedContract(contract)}
                          className="text-left font-medium text-[#171A18] transition hover:text-[#A58B69]"
                        >
                          {contract.contractTitle || 'Untitled contract'}
                        </button>

                        <p className="mt-1 text-xs text-[#88867E]">
                          {contract.contractNumber || 'No reference number'}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm text-[#171A18]">
                        {contract.clientName || 'Unnamed client'}
                        <p className="mt-1 text-xs text-[#88867E]">
                          {contract.phone || ''}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm text-[#77766F]">
                        {contract.eventType || '—'}
                      </td>

                      <td className="px-5 py-4 text-sm text-[#77766F]">
                        {formatDate(contract.contractDate)}
                      </td>

                      <td className="px-5 py-4 text-sm text-[#171A18]">
                        {formatCurrency(contract.totalAmount)}
                      </td>

                      <td className="px-5 py-4">
                        <StatusBadge
                          status={contract.contractStatus || 'Draft'}
                        />
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={(event) =>
                            toggleActionMenu(event, contract.id)
                          }
                          className={`inline-flex p-2 transition hover:bg-[#F3F0E8] hover:text-[#171A18] ${
                            menuId === contract.id
                              ? 'bg-[#F3F0E8] text-[#171A18]'
                              : 'text-[#77766F]'
                          }`}
                          aria-label="Contract actions"
                          aria-expanded={menuId === contract.id}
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

          {!loading && filteredContracts.length > 0 && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              start={pagination.start}
              end={pagination.end}
              onPageChange={pagination.setPage}
              label="contracts"
            />
          )}
        </div>
      </div>

      {/* Floating action menu - rendered outside the table */}
      {menuId &&
        menuPosition &&
        menuContract &&
        createPortal(
          <>
            <button
              type="button"
              aria-label="Close actions menu"
              onClick={closeActionMenu}
              className="fixed inset-0 z-[200] cursor-default"
            />

            <div
              className="fixed z-[201] w-48 border border-[#E5E1D8] bg-white py-1 text-left shadow-2xl"
              style={{
                top: menuPosition.top,
                left: menuPosition.left,
              }}
            >
              <button
                onClick={() => {
                  setSelectedContract(menuContract)
                  closeActionMenu()
                }}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-[#171A18] transition hover:bg-[#F3F0E8]"
              >
                <Eye size={14} />
                View contract
              </button>

              <button
                onClick={() => openSend(menuContract)}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-[#171A18] transition hover:bg-[#F3F0E8]"
              >
                <Send size={14} />
                Send contract
              </button>

              <button
                onClick={() => {
                  closeActionMenu()
                  openEditContract(menuContract)
                }}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-[#171A18] transition hover:bg-[#F3F0E8]"
              >
                <Pencil size={14} />
                Edit contract
              </button>

              <div className="my-1 border-t border-[#EAE7E0]" />

              <p className="px-3 py-2 text-[10px] uppercase tracking-wider text-[#88867E]">
                Change status
              </p>

              {contractStatuses.map((status) => (
                <button
                  key={status}
                  onClick={() => handleStatusChange(menuContract.id, status)}
                  className={`block w-full px-3 py-2 text-left text-sm transition hover:bg-[#F3F0E8] ${
                    menuContract.contractStatus === status
                      ? 'font-semibold text-[#A58B69]'
                      : 'text-[#171A18]'
                  }`}
                >
                  {status}
                  {menuContract.contractStatus === status && (
                    <span className="float-right">✓</span>
                  )}
                </button>
              ))}

              <div className="my-1 border-t border-[#EAE7E0]" />

              <button
                onClick={() => openDeleteConfirmation(menuContract.id)}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-red-600 transition hover:bg-red-50"
              >
                <Trash2 size={14} />
                Delete contract
              </button>
            </div>
          </>,
          document.body,
        )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5 sm:px-8">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Studio Operations
                </p>

                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {editingId ? 'Edit Contract' : 'New Contract'}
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
              <div className="space-y-7">
                <section>
                  <SectionHeading>Booking & Client Details</SectionHeading>

                  <div className="mt-4 grid gap-5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <FormField label="Link Existing Booking">
                        <select
                          value={form.bookingId}
                          onChange={handleBookingSelect}
                          className="form-input"
                        >
                          <option value="">
                            Select booking or enter details manually
                          </option>

                          {bookings
                            .filter(
                              (booking) =>
                                booking.bookingStatus !== 'Cancelled',
                            )
                            .map((booking) => (
                              <option key={booking.id} value={booking.id}>
                                {booking.clientName} — {booking.eventType} —{' '}
                                {formatDate(booking.eventDate)}
                              </option>
                            ))}
                        </select>
                      </FormField>
                    </div>

                    <FormField label="Client Name *">
                      <input
                        required
                        name="clientName"
                        value={form.clientName}
                        onChange={handleFieldChange}
                        placeholder="Client name"
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Phone">
                      <input
                        name="phone"
                        value={form.phone}
                        onChange={handleFieldChange}
                        placeholder="Phone number"
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Email">
                      <input
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={handleFieldChange}
                        placeholder="Email address"
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Event Type">
                      <input
                        name="eventType"
                        value={form.eventType}
                        onChange={handleFieldChange}
                        placeholder="Wedding, Engagement..."
                        className="form-input"
                      />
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

                    <FormField label="Venue">
                      <input
                        name="venue"
                        value={form.venue}
                        onChange={handleFieldChange}
                        placeholder="Venue / location"
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Package">
                      <input
                        name="packageName"
                        value={form.packageName}
                        onChange={handleFieldChange}
                        placeholder="Photography package"
                        className="form-input"
                      />
                    </FormField>
                  </div>
                </section>

                <section>
                  <SectionHeading>Contract Information</SectionHeading>

                  <div className="mt-4 grid gap-5 sm:grid-cols-2">
                    <FormField label="Contract Title *">
                      <input
                        required
                        name="contractTitle"
                        value={form.contractTitle}
                        onChange={handleFieldChange}
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Contract Reference">
                      <input
                        name="contractNumber"
                        value={form.contractNumber}
                        onChange={handleFieldChange}
                        placeholder="Contract reference"
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Contract Date">
                      <input
                        type="date"
                        name="contractDate"
                        value={form.contractDate}
                        onChange={handleFieldChange}
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Signing Date">
                      <input
                        type="date"
                        name="signingDate"
                        value={form.signingDate}
                        onChange={handleFieldChange}
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Contract Amount (₹)">
                      <input
                        type="number"
                        min="0"
                        name="totalAmount"
                        value={form.totalAmount}
                        onChange={handleFieldChange}
                        placeholder="Total agreed amount"
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Advance Received (₹)">
                      <input
                        type="number"
                        min="0"
                        name="advancePaid"
                        value={form.advancePaid}
                        onChange={handleFieldChange}
                        placeholder="Advance amount"
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Contract Status">
                      <select
                        name="contractStatus"
                        value={form.contractStatus}
                        onChange={handleFieldChange}
                        className="form-input"
                      >
                        {contractStatuses.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </FormField>
                  </div>
                </section>

                <section>
                  <SectionHeading>Agreement Details</SectionHeading>

                  <div className="mt-4 space-y-5">
                    <FormField label="Contract Terms">
                      <textarea
                        name="terms"
                        value={form.terms}
                        onChange={handleFieldChange}
                        rows={6}
                        placeholder="Enter the agreed terms, deliverables, payment schedule, cancellation policy and other conditions..."
                        className="form-input resize-y"
                      />
                    </FormField>

                    <FormField label="Internal Notes">
                      <textarea
                        name="notes"
                        value={form.notes}
                        onChange={handleFieldChange}
                        rows={3}
                        placeholder="Internal notes (not part of the agreement)"
                        className="form-input resize-y"
                      />
                    </FormField>
                  </div>
                </section>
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
                      ? 'Update Contract'
                      : 'Save Contract'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Contract Profile */}
      {selectedContract && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Contract Profile
                </p>

                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {selectedContract.contractTitle}
                </h2>

                <p className="mt-1 text-xs text-[#88867E]">
                  {selectedContract.contractNumber || 'No reference number'}
                </p>
              </div>

              <button
                onClick={() => setSelectedContract(null)}
                className="p-2 text-[#77766F] hover:bg-white"
                aria-label="Close profile"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-6 px-6 py-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <StatusBadge
                  status={selectedContract.contractStatus || 'Draft'}
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => openSend(selectedContract)}
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2 text-sm text-[#171A18] hover:bg-white"
                  >
                    <Send size={14} />
                    Send Contract
                  </button>

                  <button
                    onClick={() => openEditContract(selectedContract)}
                    className="inline-flex items-center gap-2 bg-[#171A18] px-4 py-2 text-sm text-[#F3F0E8] hover:bg-[#343B35]"
                  >
                    <Pencil size={14} />
                    Edit Contract
                  </button>
                </div>
              </div>

              <section>
                <SectionHeading>Client Information</SectionHeading>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <DetailItem
                    label="Client Name"
                    value={selectedContract.clientName}
                  />

                  <DetailItem
                    label="Phone"
                    value={selectedContract.phone}
                  />

                  <DetailItem
                    label="Email"
                    value={selectedContract.email}
                  />

                  <DetailItem
                    label="Event"
                    value={selectedContract.eventType}
                  />

                  <DetailItem
                    label="Event Date"
                    value={formatDate(selectedContract.eventDate)}
                  />

                  <DetailItem
                    label="Venue"
                    value={selectedContract.venue}
                  />

                  <DetailItem
                    label="Package"
                    value={selectedContract.packageName}
                  />

                  <DetailItem
                    label="Booking Reference"
                    value={selectedContract.bookingId}
                  />
                </div>
              </section>

              <section>
                <SectionHeading>Contract Information</SectionHeading>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <DetailItem
                    label="Contract Date"
                    value={formatDate(selectedContract.contractDate)}
                  />

                  <DetailItem
                    label="Signing Date"
                    value={formatDate(selectedContract.signingDate)}
                  />

                  <DetailItem
                    label="Contract Amount"
                    value={formatCurrency(selectedContract.totalAmount)}
                  />

                  <DetailItem
                    label="Advance Received"
                    value={formatCurrency(selectedContract.advancePaid)}
                  />
                </div>
              </section>

              <section>
                <SectionHeading>Agreement Terms</SectionHeading>

                <div className="mt-4 whitespace-pre-wrap border border-[#DED9CF] bg-white p-4 text-sm leading-7 text-[#55544E]">
                  {selectedContract.terms || 'No terms added yet.'}
                </div>
              </section>

              <section>
                <SectionHeading>Internal Notes</SectionHeading>

                <div className="mt-4 whitespace-pre-wrap border border-[#DED9CF] bg-white p-4 text-sm leading-7 text-[#77766F]">
                  {selectedContract.notes || 'No internal notes.'}
                </div>
              </section>

              <div className="flex flex-wrap gap-3 border-t border-[#DED9CF] pt-5">
                {selectedContract.phone && (
                  <a
                    href={`tel:${selectedContract.phone}`}
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] hover:bg-white"
                  >
                    <Phone size={15} />
                    Call Client
                  </a>
                )}

                {selectedContract.email && (
                  <a
                    href={`mailto:${selectedContract.email}`}
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] hover:bg-white"
                  >
                    <Mail size={15} />
                    Email Client
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {sendTarget && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md border border-[#E4E0D7] bg-[#F3F0E8] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl text-[#171A18]">
                  Send contract
                </h2>
                <p className="mt-1 text-sm text-[#77766F]">
                  {sendTarget.contractNumber || 'Contract'} · {sendTarget.clientName || 'Client'}
                </p>
              </div>
              <button
                onClick={() => !sendingChannel && setSendTarget(null)}
                disabled={Boolean(sendingChannel)}
                className="p-2 text-[#77766F] hover:bg-white disabled:opacity-50"
                aria-label="Close send dialog"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-4 text-sm leading-6 text-[#77766F]">
              A PDF of this agreement is created automatically. When your
              device can share files, the contract PDF is attached. Otherwise
              the PDF downloads and the client chat or email opens.
            </p>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => shareContract('email')}
                disabled={Boolean(sendingChannel) || !sendReady}
                className="flex w-full items-center justify-between border border-[#E4E0D7] bg-white px-4 py-3 text-left transition hover:bg-[#FAF9F6] disabled:opacity-60"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center bg-[#F3F0E8] text-[#171A18]">
                    <Mail size={18} />
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-[#171A18]">
                      Send by email
                    </span>
                    <span className="mt-0.5 block text-xs text-[#77766F]">
                      {sendTarget.email || 'No email on this contract'}
                    </span>
                  </span>
                </span>
                {sendingChannel === 'email' && (
                  <LoaderCircle size={16} className="animate-spin text-[#77766F]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => shareContract('whatsapp')}
                disabled={Boolean(sendingChannel) || !sendReady}
                className="flex w-full items-center justify-between border border-[#E4E0D7] bg-white px-4 py-3 text-left transition hover:bg-[#FAF9F6] disabled:opacity-60"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center bg-emerald-50 text-emerald-700">
                    <MessageCircle size={18} />
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-[#171A18]">
                      Send by WhatsApp
                    </span>
                    <span className="mt-0.5 block text-xs text-[#77766F]">
                      {sendTarget.phone || 'No phone number on this contract'}
                    </span>
                  </span>
                </span>
                {sendingChannel === 'whatsapp' && (
                  <LoaderCircle size={16} className="animate-spin text-[#77766F]" />
                )}
              </button>
            </div>

            {sendError && (
              <p className="mt-4 border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {sendError}
              </p>
            )}

            {sendNotice && (
              <p className="mt-4 border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {sendNotice}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteId && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md border border-[#E4E0D7] bg-[#F3F0E8] p-6 shadow-2xl sm:p-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Trash2 size={21} />
            </div>

            <h2 className="mt-5 font-serif text-2xl text-[#171A18]">
              Delete this contract?
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#77766F]">
              This contract will be permanently deleted. This action cannot
              be undone.
            </p>

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                onClick={() => setDeleteId(null)}
                disabled={deleting}
                className="border border-[#D4CEC3] px-5 py-3 text-sm text-[#171A18] transition hover:bg-white disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center justify-center gap-2 bg-red-600 px-5 py-3 text-sm text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {deleting && (
                  <LoaderCircle size={15} className="animate-spin" />
                )}
                {deleting ? 'Deleting...' : 'Delete Contract'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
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

function SectionHeading({ children }) {
  return (
    <h3 className="border-b border-[#DED9CF] pb-3 font-serif text-lg text-[#171A18]">
      {children}
    </h3>
  )
}
