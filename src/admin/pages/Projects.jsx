
import { useEffect, useMemo, useState } from 'react'
import {
  Plus,
  Search,
  X,
  CalendarDays,
  Phone,
  Mail,
  LoaderCircle,
  Pencil,
  Trash2,
  FolderKanban,
} from 'lucide-react'

import {
  createProject,
  subscribeToProjects,
  updateProject,
  deleteProject,
} from '../services/projectService'

import { subscribeToBookings } from '../services/bookingService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'

const projectStatuses = [
  'Not Started',
  'In Progress',
  'Editing',
  'Review',
  'Delivered',
  'On Hold',
]

const statusStyles = {
  'Not Started': 'bg-gray-100 text-gray-700 ring-gray-200',
  'In Progress': 'bg-blue-50 text-blue-700 ring-blue-100',
  Editing: 'bg-purple-50 text-purple-700 ring-purple-100',
  Review: 'bg-amber-50 text-amber-700 ring-amber-100',
  Delivered: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  'On Hold': 'bg-red-50 text-red-700 ring-red-100',
}

const emptyForm = {
  bookingId: '',
  clientId: '',
  clientName: '',
  phone: '',
  email: '',
  projectName: '',
  eventType: '',
  eventDate: '',
  venue: '',
  projectStatus: 'Not Started',
  deliveryDate: '',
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

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${
        statusStyles[status] || statusStyles['Not Started']
      }`}
    >
      {status}
    </span>
  )
}

export default function Projects() {
  const [projects, setProjects] = useState([])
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

  const [selectedProject, setSelectedProject] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const unsubscribeProjects = subscribeToProjects(
      (data) => {
        setProjects(data)
        setLoading(false)
      },
      (err) => {
        console.error(err)
        setError(err.message || 'Unable to load projects.')
        setLoading(false)
      },
    )

    const unsubscribeBookings = subscribeToBookings(
      (data) => setBookings(data),
      (err) => console.error('Bookings loading error:', err),
    )

    return () => {
      unsubscribeProjects()
      unsubscribeBookings()
    }
  }, [])

  const filteredProjects = useMemo(() => {
    const value = search.toLowerCase().trim()

    return projects.filter((project) => {
      const matchesSearch =
        !value ||
        [
          project.projectName,
          project.clientName,
          project.eventType,
          project.venue,
          project.phone,
        ]
          .filter(Boolean)
          .some((item) => String(item).toLowerCase().includes(value))

      const matchesFilter =
        filter === 'All' || project.projectStatus === filter

      return matchesSearch && matchesFilter
    })
  }, [projects, search, filter])

  const pagination = usePagination(filteredProjects, `${search}|${filter}`)

  const stats = useMemo(() => {
    return {
      total: projects.length,
      active: projects.filter((item) =>
        ['In Progress', 'Editing', 'Review'].includes(item.projectStatus),
      ).length,
      pending: projects.filter((item) =>
        ['Not Started', 'On Hold'].includes(item.projectStatus),
      ).length,
      delivered: projects.filter(
        (item) => item.projectStatus === 'Delivered',
      ).length,
    }
  }, [projects])

  function handleFieldChange(e) {
    const { name, value } = e.target

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }))
  }

  function openNewProject() {
    setEditingId(null)
    setForm(emptyForm)
    setSaveError('')
    setModalOpen(true)
  }

  function openEditProject(project) {
    setEditingId(project.id)

    setForm({
      bookingId: project.bookingId || '',
      clientId: project.clientId || '',
      clientName: project.clientName || '',
      phone: project.phone || '',
      email: project.email || '',
      projectName: project.projectName || '',
      eventType: project.eventType || '',
      eventDate: project.eventDate || '',
      venue: project.venue || '',
      projectStatus: project.projectStatus || 'Not Started',
      deliveryDate: project.deliveryDate || '',
      notes: project.notes || '',
    })

    setSelectedProject(null)
    setSaveError('')
    setModalOpen(true)
  }

  function handleBookingSelect(e) {
    const bookingId = e.target.value

    const booking = bookings.find(
      (item) => item.id === bookingId,
    )

    if (!booking) {
      setForm((previous) => ({
        ...previous,
        bookingId: '',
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
      projectName:
        previous.projectName ||
        `${booking.clientName || 'Client'} - ${booking.eventType || 'Event'}`,
      eventType: booking.eventType || '',
      eventDate: booking.eventDate || '',
      venue: booking.venue || '',
    }))
  }

  function closeForm() {
    setModalOpen(false)
    setEditingId(null)
    setForm(emptyForm)
    setSaveError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()

    setSaving(true)
    setSaveError('')

    try {
      const projectData = {
        ...form,
      }

      if (editingId) {
        await updateProject(editingId, projectData)
      } else {
        await createProject(projectData)
      }

      closeForm()
    } catch (err) {
      console.error('Project save error:', err)
      setSaveError(err.message || 'Unable to save project.')
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(project, status) {
    try {
      await updateProject(project.id, {
        projectStatus: status,
      })

      if (selectedProject?.id === project.id) {
        setSelectedProject((previous) => ({
          ...previous,
          projectStatus: status,
        }))
      }
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to update project status.')
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return

    setDeleting(true)

    try {
      await deleteProject(deleteTarget.id)

      if (selectedProject?.id === deleteTarget.id) {
        setSelectedProject(null)
      }

      setDeleteTarget(null)
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to delete project.')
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
            Studio Operations
          </p>

          <h1 className="font-serif text-3xl tracking-tight text-[#171A18] sm:text-4xl">
            Projects
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#77766F]">
            Track photography projects from production to final delivery.
          </p>
        </div>

        <button
          onClick={openNewProject}
          className="inline-flex items-center justify-center gap-2 bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35]"
        >
          <Plus size={17} />
          Create Project
        </button>
      </div>

      {/* Statistics */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Projects" value={stats.total} />

        <StatCard label="Active Projects" value={stats.active} />

        <StatCard label="Pending Projects" value={stats.pending} />

        <StatCard label="Delivered" value={stats.delivered} />
      </div>

      {/* Projects table */}

      <div className="overflow-hidden border border-[#E4E0D7] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#EAE7E0] p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-serif text-xl text-[#171A18]">
              All Projects
            </h2>

            <p className="mt-1 text-xs text-[#88867E]">
              Your studio's active and completed work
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
                placeholder="Search projects..."
                className="w-full border border-[#E5E1D8] bg-[#FAF9F6] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#A58B69] sm:w-64"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="border border-[#E5E1D8] bg-[#FAF9F6] px-3 py-2.5 text-sm outline-none focus:border-[#A58B69]"
            >
              <option value="All">All projects</option>

              {projectStatuses.map((status) => (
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
        ) : filteredProjects.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F0E8]">
              <FolderKanban size={24} className="text-[#A58B69]" />
            </div>

            <h3 className="mt-5 font-serif text-xl text-[#171A18]">
              {projects.length === 0
                ? 'No projects yet'
                : 'No projects found'}
            </h3>

            <p className="mt-2 max-w-sm text-sm leading-6 text-[#77766F]">
              {projects.length === 0
                ? 'Create a project from an existing booking to start tracking your studio work.'
                : 'Try adjusting your search or filter.'}
            </p>

            {projects.length === 0 && (
              <button
                onClick={openNewProject}
                className="mt-5 border border-[#171A18] px-4 py-2.5 text-sm text-[#171A18] transition hover:bg-[#171A18] hover:text-[#F3F0E8]"
              >
                <Plus size={15} className="mr-2 inline" />
                Create Project
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px]">
              <thead>
                <tr className="bg-[#FAF9F6] text-left">
                  <TableHeading>Project</TableHeading>
                  <TableHeading>Client</TableHeading>
                  <TableHeading>Event Date</TableHeading>
                  <TableHeading>Delivery Date</TableHeading>
                  <TableHeading>Status</TableHeading>
                  <TableHeading align="right">Actions</TableHeading>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#EEEAE3]">
                {pagination.pageItems.map((project) => (
                  <tr
                    key={project.id}
                    className="transition hover:bg-[#FCFBF8]"
                  >
                    <td className="px-5 py-4">
                      <button
                        onClick={() => setSelectedProject(project)}
                        className="text-left font-medium text-[#171A18] transition hover:text-[#A58B69]"
                      >
                        {project.projectName || 'Untitled project'}
                      </button>

                      <p className="mt-1 text-xs text-[#77766F]">
                        {project.eventType || 'Photography project'}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-sm text-[#171A18]">
                        {project.clientName || 'Unnamed client'}
                      </p>

                      <p className="mt-1 text-xs text-[#77766F]">
                        {project.phone || ''}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-sm text-[#77766F]">
                      <span className="flex items-center gap-2">
                        <CalendarDays size={14} />
                        {formatDate(project.eventDate)}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-sm text-[#77766F]">
                      {formatDate(project.deliveryDate)}
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge
                        status={project.projectStatus || 'Not Started'}
                      />
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditProject(project)}
                          className="p-2 text-[#77766F] transition hover:bg-[#F3F0E8] hover:text-[#171A18]"
                          aria-label="Edit project"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => setDeleteTarget(project)}
                          className="p-2 text-[#77766F] transition hover:bg-red-50 hover:text-red-600"
                          aria-label="Delete project"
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

        {!loading && filteredProjects.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="projects"
          />
        )}
      </div>

      {/* Create / Edit Project Modal */}

      {modalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5 sm:px-8">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Studio Operations
                </p>

                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {editingId ? 'Edit Project' : 'Create Project'}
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
                  <FormField label="Link Existing Booking">
                    <select
                      name="bookingId"
                      value={form.bookingId}
                      onChange={handleBookingSelect}
                      className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                    >
                      <option value="">Select a booking</option>

                      {bookings
                        .filter(
                          (booking) =>
                            booking.bookingStatus !== 'Cancelled',
                        )
                        .map((booking) => (
                          <option key={booking.id} value={booking.id}>
                            {booking.clientName || 'Client'} —{' '}
                            {booking.eventType || 'Event'} —{' '}
                            {formatDate(booking.eventDate)}
                          </option>
                        ))}
                    </select>

                    <p className="mt-2 text-xs text-[#88867E]">
                      Selecting a booking automatically fills its client and
                      event information.
                    </p>
                  </FormField>
                </div>

                <div className="sm:col-span-2">
                  <FormField label="Project Name *">
                    <input
                      required
                      name="projectName"
                      value={form.projectName}
                      onChange={handleFieldChange}
                      placeholder="e.g. Gautam Wedding Photography"
                      className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                    />
                  </FormField>
                </div>

                <FormField label="Client Name">
                  <input
                    name="clientName"
                    value={form.clientName}
                    onChange={handleFieldChange}
                    className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  />
                </FormField>

                <FormField label="Phone">
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleFieldChange}
                    className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  />
                </FormField>

                <FormField label="Email">
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleFieldChange}
                    className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  />
                </FormField>

                <FormField label="Event Type">
                  <input
                    name="eventType"
                    value={form.eventType}
                    onChange={handleFieldChange}
                    placeholder="Wedding, Engagement..."
                    className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  />
                </FormField>

                <FormField label="Event Date">
                  <input
                    type="date"
                    name="eventDate"
                    value={form.eventDate}
                    onChange={handleFieldChange}
                    className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  />
                </FormField>

                <FormField label="Venue">
                  <input
                    name="venue"
                    value={form.venue}
                    onChange={handleFieldChange}
                    placeholder="Event venue"
                    className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  />
                </FormField>

                <FormField label="Project Status">
                  <select
                    name="projectStatus"
                    value={form.projectStatus}
                    onChange={handleFieldChange}
                    className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    {projectStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Expected Delivery Date">
                  <input
                    type="date"
                    name="deliveryDate"
                    value={form.deliveryDate}
                    onChange={handleFieldChange}
                    className="w-full border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  />
                </FormField>

                <div className="sm:col-span-2">
                  <FormField label="Project Notes">
                    <textarea
                      name="notes"
                      value={form.notes}
                      onChange={handleFieldChange}
                      rows={4}
                      placeholder="Production details, requirements, editing notes..."
                      className="w-full resize-y border border-[#DED9CF] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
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
                      ? 'Update Project'
                      : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Project Profile */}

      {selectedProject && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Project Profile
                </p>

                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {selectedProject.projectName}
                </h2>
              </div>

              <button
                onClick={() => setSelectedProject(null)}
                className="p-2 text-[#77766F] hover:bg-white"
                aria-label="Close profile"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 px-6 py-6">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  status={selectedProject.projectStatus || 'Not Started'}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => openEditProject(selectedProject)}
                  className="bg-[#171A18] px-4 py-2 text-sm text-[#F3F0E8] hover:bg-[#343B35]"
                >
                  Edit Project
                </button>

                <select
                  value={selectedProject.projectStatus || 'Not Started'}
                  onChange={(e) =>
                    handleStatusChange(selectedProject, e.target.value)
                  }
                  className="border border-[#D4CEC3] bg-white px-3 py-2 text-sm outline-none focus:border-[#A58B69]"
                >
                  {projectStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <DetailItem
                  label="Client"
                  value={selectedProject.clientName}
                />

                <DetailItem
                  label="Phone"
                  value={selectedProject.phone}
                />

                <DetailItem
                  label="Email"
                  value={selectedProject.email}
                />

                <DetailItem
                  label="Event Type"
                  value={selectedProject.eventType}
                />

                <DetailItem
                  label="Event Date"
                  value={formatDate(selectedProject.eventDate)}
                />

                <DetailItem
                  label="Venue"
                  value={selectedProject.venue}
                />

                <DetailItem
                  label="Expected Delivery"
                  value={formatDate(selectedProject.deliveryDate)}
                />

                <DetailItem
                  label="Project Status"
                  value={selectedProject.projectStatus}
                />
              </div>

              <div className="flex flex-wrap gap-3">
                {selectedProject.phone && (
                  <a
                    href={`tel:${selectedProject.phone}`}
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] hover:bg-white"
                  >
                    <Phone size={15} />
                    Call
                  </a>
                )}

                {selectedProject.email && (
                  <a
                    href={`mailto:${selectedProject.email}`}
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] hover:bg-white"
                  >
                    <Mail size={15} />
                    Email
                  </a>
                )}
              </div>

              <div className="border-t border-[#DED9CF] pt-5">
                <p className="mb-2 text-xs font-medium text-[#55544E]">
                  Project Notes
                </p>

                <div className="whitespace-pre-wrap bg-white p-4 text-sm leading-6 text-[#77766F]">
                  {selectedProject.notes || 'No notes added.'}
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
              Delete this project?
            </h2>

            <p className="mt-2 text-sm leading-6 text-[#77766F]">
              Are you sure you want to delete{' '}
              <span className="font-medium text-[#171A18]">
                {deleteTarget.projectName}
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
                Delete Project
              </button>
            </div>
          </div>
        </div>
      )}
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
