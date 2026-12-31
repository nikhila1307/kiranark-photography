
import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  Plus,
  X,
  CheckSquare,
  Clock,
  AlertCircle,
  CalendarDays,
  Pencil,
  Trash2,
  LoaderCircle,
  ClipboardList,
  CircleCheck,
  ChevronDown,
  UserRound,
  BriefcaseBusiness,
  FolderKanban,
} from 'lucide-react'

import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import {
  subscribeToTasks,
  addTask,
  updateTask,
  updateTaskStatus,
  deleteTask,
} from '../services/taskService'

import { subscribeToClients } from '../services/clientService'
import { subscribeToBookings } from '../services/bookingService'
import { subscribeToTeamMembers } from '../services/teamService'

const statuses = ['To Do', 'In Progress', 'Review', 'Completed']

const priorities = ['Low', 'Medium', 'High', 'Urgent']

const emptyForm = {
  title: '',
  description: '',
  status: 'To Do',
  priority: 'Medium',
  dueDate: new Date().toLocaleDateString('en-CA'),
  assigneeId: '',
  assignee: '',
  clientId: '',
  clientName: '',
  bookingId: '',
  projectId: '',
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

function isOverdue(task) {
  if (!task.dueDate || task.status === 'Completed') return false

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const due = new Date(`${task.dueDate}T00:00:00`)

  return !Number.isNaN(due.getTime()) && due < today
}

function priorityStyle(priority) {
  const styles = {
    Low: 'bg-slate-100 text-slate-600',
    Medium: 'bg-blue-50 text-blue-700',
    High: 'bg-orange-50 text-orange-700',
    Urgent: 'bg-red-50 text-red-700',
  }

  return styles[priority] || styles.Medium
}

function statusStyle(status) {
  const styles = {
    'To Do': 'bg-slate-100 text-slate-600',
    'In Progress': 'bg-blue-50 text-blue-700',
    Review: 'bg-amber-50 text-amber-700',
    Completed: 'bg-emerald-50 text-emerald-700',
  }

  return styles[status] || styles['To Do']
}

export default function Tasks() {
  const [tasks, setTasks] = useState([])
  const [clients, setClients] = useState([])
  const [bookings, setBookings] = useState([])
  const [teamMembers, setTeamMembers] = useState([])

  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [activeStatus, setActiveStatus] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [deletingTask, setDeletingTask] = useState(null)

  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const unsubscribeTasks = subscribeToTasks(
      (data) => {
        setTasks(data)
        setLoading(false)
      },
      (err) => {
        setError(err.message || 'Unable to load tasks.')
        setLoading(false)
      },
    )

    const unsubscribeClients = subscribeToClients(
      setClients,
      (err) => console.error('Client subscription error:', err),
    )

    const unsubscribeBookings = subscribeToBookings(
      setBookings,
      (err) => console.error('Booking subscription error:', err),
    )

    const unsubscribeTeam = subscribeToTeamMembers(
      setTeamMembers,
      (err) => console.error('Team subscription error:', err),
    )

    return () => {
      unsubscribeTasks()
      unsubscribeClients()
      unsubscribeBookings()
      unsubscribeTeam()
    }
  }, [])

  const activeTeamMembers = useMemo(
    () =>
      teamMembers.filter(
        (member) => (member.status || 'Active') === 'Active',
      ),
    [teamMembers],
  )

  const stats = useMemo(() => {
    return {
      total: tasks.length,
      pending: tasks.filter((task) => task.status === 'To Do').length,
      progress: tasks.filter(
        (task) => task.status === 'In Progress',
      ).length,
      completed: tasks.filter(
        (task) => task.status === 'Completed',
      ).length,
      overdue: tasks.filter(isOverdue).length,
    }
  }, [tasks])

  const filteredTasks = useMemo(() => {
    const term = search.trim().toLowerCase()

    return tasks.filter((task) => {
      const matchesStatus =
        activeStatus === 'All' || task.status === activeStatus

      const matchesPriority =
        priorityFilter === 'All' || task.priority === priorityFilter

      const assignedMember = teamMembers.find(
        (member) => member.id === task.assigneeId,
      )

      const searchable = [
        task.title,
        task.description,
        task.assignee,
        assignedMember?.name,
        task.clientName,
        task.status,
        task.priority,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return (
        matchesStatus &&
        matchesPriority &&
        (!term || searchable.includes(term))
      )
    })
  }, [tasks, search, activeStatus, priorityFilter, teamMembers])

  const pagination = usePagination(
    filteredTasks,
    `${search}|${activeStatus}|${priorityFilter}`,
  )

  function openAddModal() {
    setEditingTask(null)
    setForm({ ...emptyForm })
    setError('')
    setModalOpen(true)
  }

  function openEditModal(task) {
    setEditingTask(task)

    // Support older tasks that only saved the assignee name.
    const linkedMember =
      teamMembers.find((member) => member.id === task.assigneeId) ||
      teamMembers.find(
        (member) =>
          !task.assigneeId &&
          member.name?.trim().toLowerCase() ===
            task.assignee?.trim().toLowerCase(),
      )

    setForm({
      title: task.title || '',
      description: task.description || '',
      status: task.status || 'To Do',
      priority: task.priority || 'Medium',
      dueDate: task.dueDate || '',
      assigneeId: linkedMember?.id || '',
      assignee: linkedMember?.name || task.assignee || '',
      clientId: task.clientId || '',
      clientName: task.clientName || '',
      bookingId: task.bookingId || '',
      projectId: task.projectId || '',
    })

    setError('')
    setModalOpen(true)
  }

  function closeModal() {
    if (saving) return

    setModalOpen(false)
    setEditingTask(null)
    setForm({ ...emptyForm })
    setError('')
  }

  function handleChange(event) {
    const { name, value } = event.target

    setForm((current) => {
      const updated = {
        ...current,
        [name]: value,
      }

      if (name === 'assigneeId') {
        const selectedMember = teamMembers.find(
          (member) => member.id === value,
        )

        updated.assigneeId = selectedMember?.id || ''
        updated.assignee = selectedMember?.name || ''
      }

      if (name === 'clientId') {
        const selectedClient = clients.find(
          (client) => client.id === value,
        )

        updated.clientName = selectedClient?.name || ''
        updated.bookingId = ''
      }

      if (name === 'bookingId') {
        const selectedBooking = bookings.find(
          (booking) => booking.id === value,
        )

        if (selectedBooking) {
          updated.clientId = selectedBooking.clientId || ''
          updated.clientName =
            selectedBooking.clientName ||
            selectedBooking.name ||
            ''
        }
      }

      return updated
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!form.title.trim()) {
      setError('Please enter a task title.')
      return
    }

    if (!form.dueDate) {
      setError('Please select a due date.')
      return
    }

    setSaving(true)

    try {
      const payload = {
        ...form,
        clientId: form.clientId || '',
        bookingId: form.bookingId || '',
        assigneeId: form.assigneeId || '',
        assignee: form.assignee || '',
      }

      if (editingTask) {
        await updateTask(editingTask.id, payload)
      } else {
        await addTask(payload)
      }

      setModalOpen(false)
      setEditingTask(null)
      setForm({ ...emptyForm })
    } catch (err) {
      setError(err.message || 'Unable to save task.')
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(task, status) {
    try {
      await updateTaskStatus(task.id, status)
    } catch (err) {
      setError(err.message || 'Unable to update task status.')
    }
  }

  async function handleDelete() {
    if (!deletingTask) return

    setDeleting(true)
    setError('')

    try {
      await deleteTask(deletingTask.id)
      setDeletingTask(null)
    } catch (err) {
      setError(err.message || 'Unable to delete task.')
    } finally {
      setDeleting(false)
    }
  }

  const availableBookings = form.clientId
    ? bookings.filter(
        (booking) => booking.clientId === form.clientId,
      )
    : bookings

  // Include an inactive member only if this task is already assigned to them.
  const selectedInactiveMember = teamMembers.find(
    (member) =>
      member.id === form.assigneeId &&
      (member.status || 'Active') !== 'Active',
  )

  // Keep old, unlinked assignments visible until the task is reassigned.
  const isLegacyAssignee =
    !form.assigneeId && Boolean(form.assignee)

  const selectedAssigneeValue = form.assigneeId
    ? form.assigneeId
    : isLegacyAssignee
      ? 'legacy-assignee'
      : ''

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#A58B69]">
            Studio Operations
          </p>

          <h1 className="mt-2 font-serif text-3xl text-[#171A18]">
            Task Management
          </h1>

          <p className="mt-2 text-sm text-[#747970]">
            Organise studio work, manage deadlines and track progress.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] transition hover:bg-[#343B35]"
        >
          <Plus size={17} />
          Create task
        </button>
      </div>

      {error && !modalOpen && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
          <button
            onClick={() => setError('')}
            className="ml-auto"
          >
            <X size={17} />
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          {
            label: 'Total tasks',
            value: stats.total,
            icon: ClipboardList,
            color: 'bg-[#343B35] text-[#F3F0E8]',
          },
          {
            label: 'To do',
            value: stats.pending,
            icon: CheckSquare,
            color: 'bg-slate-100 text-slate-600',
          },
          {
            label: 'In progress',
            value: stats.progress,
            icon: Clock,
            color: 'bg-blue-50 text-blue-700',
          },
          {
            label: 'Completed',
            value: stats.completed,
            icon: CircleCheck,
            color: 'bg-emerald-50 text-emerald-700',
          },
          {
            label: 'Overdue',
            value: stats.overdue,
            icon: AlertCircle,
            color: 'bg-red-50 text-red-700',
          },
        ].map((item) => {
          const Icon = item.icon

          return (
            <div
              key={item.label}
              className="rounded-2xl border border-[#E4DFD4] bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#747970]">
                  {item.label}
                </p>

                <div className={`rounded-xl p-2.5 ${item.color}`}>
                  <Icon size={18} />
                </div>
              </div>

              <h2 className="mt-4 font-serif text-3xl text-[#171A18]">
                {item.value}
              </h2>
            </div>
          )
        })}
      </div>

      <div className="rounded-2xl border border-[#E4DFD4] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#EAE6DE] p-5 sm:p-6">
          <div>
            <h2 className="font-serif text-xl text-[#171A18]">
              Task list
            </h2>

            <p className="mt-1 text-xs text-[#747970]">
              Manage and update your studio tasks
            </p>
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {['All', ...statuses].map((status) => (
                <button
                  key={status}
                  onClick={() => setActiveStatus(status)}
                  className={`rounded-lg px-3 py-2 text-xs transition ${
                    activeStatus === status
                      ? 'bg-[#171A18] text-white'
                      : 'bg-[#F3F0E8] text-[#747970] hover:bg-[#EAE6DE]'
                  }`}
                >
                  {status}
                  {status === 'All' && (
                    <span className="ml-2 opacity-70">
                      {tasks.length}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative min-w-0 sm:w-64">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#92978F]"
                />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search tasks..."
                  className="w-full rounded-xl border border-[#E4DFD4] bg-[#FAF9F6] py-2.5 pl-9 pr-4 text-sm outline-none focus:border-[#A58B69]"
                />
              </div>

              <div className="relative sm:w-40">
                <select
                  value={priorityFilter}
                  onChange={(event) =>
                    setPriorityFilter(event.target.value)
                  }
                  className="w-full appearance-none rounded-xl border border-[#E4DFD4] bg-[#FAF9F6] px-4 py-2.5 pr-9 text-sm outline-none focus:border-[#A58B69]"
                >
                  <option value="All">All priorities</option>
                  {priorities.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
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
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <LoaderCircle
              size={25}
              className="animate-spin text-[#A58B69]"
            />
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <ClipboardList
              size={32}
              className="mx-auto text-[#A58B69]"
            />

            <p className="mt-4 font-serif text-lg text-[#171A18]">
              No tasks found
            </p>

            <p className="mt-2 text-sm text-[#747970]">
              Create a task to start organising your studio work.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F0ECE5]">
            {pagination.pageItems.map((task) => {
              const assignedMember = teamMembers.find(
                (member) => member.id === task.assigneeId,
              )

              const assigneeName =
                assignedMember?.name || task.assignee

              return (
                <div
                  key={task.id}
                  className="p-5 transition hover:bg-[#FAF9F6] sm:px-6"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-medium text-[#171A18]">
                          {task.title}
                        </h3>

                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${priorityStyle(task.priority)}`}
                        >
                          {task.priority}
                        </span>

                        {isOverdue(task) && (
                          <span className="rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-medium text-red-700">
                            Overdue
                          </span>
                        )}
                      </div>

                      {task.description && (
                        <p className="mt-2 line-clamp-2 text-sm text-[#747970]">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#92978F]">
                        <span className="flex items-center gap-1.5">
                          <CalendarDays size={14} />
                          {formatDate(task.dueDate)}
                        </span>

                        {assigneeName && (
                          <span className="flex items-center gap-1.5">
                            <UserRound size={14} />
                            {assigneeName}
                            {assignedMember &&
                              (assignedMember.status || 'Active') !==
                                'Active' && (
                                <span className="text-amber-700">
                                  (Inactive)
                                </span>
                              )}
                          </span>
                        )}

                        {task.clientName && (
                          <span className="flex items-center gap-1.5">
                            <BriefcaseBusiness size={14} />
                            {task.clientName}
                          </span>
                        )}

                        {task.projectId && (
                          <span className="flex items-center gap-1.5">
                            <FolderKanban size={14} />
                            Project linked
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={task.status}
                        onChange={(event) =>
                          handleStatusChange(task, event.target.value)
                        }
                        className={`rounded-lg border-0 px-3 py-2 text-xs font-medium outline-none ${statusStyle(task.status)}`}
                      >
                        {statuses.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>

                      <button
                        onClick={() => openEditModal(task)}
                        title="Edit task"
                        className="rounded-lg p-2.5 text-[#747970] hover:bg-[#F3F0E8] hover:text-[#171A18]"
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        onClick={() => setDeletingTask(task)}
                        title="Delete task"
                        className="rounded-lg p-2.5 text-[#747970] hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {!loading && filteredTasks.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="tasks"
          />
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4DFD4] px-5 py-4 sm:px-6">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Studio Operations
                </p>

                <h2 className="mt-1 font-serif text-xl text-[#171A18]">
                  {editingTask ? 'Edit task' : 'Create task'}
                </h2>
              </div>

              <button
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-[#747970] hover:bg-white"
              >
                <X size={19} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-5 p-5 sm:p-6"
            >
              <div>
                <label className="mb-2 block text-xs text-[#747970]">
                  Task title *
                </label>

                <input
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Edit wedding highlight film"
                  className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs text-[#747970]">
                  Description
                </label>

                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Add task details..."
                  className="w-full resize-none rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Status
                  </label>

                  <select
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Priority
                  </label>

                  <select
                    name="priority"
                    value={form.priority}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    {priorities.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Due date *
                  </label>

                  <input
                    name="dueDate"
                    type="date"
                    value={form.dueDate}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs text-[#747970]">
                    Assign to team member
                  </label>

                  <select
                    name="assigneeId"
                    value={selectedAssigneeValue}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                  >
                    <option value="">Unassigned</option>

                    {isLegacyAssignee && (
                      <option value="legacy-assignee" disabled>
                        Previous assignment: {form.assignee}
                      </option>
                    )}

                    {selectedInactiveMember && (
                      <option value={selectedInactiveMember.id}>
                        {selectedInactiveMember.name} (Inactive)
                      </option>
                    )}

                    {activeTeamMembers.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name} — {member.role}
                      </option>
                    ))}
                  </select>

                  <p className="mt-2 text-[11px] leading-relaxed text-[#92978F]">
                    Only active team members are available for new
                    assignments.
                  </p>

                  {teamMembers.length === 0 && (
                    <p className="mt-2 text-[11px] text-amber-700">
                      Add team members in Team Management before assigning
                      tasks.
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t border-[#E4DFD4] pt-5">
                <p className="mb-4 text-[10px] uppercase tracking-[0.2em] text-[#A58B69]">
                  Link task (optional)
                </p>

                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-xs text-[#747970]">
                      Client
                    </label>

                    <select
                      name="clientId"
                      value={form.clientId}
                      onChange={handleChange}
                      className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                    >
                      <option value="">No client linked</option>

                      {clients.map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.name || client.fullName || 'Unnamed client'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs text-[#747970]">
                      Booking
                    </label>

                    <select
                      name="bookingId"
                      value={form.bookingId}
                      onChange={handleChange}
                      className="w-full rounded-xl border border-[#E4DFD4] bg-white px-4 py-3 text-sm outline-none focus:border-[#A58B69]"
                    >
                      <option value="">No booking linked</option>

                      {availableBookings.map((booking) => (
                        <option key={booking.id} value={booking.id}>
                          {booking.eventType || 'Booking'} —{' '}
                          {booking.clientName || booking.name || 'Client'}{' '}
                          {booking.eventDate
                            ? `(${formatDate(booking.eventDate)})`
                            : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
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
                  className="rounded-xl border border-[#D8D2C7] px-5 py-3 text-sm text-[#343B35] hover:bg-white"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#171A18] px-5 py-3 text-sm text-[#F3F0E8] hover:bg-[#343B35] disabled:opacity-50"
                >
                  {saving && (
                    <LoaderCircle
                      size={16}
                      className="animate-spin"
                    />
                  )}

                  {editingTask ? 'Save changes' : 'Create task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingTask && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#F3F0E8] p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-red-600">
                  Confirm deletion
                </p>

                <h2 className="mt-2 font-serif text-xl text-[#171A18]">
                  Delete this task?
                </h2>
              </div>

              <button
                onClick={() => setDeletingTask(null)}
                disabled={deleting}
                className="rounded-lg p-2 text-[#747970] hover:bg-white"
              >
                <X size={19} />
              </button>
            </div>

            <p className="mt-4 text-sm leading-6 text-[#747970]">
              Are you sure you want to delete{' '}
              <span className="font-medium text-[#171A18]">
                {deletingTask.title}
              </span>
              ? This action cannot be undone.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                onClick={() => setDeletingTask(null)}
                disabled={deleting}
                className="rounded-xl border border-[#D8D2C7] px-5 py-3 text-sm text-[#343B35] hover:bg-white"
              >
                Cancel
              </button>

              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center justify-center gap-2 rounded-xl bg-red-700 px-5 py-3 text-sm text-white hover:bg-red-800 disabled:opacity-50"
              >
                {deleting && (
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                  />
                )}
                Delete task
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
