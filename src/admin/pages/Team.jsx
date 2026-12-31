
import { useEffect, useMemo, useState } from 'react'
import {
  Users,
  UserPlus,
  Search,
  Mail,
  Phone,
  BriefcaseBusiness,
  CalendarDays,
  Pencil,
  Trash2,
  X,
  Check,
  ListTodo,
  LoaderCircle,
  UserRound,
  AlertCircle,
} from 'lucide-react'

import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import {
  subscribeToTeamMembers,
  addTeamMember,
  updateTeamMember,
  deleteTeamMember,
} from '../services/teamService'

import { subscribeToTasks } from '../services/taskService'

const initialForm = {
  name: '',
  email: '',
  phone: '',
  role: '',
  department: '',
  joiningDate: '',
  status: 'Active',
  notes: '',
}

const departments = [
  'Photography',
  'Videography',
  'Editing',
  'Operations',
  'Marketing',
  'Administration',
  'Other',
]

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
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


function getTaskCounts(tasks, member) {
  const memberName = member.name?.trim().toLowerCase()

  const assignedTasks = tasks.filter((task) => {
    // Use the permanent team member ID for new assignments.
    if (task.assigneeId) {
      return task.assigneeId === member.id
    }

    // Legacy fallback for tasks created before team linking.
    const assignee = task.assignee?.trim().toLowerCase()

    return assignee && assignee === memberName
  })

  return {
    total: assignedTasks.length,
    active: assignedTasks.filter(
      (task) => task.status !== 'Completed',
    ).length,
    completed: assignedTasks.filter(
      (task) => task.status === 'Completed',
    ).length,
  }
}


