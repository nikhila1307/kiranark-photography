
import { useEffect, useMemo, useState } from 'react'
import {
  Plus,
  Search,
  X,
  LoaderCircle,
  Pencil,
  Trash2,
  BookImage,
  Eye,
  Clock,
  PackageCheck,
  AlertCircle,
} from 'lucide-react'

import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import {
  createAlbum,
  subscribeToAlbums,
  updateAlbum,
  deleteAlbum,
} from '../services/albumService'

import { subscribeToProjects } from '../services/projectService'

const albumStatuses = [
  'Selection',
  'Designing',
  'Client Review',
  'Approved',
  'Printing',
  'Delivered',
  'On Hold',
]

const albumTypes = [
  'Wedding Album',
  'Pre-Wedding Album',
  'Engagement Album',
  'Portrait Album',
  'Family Album',
  'Coffee Table Book',
  'Other',
]

const statusStyles = {
  Selection: 'bg-blue-50 text-blue-700 ring-blue-100',
  Designing: 'bg-purple-50 text-purple-700 ring-purple-100',
  'Client Review': 'bg-amber-50 text-amber-700 ring-amber-100',
  Approved: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  Printing: 'bg-orange-50 text-orange-700 ring-orange-100',
  Delivered: 'bg-[#E8F0E8] text-[#385D3C] ring-[#D5E4D5]',
  'On Hold': 'bg-red-50 text-red-700 ring-red-100',
}

const emptyForm = {
  projectId: '',
  projectName: '',
  bookingId: '',
  clientId: '',
  clientName: '',
  phone: '',
  email: '',
  albumName: '',
  albumType: 'Wedding Album',
  albumStatus: 'Selection',
  photoCount: '',
  pageCount: '',
  albumSize: '',
  copies: '1',
  vendor: '',
  startDate: '',
  expectedDeliveryDate: '',
  deliveredDate: '',
  notes: '',
}

