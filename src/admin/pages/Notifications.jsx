
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bell,
  CalendarDays,
  Clock,
  AlertCircle,
  CheckCircle2,
  FileText,
  MessageSquare,
  ClipboardList,
  ArrowUpRight,
  RefreshCw,
  LoaderCircle,
  Search,
  X,
  Check,
  History,
  CalendarClock,
  RotateCcw,
} from 'lucide-react'

import { subscribeToEnquiries } from '../services/enquiryService'
import { subscribeToBookings } from '../services/bookingService'
import { subscribeToInvoices } from '../services/invoiceService'
import { subscribeToTasks } from '../services/taskService'
import {
  subscribeToReminderActions,
  updateReminderAction,
  deleteReminderAction,
} from '../services/reminderService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'
import ConfirmDialog from '../components/ConfirmDialog'

const DAY = 24 * 60 * 60 * 1000
const UPCOMING_DAYS = 7

const categories = [
  'All',
  'Enquiries',
  'Bookings',
  'Invoices',
  'Tasks',
]

function getDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function parseDate(value) {
  if (!value) return null

  if (value?.toDate) {
    const date = value.toDate()
    return Number.isNaN(date.getTime()) ? null : date
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }

  if (typeof value === 'string') {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/)

    if (match) {
      return new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
      )
    }
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function startOfDay(date) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  )
}

function dayDifference(date, today) {
  return Math.round(
    (startOfDay(date).getTime() - today.getTime()) / DAY,
  )
}