function Modal({ title, subtitle, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#171a18]/65 p-4 backdrop-blur-sm">
      <div
        className={`max-h-[90vh] w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} overflow-y-auto rounded-2xl border border-[#e9e3d8] bg-[#faf9f6] shadow-2xl`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#e9e3d8] bg-[#faf9f6] px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-[#252923]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-sm text-[#89877f]">{subtitle}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-[#77766f] transition hover:bg-[#eeeae2] hover:text-[#252923]"
            aria-label="Close modal"
          >
            <X size={19} />
          </button>
        </div>

        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#77766f]">
        {label}
      </span>
      {children}
    </label>
  )
}

const inputClass =
  'w-full rounded-xl border border-[#e5e0d7] bg-white px-4 py-3 text-sm text-[#292d27] outline-none transition placeholder:text-[#aaa69d] focus:border-[#a58b69] focus:ring-2 focus:ring-[#a58b69]/10'

function TeamMemberModal({ member, onClose, onSave, saving }) {
  const [form, setForm] = useState(member || initialForm)
  const [error, setError] = useState('')

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    try {
      await onSave(form)
      onClose()
    } catch (err) {
      setError(err.message || 'Unable to save team member.')
    }
  }

  return (
    <Modal
      title={member ? 'Edit team member' : 'Add team member'}
      subtitle="Manage the details of your Kiranark team."
      onClose={onClose}
      wide
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Full name *">
            <input
              className={inputClass}
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Enter full name"
              required
            />
          </Field>

          <Field label="Role *">
            <input
              className={inputClass}
              name="role"
              value={form.role}
              onChange={handleChange}
              placeholder="e.g. Lead Photographer"
              required
            />
          </Field>

          <Field label="Email address">
            <input
              className={inputClass}
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="name@example.com"
            />
          </Field>

          <Field label="Phone number">
            <input
              className={inputClass}
              type="tel"
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="Contact number"
            />
          </Field>

          <Field label="Department">
            <select
              className={inputClass}
              name="department"
              value={form.department}
              onChange={handleChange}
            >
              <option value="">Select department</option>
              {departments.map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Joining date">
            <input
              className={inputClass}
              type="date"
              name="joiningDate"
              value={form.joiningDate}
              onChange={handleChange}
            />
          </Field>

          <Field label="Status">
            <select
              className={inputClass}
              name="status"
              value={form.status}
              onChange={handleChange}
            >
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </Field>
        </div>

        <Field label="Notes">
          <textarea
            className={`${inputClass} min-h-24 resize-y`}
            name="notes"
            value={form.notes}
            onChange={handleChange}
            placeholder="Additional information about this team member..."
          />
        </Field>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-[#e9e3d8] pt-5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#ded8cd] px-5 py-3 text-sm font-medium text-[#68675f] transition hover:bg-[#f0ede7]"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#343b35] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#252c26] disabled:opacity-60"
          >
            {saving && <LoaderCircle size={16} className="animate-spin" />}
            {member ? 'Save changes' : 'Add team member'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function MemberCard({ member, tasks, onEdit, onDelete }) {
  const counts = getTaskCounts(tasks, member)

  return (
    <div className="group rounded-2xl border border-[#e9e3d8] bg-white p-5 transition duration-300 hover:-translate-y-1 hover:border-[#cdbb9f] hover:shadow-lg hover:shadow-[#3b3328]/5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#eee8de] text-sm font-semibold tracking-wide text-[#725d43]">
            {getInitials(member.name)}
          </div>

          <div className="min-w-0">
            <h3 className="truncate font-semibold text-[#292d27]">
              {member.name}
            </h3>
            <p className="mt-0.5 truncate text-xs text-[#89877f]">
              {member.role}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <span
            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
              member.status === 'Active'
                ? 'bg-[#e9f2e9] text-[#4f7853]'
                : 'bg-[#f1eee9] text-[#888176]'
            }`}
          >
            {member.status || 'Active'}
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => onEdit(member)}
              className="rounded-lg p-2 text-[#88857d] transition hover:bg-[#f4f1eb] hover:text-[#343b35]"
              title="Edit member"
            >
              <Pencil size={15} />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-3 border-t border-[#f0ede7] pt-4">
        {member.email && (
          <div className="flex min-w-0 items-center gap-2 text-xs text-[#77766f]">
            <Mail size={14} className="shrink-0 text-[#a58b69]" />
            <span className="truncate">{member.email}</span>
          </div>
        )}

        {member.phone && (
          <div className="flex items-center gap-2 text-xs text-[#77766f]">
            <Phone size={14} className="shrink-0 text-[#a58b69]" />
            <span>{member.phone}</span>
          </div>
        )}

        <div className="flex items-center gap-2 text-xs text-[#77766f]">
          <BriefcaseBusiness size={14} className="shrink-0 text-[#a58b69]" />
          <span>{member.department || 'Department not assigned'}</span>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#77766f]">
          <CalendarDays size={14} className="shrink-0 text-[#a58b69]" />
          <span>Joined {formatDate(member.joiningDate)}</span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 divide-x divide-[#eeeae2] rounded-xl bg-[#f8f6f1] py-3">
        <div className="text-center">
          <p className="text-lg font-semibold text-[#343b35]">
            {counts.total}
          </p>
          <p className="mt-0.5 text-[10px] text-[#89877f]">Assigned</p>
        </div>

        <div className="text-center">
          <p className="text-lg font-semibold text-[#a58b69]">
            {counts.active}
          </p>
          <p className="mt-0.5 text-[10px] text-[#89877f]">Open</p>
        </div>

        <div className="text-center">
          <p className="text-lg font-semibold text-[#628066]">
            {counts.completed}
          </p>
          <p className="mt-0.5 text-[10px] text-[#89877f]">Completed</p>
        </div>
      </div>

      {member.notes && (
        <p className="mt-4 line-clamp-2 text-xs leading-relaxed text-[#89877f]">
          {member.notes}
        </p>
      )}

      <div className="mt-4 flex justify-end border-t border-[#f0ede7] pt-3">
        <button
          type="button"
          onClick={() => onDelete(member)}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#a36d64] transition hover:bg-[#fbf0ed]"
        >
          <Trash2 size={13} />
          Remove member
        </button>
      </div>
    </div>
  )
}

export default function Team() {
  const [members, setMembers] = useState([])
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [departmentFilter, setDepartmentFilter] = useState('All')
  const [showModal, setShowModal] = useState(false)
  const [editingMember, setEditingMember] = useState(null)
  const [deletingMember, setDeletingMember] = useState(null)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    let memberLoaded = false
    let taskLoaded = false

    const finishLoading = () => {
      if (memberLoaded && taskLoaded) setLoading(false)
    }

    const unsubscribeMembers = subscribeToTeamMembers(
      (data) => {
        setMembers(data)
        memberLoaded = true
        finishLoading()
      },
      (err) => {
        setError(err.message || 'Unable to load team members.')
        memberLoaded = true
        finishLoading()
      },
    )

    const unsubscribeTasks = subscribeToTasks(
      (data) => {
        setTasks(data)
        taskLoaded = true
        finishLoading()
      },
      () => {
        taskLoaded = true
        finishLoading()
      },
    )

    return () => {
      unsubscribeMembers()
      unsubscribeTasks()
    }
  }, [])

  const filteredMembers = useMemo(() => {
    return members.filter((member) => {
      const searchValue = search.trim().toLowerCase()

      const matchesSearch =
        !searchValue ||
        [
          member.name,
          member.email,
          member.phone,
          member.role,
          member.department,
        ].some((value) => value?.toLowerCase().includes(searchValue))

      const matchesStatus =
        statusFilter === 'All' || (member.status || 'Active') === statusFilter

      const matchesDepartment =
        departmentFilter === 'All' ||
        member.department === departmentFilter

      return matchesSearch && matchesStatus && matchesDepartment
    })
  }, [members, search, statusFilter, departmentFilter])

  const pagination = usePagination(
    filteredMembers,
    `${search}|${statusFilter}|${departmentFilter}`,
  )

  const activeCount = members.filter(
    (member) => (member.status || 'Active') === 'Active',
  ).length

  const inactiveCount = members.length - activeCount

 const totalAssignedTasks = tasks.filter(
  (task) => task.assigneeId || task.assignee?.trim(),
).length

  async function handleSave(form) {
    setSaving(true)

    try {
      if (editingMember) {
        await updateTeamMember(editingMember.id, form)
        setToast('Team member updated successfully.')
      } else {
        await addTeamMember(form)
        setToast('Team member added successfully.')
      }

      setShowModal(false)
      setEditingMember(null)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deletingMember) return

    try {
      await deleteTeamMember(deletingMember.id)
      setDeletingMember(null)
      setToast('Team member removed.')
    } catch (err) {
      setError(err.message || 'Unable to delete team member.')
    }
  }

  function openAddModal() {
    setEditingMember(null)
    setShowModal(true)
  }

  function openEditModal(member) {
    setEditingMember(member)
    setShowModal(true)
  }

  useEffect(() => {
    if (!toast) return

    const timeout = setTimeout(() => setToast(''), 3000)
    return () => clearTimeout(timeout)
  }, [toast])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <LoaderCircle className="mx-auto animate-spin text-[#a58b69]" size={30} />
          <p className="mt-3 text-sm text-[#89877f]">Loading team...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen space-y-7 bg-[#f7f6f2] p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#a58b69]">
            <Users size={14} />
            Studio operations
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[#292d27] sm:text-3xl">
            Team management
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#89877f]">
            Your people, their roles and the work that brings every
            celebration to life.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#343b35] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#252c26]"
        >
          <UserPlus size={17} />
          Add team member
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => setError('')} aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#e9e3d8] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#89877f]">Total members</span>
            <Users size={17} className="text-[#a58b69]" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-[#292d27]">
            {members.length}
          </p>
          <p className="mt-1 text-[11px] text-[#aaa69d]">Registered team</p>
        </div>

        <div className="rounded-2xl border border-[#e9e3d8] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#89877f]">Active members</span>
            <Check size={17} className="text-[#628066]" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-[#628066]">
            {activeCount}
          </p>
          <p className="mt-1 text-[11px] text-[#aaa69d]">Currently active</p>
        </div>

        <div className="rounded-2xl border border-[#e9e3d8] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#89877f]">Inactive members</span>
            <UserRound size={17} className="text-[#89877f]" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-[#77766f]">
            {inactiveCount}
          </p>
          <p className="mt-1 text-[11px] text-[#aaa69d]">Not currently active</p>
        </div>

        <div className="rounded-2xl border border-[#e9e3d8] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#89877f]">Assigned tasks</span>
            <ListTodo size={17} className="text-[#a58b69]" />
          </div>
          <p className="mt-3 text-2xl font-semibold text-[#292d27]">
            {totalAssignedTasks}
          </p>
          <p className="mt-1 text-[11px] text-[#aaa69d]">Across the studio</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#e9e3d8] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#aaa69d]"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, role, email or phone..."
              className="w-full rounded-xl border border-[#e9e3d8] bg-[#faf9f6] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#a58b69]"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-xl border border-[#e9e3d8] bg-[#faf9f6] px-4 py-3 text-sm text-[#68675f] outline-none focus:border-[#a58b69]"
            >
              <option value="All">All statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>

            <select
              value={departmentFilter}
              onChange={(event) => setDepartmentFilter(event.target.value)}
              className="rounded-xl border border-[#e9e3d8] bg-[#faf9f6] px-4 py-3 text-sm text-[#68675f] outline-none focus:border-[#a58b69]"
            >
              <option value="All">All departments</option>
              {departments.map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-[#98958c]">
          <span>
            {filteredMembers.length} matching members
          </span>
          {(search || statusFilter !== 'All' || departmentFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setStatusFilter('All')
                setDepartmentFilter('All')
              }}
              className="font-medium text-[#8a7254] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {filteredMembers.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {pagination.pageItems.map((member) => (
            <MemberCard
              key={member.id}
              member={member}
              tasks={tasks}
              onEdit={openEditModal}
              onDelete={setDeletingMember}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#dcd5c9] bg-white px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f1ede5] text-[#a58b69]">
            <Users size={25} />
          </div>

          <h3 className="mt-4 font-semibold text-[#343b35]">
            {members.length === 0
              ? 'Build your studio team'
              : 'No matching team members'}
          </h3>

          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#89877f]">
            {members.length === 0
              ? 'Add your photographers, editors and coordinators to manage your studio in one place.'
              : 'Try changing your search or filters to find a team member.'}
          </p>

          {members.length === 0 && (
            <button
              type="button"
              onClick={openAddModal}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#343b35] px-5 py-3 text-sm font-semibold text-white hover:bg-[#252c26]"
            >
              <UserPlus size={16} />
              Add your first member
            </button>
          )}
        </div>
      )}

      {filteredMembers.length > 0 && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          start={pagination.start}
          end={pagination.end}
          onPageChange={pagination.setPage}
          label="members"
          className="mt-4 border border-[#dcd5c9] bg-white"
        />
      )}

      {showModal && (
        <TeamMemberModal
          key={editingMember?.id || 'new'}
          member={editingMember}
          onClose={() => {
            setShowModal(false)
            setEditingMember(null)
          }}
          onSave={handleSave}
          saving={saving}
        />
      )}

      {deletingMember && (
        <Modal
          title="Remove team member?"
          subtitle="This action cannot be undone."
          onClose={() => setDeletingMember(null)}
        >
          <div className="flex items-start gap-3 rounded-xl bg-[#f3f0e9] p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#a36d64]">
              <Trash2 size={18} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#343b35]">
                {deletingMember.name}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#89877f]">
                Their team profile will be deleted. Existing tasks will not
                be deleted, but their assignee names may remain on those tasks.
              </p>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setDeletingMember(null)}
              className="rounded-xl border border-[#ded8cd] px-5 py-3 text-sm font-medium text-[#68675f] hover:bg-[#f0ede7]"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleDelete}
              className="rounded-xl bg-[#a65e54] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#8f4d44]"
            >
              Remove member
            </button>
          </div>
        </Modal>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 z-[120] flex items-center gap-2 rounded-xl bg-[#343b35] px-5 py-3 text-sm font-medium text-white shadow-xl">
          <Check size={16} className="text-[#c6d8bd]" />
          {toast}
        </div>
      )}
    </div>
  )
}