function formatDate(value) {
  if (!value) return 'Not specified'

  let date

  if (value?.toDate) {
    date = value.toDate()
  } else if (value instanceof Date) {
    date = value
  } else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number)
    date = new Date(year, month - 1, day)
  } else {
    date = new Date(value)
  }

  if (Number.isNaN(date.getTime())) return 'Not specified'

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
        statusStyles[status] || statusStyles.Selection
      }`}
    >
      {status || 'Selection'}
    </span>
  )
}

function FormField({ label, children, hint }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-medium text-[#55544E]">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1.5 block text-[11px] leading-5 text-[#88867E]">
          {hint}
        </span>
      )}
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

function StatCard({ label, value, icon: Icon, accent }) {
  return (
    <div className="border border-[#E4E0D7] bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[#77766F]">{label}</p>
        <div className={`rounded-xl p-2.5 ${accent}`}>
          <Icon size={18} />
        </div>
      </div>
      <p className="mt-4 font-serif text-3xl text-[#171A18]">{value}</p>
      <div className="mt-4 h-px w-10 bg-[#A58B69]" />
    </div>
  )
}

export default function Albums() {
  const [albums, setAlbums] = useState([])
  const [projects, setProjects] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const [selectedAlbum, setSelectedAlbum] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let albumsLoaded = false
    let projectsLoaded = false

    const unsubscribeAlbums = subscribeToAlbums(
      (data) => {
        setAlbums(data)
        albumsLoaded = true
        if (albumsLoaded && projectsLoaded) setLoading(false)
      },
      (err) => {
        console.error('Albums loading error:', err)
        setError(err.message || 'Unable to load albums.')
        setLoading(false)
      },
    )

    const unsubscribeProjects = subscribeToProjects(
      (data) => {
        setProjects(data)
        projectsLoaded = true
        if (albumsLoaded && projectsLoaded) setLoading(false)
      },
      (err) => {
        console.error('Projects loading error:', err)
        setError(err.message || 'Unable to load projects.')
        setLoading(false)
      },
    )

    return () => {
      unsubscribeAlbums()
      unsubscribeProjects()
    }
  }, [])

  const filteredAlbums = useMemo(() => {
    const value = search.toLowerCase().trim()

    return albums.filter((album) => {
      const matchesSearch =
        !value ||
        [
          album.albumName,
          album.clientName,
          album.projectName,
          album.albumType,
          album.vendor,
          album.phone,
        ]
          .filter(Boolean)
          .some((item) => String(item).toLowerCase().includes(value))

      const matchesFilter =
        filter === 'All' || album.albumStatus === filter

      return matchesSearch && matchesFilter
    })
  }, [albums, search, filter])

  const pagination = usePagination(filteredAlbums, `${search}|${filter}`)

  const stats = useMemo(() => ({
    total: albums.length,
    inProgress: albums.filter((album) =>
      ['Selection', 'Designing', 'Client Review', 'Printing'].includes(
        album.albumStatus,
      ),
    ).length,
    waiting: albums.filter((album) =>
      ['Client Review', 'On Hold'].includes(album.albumStatus),
    ).length,
    delivered: albums.filter(
      (album) => album.albumStatus === 'Delivered',
    ).length,
  }), [albums])

  function handleFieldChange(event) {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  function openNewAlbum() {
    setEditingId(null)
    setForm(emptyForm)
    setSaveError('')
    setModalOpen(true)
  }

  function openEditAlbum(album) {
    setEditingId(album.id)

    setForm({
      projectId: album.projectId || '',
      projectName: album.projectName || '',
      bookingId: album.bookingId || '',
      clientId: album.clientId || '',
      clientName: album.clientName || '',
      phone: album.phone || '',
      email: album.email || '',
      albumName: album.albumName || '',
      albumType: album.albumType || 'Wedding Album',
      albumStatus: album.albumStatus || 'Selection',
      photoCount: album.photoCount ?? '',
      pageCount: album.pageCount ?? '',
      albumSize: album.albumSize || '',
      copies: album.copies ?? '1',
      vendor: album.vendor || '',
      startDate: album.startDate || '',
      expectedDeliveryDate: album.expectedDeliveryDate || '',
      deliveredDate: album.deliveredDate || '',
      notes: album.notes || '',
    })

    setSelectedAlbum(null)
    setSaveError('')
    setModalOpen(true)
  }

  function handleProjectSelect(event) {
    const projectId = event.target.value
    const project = projects.find((item) => item.id === projectId)

    if (!project) {
      setForm((previous) => ({
        ...previous,
        projectId: '',
        projectName: '',
        bookingId: '',
        clientId: '',
        clientName: '',
        phone: '',
        email: '',
      }))
      return
    }

    setForm((previous) => ({
      ...previous,
      projectId: project.id,
      projectName: project.projectName || '',
      bookingId: project.bookingId || '',
      clientId: project.clientId || '',
      clientName: project.clientName || '',
      phone: project.phone || '',
      email: project.email || '',
      albumName:
        previous.albumName ||
        `${project.clientName || 'Client'} - ${project.eventType || 'Event'} Album`,
    }))
  }

  function closeForm() {
    setModalOpen(false)
    setEditingId(null)
    setForm(emptyForm)
    setSaveError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!form.projectId) {
      setSaveError('Please link this album to a project.')
      return
    }

    setSaving(true)
    setSaveError('')

    try {
      const albumData = {
        ...form,
        photoCount: Number(form.photoCount || 0),
        pageCount: Number(form.pageCount || 0),
        copies: Number(form.copies || 1),
        deliveredDate:
          form.albumStatus === 'Delivered'
            ? form.deliveredDate || new Date().toISOString().slice(0, 10)
            : form.deliveredDate,
      }

      if (editingId) {
        await updateAlbum(editingId, albumData)
      } else {
        await createAlbum(albumData)
      }

      closeForm()
    } catch (err) {
      console.error('Album save error:', err)
      setSaveError(err.message || 'Unable to save album.')
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(album, status) {
    try {
      const update = {
        albumStatus: status,
      }

      if (status === 'Delivered' && !album.deliveredDate) {
        update.deliveredDate = new Date().toISOString().slice(0, 10)
      }

      await updateAlbum(album.id, {
        ...album,
        ...update,
      })

      if (selectedAlbum?.id === album.id) {
        setSelectedAlbum((previous) => ({
          ...previous,
          ...update,
        }))
      }
    } catch (err) {
      console.error('Album status update error:', err)
      setError(err.message || 'Unable to update album status.')
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return

    setDeleting(true)

    try {
      await deleteAlbum(deleteTarget.id)

      if (selectedAlbum?.id === deleteTarget.id) {
        setSelectedAlbum(null)
      }

      setDeleteTarget(null)
    } catch (err) {
      console.error('Album deletion error:', err)
      setError(err.message || 'Unable to delete album.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.25em] text-[#A58B69]">
            Studio Operations
          </p>

          <h1 className="font-serif text-3xl tracking-tight text-[#171A18] sm:text-4xl">
            Album Management
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#77766F]">
            Manage photo selections, album design, client approvals,
            printing and final delivery.
          </p>
        </div>

        <button
          onClick={openNewAlbum}
          className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35]"
        >
          <Plus size={17} />
          Create Album
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Albums"
          value={stats.total}
          icon={BookImage}
          accent="bg-[#F3F0E8] text-[#A58B69]"
        />

        <StatCard
          label="In Progress"
          value={stats.inProgress}
          icon={Clock}
          accent="bg-blue-50 text-blue-700"
        />

        <StatCard
          label="Needs Attention"
          value={stats.waiting}
          icon={AlertCircle}
          accent="bg-amber-50 text-amber-700"
        />

        <StatCard
          label="Delivered"
          value={stats.delivered}
          icon={PackageCheck}
          accent="bg-emerald-50 text-emerald-700"
        />
      </div>

      <div className="overflow-hidden border border-[#E4E0D7] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#EAE7E0] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-serif text-xl text-[#171A18]">
              All Albums
            </h2>
            <p className="mt-1 text-xs text-[#88867E]">
              Track every client album from selection to delivery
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
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search albums..."
                className="w-full border border-[#E5E1D8] bg-[#FAF9F6] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#A58B69] sm:w-64"
              />
            </div>

            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="border border-[#E5E1D8] bg-[#FAF9F6] px-3 py-2.5 text-sm outline-none focus:border-[#A58B69]"
            >
              <option value="All">All statuses</option>
              {albumStatuses.map((status) => (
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
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 items-center justify-center">
            <LoaderCircle
              size={24}
              className="animate-spin text-[#A58B69]"
            />
          </div>
        ) : filteredAlbums.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F0E8]">
              <BookImage size={24} className="text-[#A58B69]" />
            </div>

            <h3 className="mt-5 font-serif text-xl text-[#171A18]">
              {albums.length === 0 ? 'No albums yet' : 'No albums found'}
            </h3>

            <p className="mt-2 max-w-sm text-sm leading-6 text-[#77766F]">
              {albums.length === 0
                ? 'Create an album and link it to one of your existing projects.'
                : 'Try adjusting your search or status filter.'}
            </p>

            {albums.length === 0 && (
              <button
                onClick={openNewAlbum}
                className="mt-5 border border-[#171A18] px-4 py-2.5 text-sm text-[#171A18] transition hover:bg-[#171A18] hover:text-[#F3F0E8]"
              >
                <Plus size={15} className="mr-2 inline" />
                Create Album
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px]">
              <thead>
                <tr className="bg-[#FAF9F6] text-left">
                  <TableHeading>Album</TableHeading>
                  <TableHeading>Client</TableHeading>
                  <TableHeading>Project</TableHeading>
                  <TableHeading>Specifications</TableHeading>
                  <TableHeading>Delivery</TableHeading>
                  <TableHeading>Status</TableHeading>
                  <TableHeading align="right">Actions</TableHeading>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EEEAE3]">
                {pagination.pageItems.map((album) => (
                  <tr
                    key={album.id}
                    className="transition hover:bg-[#FCFBF8]"
                  >
                    <td className="px-5 py-4">
                      <button
                        onClick={() => setSelectedAlbum(album)}
                        className="text-left font-medium text-[#171A18] transition hover:text-[#A58B69]"
                      >
                        {album.albumName || 'Untitled album'}
                      </button>
                      <p className="mt-1 text-xs text-[#77766F]">
                        {album.albumType || 'Album'}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-sm text-[#171A18]">
                        {album.clientName || 'Unnamed client'}
                      </p>
                      <p className="mt-1 text-xs text-[#77766F]">
                        {album.phone || ''}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-[#77766F]">
                      {album.projectName || 'Not linked'}
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-sm text-[#171A18]">
                        {album.pageCount || 0} pages
                      </p>
                      <p className="mt-1 text-xs text-[#77766F]">
                        {album.photoCount || 0} photos · {album.copies || 1} copies
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-[#77766F]">
                      {formatDate(album.expectedDeliveryDate)}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge status={album.albumStatus} />
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedAlbum(album)}
                          className="p-2 text-[#77766F] transition hover:bg-[#F3F0E8] hover:text-[#171A18]"
                          aria-label="View album"
                        >
                          <Eye size={16} />
                        </button>

                        <button
                          onClick={() => openEditAlbum(album)}
                          className="p-2 text-[#77766F] transition hover:bg-[#F3F0E8] hover:text-[#171A18]"
                          aria-label="Edit album"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => setDeleteTarget(album)}
                          className="p-2 text-[#77766F] transition hover:bg-red-50 hover:text-red-600"
                          aria-label="Delete album"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredAlbums.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="albums"
          />
        )}
      </div>

      {/* Create / Edit Album Modal */}

      {modalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5 sm:px-8">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Studio Operations
                </p>
                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {editingId ? 'Edit Album' : 'Create Album'}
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
                  <SectionTitle>Project & Client</SectionTitle>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <FormField
                        label="Link to Project *"
                        hint="Choose the project this album belongs to."
                      >
                        <select
                          required
                          value={form.projectId}
                          onChange={handleProjectSelect}
                          className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                        >
                          <option value="">Select a project</option>
                          {projects.map((project) => (
                            <option key={project.id} value={project.id}>
                              {project.projectName || 'Untitled project'} — {project.clientName || 'Client'}
                            </option>
                          ))}
                        </select>
                      </FormField>
                    </div>

                    <FormField label="Client Name">
                      <input
                        value={form.clientName}
                        readOnly
                        className="w-full border border-[#DED9CF] bg-[#F8F6F1] px-4 py-3 text-sm text-[#77766F] outline-none"
                      />
                    </FormField>

                    <FormField label="Phone">
                      <input
                        value={form.phone}
                        readOnly
                        className="w-full border border-[#DED9CF] bg-[#F8F6F1] px-4 py-3 text-sm text-[#77766F] outline-none"
                      />
                    </FormField>

                    <FormField label="Email">
                      <input
                        value={form.email}
                        readOnly
                        className="w-full border border-[#DED9CF] bg-[#F8F6F1] px-4 py-3 text-sm text-[#77766F] outline-none"
                      />
                    </FormField>

                    <FormField label="Linked Project">
                      <input
                        value={form.projectName}
                        readOnly
                        className="w-full border border-[#DED9CF] bg-[#F8F6F1] px-4 py-3 text-sm text-[#77766F] outline-none"
                      />
                    </FormField>
                  </div>
                </section>

                <section>
                  <SectionTitle>Album Details</SectionTitle>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <FormField label="Album Name *">
                        <input
                          required
                          name="albumName"
                          value={form.albumName}
                          onChange={handleFieldChange}
                          placeholder="e.g. The Wedding Story"
                          className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                        />
                      </FormField>
                    </div>

                    <FormField label="Album Type">
                      <select
                        name="albumType"
                        value={form.albumType}
                        onChange={handleFieldChange}
                        className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                      >
                        {albumTypes.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField label="Album Status">
                      <select
                        name="albumStatus"
                        value={form.albumStatus}
                        onChange={handleFieldChange}
                        className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                      >
                        {albumStatuses.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </FormField>

                    <FormField label="Album Size">
                      <input
                        name="albumSize"
                        value={form.albumSize}
                        onChange={handleFieldChange}
                        placeholder="e.g. 12 x 36 inches"
                        className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                      />
                    </FormField>

                    <FormField label="Number of Copies">
                      <input
                        type="number"
                        min="1"
                        name="copies"
                        value={form.copies}
                        onChange={handleFieldChange}
                        className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                      />
                    </FormField>

                    <FormField label="Photo Count">
                      <input
                        type="number"
                        min="0"
                        name="photoCount"
                        value={form.photoCount}
                        onChange={handleFieldChange}
                        placeholder="Number of selected photos"
                        className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                      />
                    </FormField>

                    <FormField label="Page Count">
                      <input
                        type="number"
                        min="0"
                        name="pageCount"
                        value={form.pageCount}
                        onChange={handleFieldChange}
                        placeholder="Number of album pages"
                        className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                      />
                    </FormField>
                  </div>
                </section>

                <section>
                  <SectionTitle>Production & Delivery</SectionTitle>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <FormField label="Print Vendor">
                      <input
                        name="vendor"
                        value={form.vendor}
                        onChange={handleFieldChange}
                        placeholder="Printing company"
                        className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                      />
                    </FormField>

                    <FormField label="Production Start Date">
                      <input
                        type="date"
                        name="startDate"
                        value={form.startDate}
                        onChange={handleFieldChange}
                        className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                      />
                    </FormField>

                    <FormField label="Expected Delivery Date">
                      <input
                        type="date"
                        name="expectedDeliveryDate"
                        value={form.expectedDeliveryDate}
                        onChange={handleFieldChange}
                        className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                      />
                    </FormField>

                    <FormField label="Actual Delivery Date">
                      <input
                        type="date"
                        name="deliveredDate"
                        value={form.deliveredDate}
                        onChange={handleFieldChange}
                        className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                      />
                    </FormField>
                  </div>
                </section>

                <section>
                  <SectionTitle>Additional Notes</SectionTitle>

                  <FormField label="Notes">
                    <textarea
                      name="notes"
                      value={form.notes}
                      onChange={handleFieldChange}
                      rows={4}
                      placeholder="Photo selection details, design instructions, client feedback, printing requirements..."
                      className="w-full resize-y border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                    />
                  </FormField>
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
                      ? 'Update Album'
                      : 'Create Album'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Album Details */}

      {selectedAlbum && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5 sm:px-8">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Album Profile
                </p>
                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {selectedAlbum.albumName}
                </h2>
                <p className="mt-2 text-xs text-[#77766F]">
                  {selectedAlbum.albumType}
                </p>
              </div>

              <button
                onClick={() => setSelectedAlbum(null)}
                className="p-2 text-[#77766F] hover:bg-white"
                aria-label="Close profile"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-6 px-6 py-6 sm:px-8">
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge status={selectedAlbum.albumStatus} />
                <span className="text-xs text-[#77766F]">
                  {selectedAlbum.copies || 1} copies
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => openEditAlbum(selectedAlbum)}
                  className="bg-[#171A18] px-4 py-2.5 text-sm text-[#F3F0E8] hover:bg-[#343B35]"
                >
                  Edit Album
                </button>

                <select
                  value={selectedAlbum.albumStatus || 'Selection'}
                  onChange={(event) =>
                    handleStatusChange(selectedAlbum, event.target.value)
                  }
                  className="border border-[#D4CEC3] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#A58B69]"
                >
                  {albumStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <DetailItem label="Client" value={selectedAlbum.clientName} />
                <DetailItem label="Phone" value={selectedAlbum.phone} />
                <DetailItem label="Email" value={selectedAlbum.email} />
                <DetailItem label="Project" value={selectedAlbum.projectName} />
                <DetailItem label="Album Size" value={selectedAlbum.albumSize} />
                <DetailItem label="Print Vendor" value={selectedAlbum.vendor} />
                <DetailItem label="Photo Count" value={selectedAlbum.photoCount} />
                <DetailItem label="Page Count" value={selectedAlbum.pageCount} />
                <DetailItem label="Copies" value={selectedAlbum.copies} />
                <DetailItem label="Production Start" value={formatDate(selectedAlbum.startDate)} />
                <DetailItem label="Expected Delivery" value={formatDate(selectedAlbum.expectedDeliveryDate)} />
                <DetailItem label="Delivered Date" value={formatDate(selectedAlbum.deliveredDate)} />
              </div>

              <div className="border-t border-[#DED9CF] pt-5">
                <p className="mb-2 text-xs font-medium text-[#55544E]">
                  Album Notes
                </p>
                <div className="whitespace-pre-wrap bg-white p-4 text-sm leading-6 text-[#77766F]">
                  {selectedAlbum.notes || 'No notes added.'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}

      {deleteTarget && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#F3F0E8] p-6 shadow-2xl">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <Trash2 size={21} />
            </div>

            <h2 className="mt-5 font-serif text-2xl text-[#171A18]">
              Delete this album?
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#77766F]">
              Are you sure you want to delete{' '}
              <span className="font-medium text-[#171A18]">
                {deleteTarget.albumName}
              </span>
              ? This action cannot be undone.
            </p>

            <div className="mt-7 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] hover:bg-white"
              >
                Cancel
              </button>

              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 bg-red-600 px-4 py-2.5 text-sm text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting && (
                  <LoaderCircle size={15} className="animate-spin" />
                )}
                Delete Album
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SectionTitle({ children }) {
  return (
    <h3 className="mb-4 border-b border-[#DED9CF] pb-3 font-serif text-lg text-[#171A18]">
      {children}
    </h3>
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