function formatDate(value) {
  const date = parseDate(value)

  if (!date) return 'Date not specified'

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`
}

function getTiming(date, today) {
  const difference = dayDifference(date, today)

  if (difference < 0) {
    const days = Math.abs(difference)

    return {
      label: days === 1 ? '1 day overdue' : `${days} days overdue`,
      type: 'overdue',
      priority: 'High',
    }
  }

  if (difference === 0) {
    return {
      label: 'Due today',
      type: 'today',
      priority: 'High',
    }
  }

  return {
    label:
      difference === 1
        ? 'Tomorrow'
        : `In ${difference} days`,
    type: 'upcoming',
    priority: difference <= 2 ? 'High' : 'Medium',
  }
}

function createReminder({
  id,
  category,
  title,
  description,
  date,
  href,
  today,
  icon,
}) {
  return {
    id,
    category,
    title,
    description,
    date,
    href,
    icon,
    ...getTiming(date, today),
  }
}

function getReminders({
  enquiries,
  bookings,
  invoices,
  tasks,
}) {
  const today = startOfDay(new Date())
  const endDate = new Date(today.getTime() + UPCOMING_DAYS * DAY)
  const reminders = []

  enquiries.forEach((enquiry) => {
    const status = String(enquiry.status || '').toLowerCase()

    if (['converted', 'lost'].includes(status)) return

    const date = parseDate(enquiry.followUpDate)
    if (!date || startOfDay(date) > endDate) return

    reminders.push(
      createReminder({
        id: `enquiry-${enquiry.id}`,
        category: 'Enquiries',
        title: `Follow up with ${enquiry.name || enquiry.clientName || 'enquiry'}`,
        description:
          enquiry.notes ||
          enquiry.eventType ||
          enquiry.phone ||
          'Follow-up scheduled for this enquiry',
        date,
        href: '/admin/follow-ups',
        today,
        icon: MessageSquare,
      }),
    )
  })

  bookings.forEach((booking) => {
    const status = String(booking.bookingStatus || '').toLowerCase()

    if (['cancelled', 'completed'].includes(status)) return

    const date = parseDate(booking.eventDate)
    if (!date) return

    const difference = dayDifference(date, today)

    if (difference < 0 || difference > UPCOMING_DAYS) return

    reminders.push(
      createReminder({
        id: `booking-${booking.id}`,
        category: 'Bookings',
        title: `${booking.eventType || 'Event'} — ${booking.clientName || 'Client'}`,
        description: [
          booking.venue,
          `Booking status: ${booking.bookingStatus || 'Pending'}`,
        ]
          .filter(Boolean)
          .join(' · '),
        date,
        href: '/admin/calendar',
        today,
        icon: CalendarDays,
      }),
    )
  })

  invoices.forEach((invoice) => {
    const status = String(invoice.invoiceStatus || '').toLowerCase()

    if (['draft', 'paid', 'cancelled'].includes(status)) return

    const balance = Number(
      invoice.balanceAmount ??
      Math.max(
        0,
        Number(invoice.totalAmount || 0) -
        Number(invoice.paidAmount || 0),
      ),
    )

    if (!Number.isFinite(balance) || balance <= 0.009) return

    const date = parseDate(invoice.dueDate)
    if (!date || startOfDay(date) > endDate) return

    reminders.push(
      createReminder({
        id: `invoice-${invoice.id}`,
        category: 'Invoices',
        title: `Invoice ${invoice.invoiceNumber || ''} due`,
        description: `${invoice.clientName || 'Client'} · Balance ${formatCurrency(balance)}`,
        date,
        href: '/admin/invoices',
        today,
        icon: FileText,
      }),
    )
  })

  tasks.forEach((task) => {
    if (String(task.status || '').toLowerCase() === 'completed') return

    const date = parseDate(task.dueDate)
    if (!date || startOfDay(date) > endDate) return

    reminders.push(
      createReminder({
        id: `task-${task.id}`,
        category: 'Tasks',
        title: task.title || 'Untitled task',
        description: [
          task.assignee ? `Assigned to ${task.assignee}` : '',
          task.priority ? `${task.priority} priority` : '',
          task.status || '',
        ]
          .filter(Boolean)
          .join(' · '),
        date,
        href: '/admin/tasks',
        today,
        icon: ClipboardList,
      }),
    )
  })

  return reminders.sort((a, b) => {
    if (a.type === 'overdue' && b.type !== 'overdue') return -1
    if (b.type === 'overdue' && a.type !== 'overdue') return 1

    const priorityOrder = { High: 0, Medium: 1, Low: 2 }

    if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
      return priorityOrder[a.priority] - priorityOrder[b.priority]
    }

    return a.date.getTime() - b.date.getTime()
  })
}

const timingStyles = {
  overdue: 'bg-red-50 text-red-700 border-red-200',
  today: 'bg-amber-50 text-amber-800 border-amber-200',
  upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
}

const iconStyles = {
  overdue: 'bg-red-50 text-red-700',
  today: 'bg-amber-50 text-amber-700',
  upcoming: 'bg-[#F3F0E8] text-[#A58B69]',
}

export default function Notifications() {
  const [enquiries, setEnquiries] = useState([])
  const [bookings, setBookings] = useState([])
  const [invoices, setInvoices] = useState([])
  const [tasks, setTasks] = useState([])
  const [reminderActions, setReminderActions] = useState([])

  const [loaded, setLoaded] = useState({
    enquiries: false,
    bookings: false,
    invoices: false,
    tasks: false,
    actions: false,
  })

  const [errors, setErrors] = useState([])
  const [activeCategory, setActiveCategory] = useState('All')
  const [activeTiming, setActiveTiming] = useState('All')
  const [search, setSearch] = useState('')
  const [activeView, setActiveView] = useState('Active')
  const [actionLoading, setActionLoading] = useState('')
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let mounted = true

    function markLoaded(source) {
      if (!mounted) return

      setLoaded((current) => ({
        ...current,
        [source]: true,
      }))
    }

    function reportError(source, error) {
      if (!mounted) return

      console.error(`${source} notification subscription error:`, error)

      setErrors((current) => [
        ...current.filter((item) => item.source !== source),
        {
          source,
          message: error.message || `Unable to load ${source}.`,
        },
      ])

      markLoaded(source)
    }

    const subscriptions = [
      {
        name: 'enquiries',
        subscribe: () =>
          subscribeToEnquiries(
            (data) => {
              if (!mounted) return
              setEnquiries(data)
              markLoaded('enquiries')
            },
            (error) => reportError('enquiries', error),
          ),
      },
      {
        name: 'bookings',
        subscribe: () =>
          subscribeToBookings(
            (data) => {
              if (!mounted) return
              setBookings(data)
              markLoaded('bookings')
            },
            (error) => reportError('bookings', error),
          ),
      },
      {
        name: 'invoices',
        subscribe: () =>
          subscribeToInvoices(
            (data) => {
              if (!mounted) return
              setInvoices(data)
              markLoaded('invoices')
            },
            (error) => reportError('invoices', error),
          ),
      },
      {
        name: 'tasks',
        subscribe: () =>
          subscribeToTasks(
            (data) => {
              if (!mounted) return
              setTasks(data)
              markLoaded('tasks')
            },
            (error) => reportError('tasks', error),
          ),
      },
      {
        name: 'actions',
        subscribe: () =>
          subscribeToReminderActions(
            (data) => {
              if (!mounted) return
              setReminderActions(data)
              markLoaded('actions')
            },
            (error) => reportError('actions', error),
          ),
      },
    ]

    const unsubscribers = subscriptions.map(({ subscribe }) => subscribe())

    return () => {
      mounted = false

      unsubscribers.forEach((unsubscribe) => {
        if (typeof unsubscribe === 'function') unsubscribe()
      })
    }
  }, [])

  const loading = Object.values(loaded).some((value) => !value)

  const reminders = useMemo(
    () =>
      getReminders({
        enquiries,
        bookings,
        invoices,
        tasks,
      }),
    [enquiries, bookings, invoices, tasks],
  )

  const actionMap = useMemo(
    () => new Map(reminderActions.map((item) => [item.id, item])),
    [reminderActions],
  )

  const todayKey = getDateKey(startOfDay(new Date()))

  const activeReminders = useMemo(
    () =>
      reminders.filter((reminder) => {
        const action = actionMap.get(reminder.id)

        if (action?.status === 'completed') return false

        if (
          action?.snoozedUntil &&
          action.snoozedUntil > todayKey
        ) {
          return false
        }

        return true
      }),
    [reminders, actionMap, todayKey],
  )

  const completedReminders = useMemo(
    () =>
      reminderActions
        .filter((action) => action.status === 'completed')
        .sort((a, b) => {
          const dateA = parseDate(a.completedAt)?.getTime() || 0
          const dateB = parseDate(b.completedAt)?.getTime() || 0
          return dateB - dateA
        }),
    [reminderActions],
  )

  const visibleReminders = useMemo(() => {
    const source =
      activeView === 'Active'
        ? activeReminders
        : completedReminders

    const term = search.trim().toLowerCase()

    return source.filter((reminder) => {
      const matchesCategory =
        activeCategory === 'All' ||
        reminder.category === activeCategory

      const date = parseDate(reminder.date)
      const timing = date
        ? getTiming(date, startOfDay(new Date())).type
        : ''

      const matchesTiming =
        activeView === 'Completed' ||
        activeTiming === 'All' ||
        timing === activeTiming

      const searchable = [
        reminder.title,
        reminder.description,
        reminder.category,
        reminder.priority,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return (
        matchesCategory &&
        matchesTiming &&
        (!term || searchable.includes(term))
      )
    })
  }, [
    activeReminders,
    completedReminders,
    activeView,
    activeCategory,
    activeTiming,
    search,
  ])

  const pagination = usePagination(
    visibleReminders,
    `${activeView}|${activeCategory}|${activeTiming}|${search}`,
  )

  const stats = useMemo(
    () => ({
      total: activeReminders.length,
      overdue: activeReminders.filter(
        (item) => item.type === 'overdue',
      ).length,
      today: activeReminders.filter(
        (item) => item.type === 'today',
      ).length,
      upcoming: activeReminders.filter(
        (item) => item.type === 'upcoming',
      ).length,
    }),
    [activeReminders],
  )

  const hasFilters =
    activeCategory !== 'All' ||
    activeTiming !== 'All' ||
    Boolean(search)

  function clearFilters() {
    setActiveCategory('All')
    setActiveTiming('All')
    setSearch('')
  }

  async function completeReminder(reminder) {
    setActionLoading(reminder.id)

    try {
      await updateReminderAction(reminder.id, {
        status: 'completed',
        title: reminder.title,
        description: reminder.description,
        category: reminder.category,
        date: getDateKey(reminder.date),
        href: reminder.href,
        priority: reminder.priority,
        completedAt: new Date().toISOString(),
        snoozedUntil: null,
      })
    } catch (error) {
      console.error('Unable to complete reminder:', error)
      setActionError('Unable to complete this reminder. Please try again.')
    } finally {
      setActionLoading('')
    }
  }

  async function snoozeReminder(reminder, days) {
    setActionLoading(reminder.id)

    try {
      const snoozeDate = startOfDay(new Date())
      snoozeDate.setDate(snoozeDate.getDate() + days)

      await updateReminderAction(reminder.id, {
        status: 'snoozed',
        snoozedUntil: getDateKey(snoozeDate),
        title: reminder.title,
        description: reminder.description,
        category: reminder.category,
        date: getDateKey(reminder.date),
        href: reminder.href,
        priority: reminder.priority,
      })
    } catch (error) {
      console.error('Unable to snooze reminder:', error)
      setActionError('Unable to snooze this reminder. Please try again.')
    } finally {
      setActionLoading('')
    }
  }

  async function restoreReminder(reminderId) {
    setActionLoading(reminderId)

    try {
      await deleteReminderAction(reminderId)
    } catch (error) {
      console.error('Unable to restore reminder:', error)
      setActionError('Unable to restore this reminder. Please try again.')
    } finally {
      setActionLoading('')
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-[#A58B69]">
            Studio Overview
          </p>

          <h1 className="mt-2 font-serif text-3xl text-[#171A18]">
            Notifications
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#747970]">
            Stay ahead of follow-ups, upcoming events, invoice deadlines
            and studio tasks.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start rounded-xl border border-[#E4DFD4] bg-white px-4 py-2.5 text-xs text-[#747970] sm:self-auto">
          <RefreshCw size={14} className="text-[#A58B69]" />
          Live updates
        </div>
      </div>

      {errors.length > 0 && (
        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-amber-900">
            <AlertCircle size={17} />
            Some reminder sources could not be loaded
          </div>

          {errors.map((error) => (
            <p key={error.source} className="text-xs text-amber-800">
              {error.source}: {error.message}
            </p>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Active reminders',
            value: stats.total,
            icon: Bell,
            style: 'bg-[#343B35] text-[#F3F0E8]',
          },
          {
            label: 'Overdue',
            value: stats.overdue,
            icon: AlertCircle,
            style: 'bg-red-50 text-red-700',
          },
          {
            label: 'Due today',
            value: stats.today,
            icon: Clock,
            style: 'bg-amber-50 text-amber-700',
          },
          {
            label: 'Completed',
            value: completedReminders.length,
            icon: CheckCircle2,
            style: 'bg-emerald-50 text-emerald-700',
          },
        ].map((item) => {
          const Icon = item.icon

          return (
            <div
              key={item.label}
              className="rounded-2xl border border-[#E4DFD4] bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#747970]">{item.label}</p>
                <div className={`rounded-xl p-2.5 ${item.style}`}>
                  <Icon size={18} />
                </div>
              </div>

              <p className="mt-4 font-serif text-3xl text-[#171A18]">
                {item.value}
              </p>
            </div>
          )
        })}
      </div>

      <div className="rounded-2xl border border-[#E4DFD4] bg-white">
        <div className="space-y-5 border-b border-[#EAE6DE] p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-serif text-xl text-[#171A18]">
                Reminder centre
              </h2>

              <p className="mt-1 text-xs text-[#747970]">
                Manage follow-ups, deadlines and studio priorities
              </p>
            </div>

            <span className="text-xs text-[#92978F]">
              {visibleReminders.length} shown
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Active', icon: Bell },
              { label: 'Completed', icon: History },
            ].map((tab) => {
              const Icon = tab.icon

              return (
                <button
                  key={tab.label}
                  onClick={() => setActiveView(tab.label)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium transition ${
                    activeView === tab.label
                      ? 'bg-[#171A18] text-white'
                      : 'bg-[#F3F0E8] text-[#747970] hover:bg-[#EAE6DE]'
                  }`}
                >
                  <Icon size={14} />
                  {tab.label}
                  <span className="opacity-70">
                    {tab.label === 'Active'
                      ? activeReminders.length
                      : completedReminders.length}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => setActiveCategory(category)}
                  className={`rounded-lg px-3 py-2 text-xs transition ${
                    activeCategory === category
                      ? 'bg-[#171A18] text-white'
                      : 'bg-[#F3F0E8] text-[#747970] hover:bg-[#EAE6DE]'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative sm:w-56">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#92978F]"
                />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search reminders..."
                  className="w-full rounded-xl border border-[#E4DFD4] bg-[#FAF9F6] py-2.5 pl-9 pr-4 text-sm outline-none focus:border-[#A58B69]"
                />
              </div>

              {activeView === 'Active' && (
                <select
                  value={activeTiming}
                  onChange={(event) => setActiveTiming(event.target.value)}
                  className="rounded-xl border border-[#E4DFD4] bg-[#FAF9F6] px-3 py-2.5 text-sm outline-none focus:border-[#A58B69]"
                >
                  <option value="All">All dates</option>
                  <option value="overdue">Overdue</option>
                  <option value="today">Due today</option>
                  <option value="upcoming">Upcoming</option>
                </select>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 py-20 text-sm text-[#747970]">
            <LoaderCircle size={21} className="animate-spin text-[#A58B69]" />
            Loading reminders...
          </div>
        ) : visibleReminders.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3F0E8] text-[#A58B69]">
              {hasFilters ? <Search size={25} /> : <CheckCircle2 size={25} />}
            </div>

            <h3 className="mt-4 font-serif text-xl text-[#171A18]">
              {hasFilters
                ? 'No matching reminders'
                : activeView === 'Completed'
                  ? 'No completed reminders yet'
                  : 'All caught up'}
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#747970]">
              {hasFilters
                ? 'Try changing your filters or search terms.'
                : activeView === 'Completed'
                  ? 'Reminders you complete will appear here.'
                  : 'There are no overdue, due today or upcoming reminders at the moment.'}
            </p>

            {hasFilters && (
              <button
                onClick={clearFilters}
                className="mt-5 inline-flex items-center gap-2 text-sm text-[#A58B69] hover:text-[#806746]"
              >
                <X size={15} />
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#F0ECE5]">
            {pagination.pageItems.map((reminder) => {
              const actionBusy = actionLoading === reminder.id
              const Icon =
                reminder.category === 'Enquiries'
                  ? MessageSquare
                  : reminder.category === 'Bookings'
                    ? CalendarDays
                    : reminder.category === 'Invoices'
                      ? FileText
                      : ClipboardList

              const date = parseDate(reminder.date)
              const timing = date
                ? getTiming(date, startOfDay(new Date()))
                : null

              return (
                <div
                  key={reminder.id}
                  className="flex flex-col gap-4 p-5 transition hover:bg-[#FAF9F6] sm:px-6"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                        activeView === 'Completed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : iconStyles[timing?.type || 'upcoming']
                      }`}
                    >
                      {activeView === 'Completed' ? (
                        <CheckCircle2 size={19} />
                      ) : (
                        <Icon size={19} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-medium text-[#171A18]">
                          {reminder.title}
                        </h3>

                        {activeView === 'Completed' ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-medium text-emerald-700">
                            Completed
                          </span>
                        ) : timing ? (
                          <span
                            className={`rounded-full border px-2.5 py-1 text-[10px] font-medium ${timingStyles[timing.type]}`}
                          >
                            {timing.label}
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-1.5 text-sm text-[#747970]">
                        {reminder.description}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#92978F]">
                        <span>{reminder.category}</span>
                        <span>·</span>
                        <span>{formatDate(reminder.date)}</span>

                        {reminder.priority && (
                          <>
                            <span>·</span>
                            <span>{reminder.priority} priority</span>
                          </>
                        )}

                        {reminder.snoozedUntil && (
                          <>
                            <span>·</span>
                            <span>
                              Snoozed until {formatDate(reminder.snoozedUntil)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {activeView === 'Active' ? (
                      <Link
                        to={reminder.href}
                        className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-[#E4DFD4] px-4 py-2.5 text-xs font-medium text-[#343B35] transition hover:border-[#A58B69] hover:bg-[#F3F0E8] sm:self-center"
                      >
                        View details
                        <ArrowUpRight size={14} />
                      </Link>
                    ) : (
                      <button
                        onClick={() => restoreReminder(reminder.id)}
                        disabled={actionBusy}
                        className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-[#E4DFD4] px-4 py-2.5 text-xs font-medium text-[#343B35] transition hover:border-[#A58B69] hover:bg-[#F3F0E8] disabled:opacity-50 sm:self-center"
                      >
                        {actionBusy ? (
                          <LoaderCircle size={14} className="animate-spin" />
                        ) : (
                          <RotateCcw size={14} />
                        )}
                        Restore
                      </button>
                    )}
                  </div>

                  {activeView === 'Active' && (
                    <div className="flex flex-wrap items-center gap-2 pl-0 sm:pl-[60px]">
                      <button
                        onClick={() => completeReminder(reminder)}
                        disabled={actionBusy}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#343B35] px-3 py-2 text-xs font-medium text-white transition hover:bg-[#242B25] disabled:opacity-50"
                      >
                        {actionBusy ? (
                          <LoaderCircle size={13} className="animate-spin" />
                        ) : (
                          <Check size={13} />
                        )}
                        Complete
                      </button>

                      <button
                        onClick={() => snoozeReminder(reminder, 1)}
                        disabled={actionBusy}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#E4DFD4] px-3 py-2 text-xs text-[#747970] transition hover:border-[#A58B69] hover:bg-[#F3F0E8] disabled:opacity-50"
                      >
                        <Clock size={13} />
                        Snooze until tomorrow
                      </button>

                      <button
                        onClick={() => snoozeReminder(reminder, 7)}
                        disabled={actionBusy}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#E4DFD4] px-3 py-2 text-xs text-[#747970] transition hover:border-[#A58B69] hover:bg-[#F3F0E8] disabled:opacity-50"
                      >
                        <CalendarClock size={13} />
                        Snooze one week
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {!loading && visibleReminders.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="reminders"
          />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(actionError)}
        title="Unable to update reminder"
        message={actionError}
        confirmLabel="OK"
        tone="alert"
        onCancel={() => setActionError('')}
        onConfirm={() => setActionError('')}
      />
    </div>
  )
}
