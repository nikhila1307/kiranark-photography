
import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  BriefcaseBusiness,
  Camera,
  Images,
  Receipt,
  Clock,
  CheckCircle2,
  RefreshCw,
  Printer,
  LoaderCircle,
  Filter,
  ArrowDownRight,
} from 'lucide-react'

import { subscribeToBookings } from '../services/bookingService'
import { subscribeToPayments } from '../services/paymentService'
import { subscribeToExpenses } from '../services/expenseService'
import { subscribeToEnquiries } from '../services/enquiryService'
import { subscribeToProjects } from '../services/projectService'
import { subscribeToAlbums } from '../services/albumService'
import { subscribeToTasks } from '../services/taskService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'

const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const today = new Date()

function toDateInputValue(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function getStartOfYear() {
  return toDateInputValue(new Date(today.getFullYear(), 0, 1))
}

function formatCurrency(value) {
  return currencyFormatter.format(Number(value) || 0)
}

function getAmount(value) {
  const amount = Number(value ?? 0)
  return Number.isFinite(amount) ? amount : 0
}

function getDate(value) {
  if (!value) return null

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value
  }

  if (value?.toDate) {
    const date = value.toDate()
    return Number.isNaN(date.getTime()) ? null : date
  }

  if (typeof value === 'string') {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)

    if (match) {
      const date = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        12,
      )

      return Number.isNaN(date.getTime()) ? null : date
    }

    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? null : date
  }

  return null
}

function isWithinRange(value, startDate, endDate) {
  const date = getDate(value)

  if (!date) return false

  const start = getDate(startDate)
  const end = getDate(endDate)

  if (start) start.setHours(0, 0, 0, 0)
  if (end) end.setHours(23, 59, 59, 999)

  return (!start || date >= start) && (!end || date <= end)
}

function isCancelled(booking) {
  const status = String(
    booking.bookingStatus || booking.status || '',
  ).trim().toLowerCase()

  return ['cancelled', 'canceled'].includes(status)
}

function getStatus(value) {
  return String(value || 'Not specified').trim()
}

function formatDate(value) {
  const date = getDate(value)

  if (!date) return 'Date unavailable'

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function getPercentage(value, total) {
  return total > 0 ? Math.min((value / total) * 100, 100) : 0
}

function StatCard({
  title,
  value,
  description,
  icon: Icon,
  tone = 'bronze',
  isCurrency = true,
}) {
  const tones = {
    bronze: 'bg-[#A58B69]/10 text-[#A58B69]',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    blue: 'bg-blue-50 text-blue-700',
    red: 'bg-red-50 text-red-700',
    slate: 'bg-slate-100 text-slate-600',
  }

  return (
    <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-[#777B73]">{title}</p>

        <div className={`rounded-xl p-2.5 ${tones[tone] || tones.bronze}`}>
          <Icon size={19} strokeWidth={1.7} />
        </div>
      </div>

      <h3 className="mt-5 break-words text-2xl font-semibold tracking-tight text-[#252A25]">
        {isCurrency ? formatCurrency(value) : value}
      </h3>

      <p className="mt-2 text-xs text-[#92968F]">{description}</p>
    </div>
  )
}

function SectionHeading({ title, subtitle, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="font-serif text-xl text-[#252A25]">{title}</h2>

        {subtitle && (
          <p className="mt-1 text-xs text-[#92968F]">{subtitle}</p>
        )}
      </div>

      {action}
    </div>
  )
}

function EmptyState({ message }) {
  return (
    <div className="flex min-h-[130px] flex-col items-center justify-center text-center">
      <div className="mb-3 rounded-full bg-[#F3F0E8] p-3">
        <BarChart3 size={21} className="text-[#A58B69]" />
      </div>

      <p className="text-sm text-[#92968F]">{message}</p>
    </div>
  )
}

function ProgressRow({ label, value, total, color = 'bg-[#A58B69]' }) {
  const percentage = getPercentage(value, total)

  return (
    <div className="mb-5 last:mb-0">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-sm text-[#555B53]">{label}</span>

        <span className="text-xs font-medium text-[#454A43]">
          {value} <span className="text-[#A0A39D]">/ {total}</span>
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-[#F0EEE9]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      <p className="mt-1 text-right text-[10px] text-[#A0A39D]">
        {percentage.toFixed(1)}%
      </p>
    </div>
  )
}

function AmountBreakdown({ items, total, emptyMessage }) {
  if (!items.length) return <EmptyState message={emptyMessage} />

  return (
    <div className="space-y-5">
      {items.map((item, index) => {
        const colors = [
          'bg-[#A58B69]',
          'bg-[#69766A]',
          'bg-[#9BA69A]',
          'bg-[#C4B9A6]',
          'bg-[#8D948B]',
        ]

        const percentage = getPercentage(item.amount, total)

        return (
          <div key={item.name}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-sm text-[#555B53]">{item.name}</span>

              <span className="text-sm font-medium text-[#252A25]">
                {formatCurrency(item.amount)}
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-[#F0EEE9]">
              <div
                className={`h-full rounded-full ${colors[index % colors.length]}`}
                style={{ width: `${percentage}%` }}
              />
            </div>

            <p className="mt-1 text-right text-[10px] text-[#A0A39D]">
              {percentage.toFixed(1)}%
            </p>
          </div>
        )
      })}
    </div>
  )
}

function MonthlyBars({ items, valueKey, color, emptyMessage }) {
  const maxValue = Math.max(...items.map((item) => item[valueKey]), 1)

  if (!items.length) return <EmptyState message={emptyMessage} />

  return (
    <div className="flex h-[210px] items-end gap-2 sm:gap-3">
      {items.map((item) => {
        const value = item[valueKey]
        const height = value > 0 ? Math.max((value / maxValue) * 100, 3) : 0

        return (
          <div
            key={item.label}
            className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end"
          >
            <div className="relative mb-2 w-full flex-1">
              <div className="absolute inset-x-0 bottom-0 flex h-full items-end justify-center">
                <div
                  title={`${item.label}: ${formatCurrency(value)}`}
                  className={`w-full max-w-[38px] rounded-t-md transition-all duration-300 ${color}`}
                  style={{ height: `${height}%` }}
                />
              </div>
            </div>

            <span className="text-[10px] text-[#92968F] sm:text-xs">
              {item.label}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function Reports() {
  const [bookings, setBookings] = useState([])
  const [payments, setPayments] = useState([])
  const [expenses, setExpenses] = useState([])
  const [enquiries, setEnquiries] = useState([])
  const [projects, setProjects] = useState([])
  const [albums, setAlbums] = useState([])
  const [tasks, setTasks] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [startDate, setStartDate] = useState(getStartOfYear)
  const [endDate, setEndDate] = useState(toDateInputValue(today))

  useEffect(() => {
    let active = true
    const loaded = {
      bookings: false,
      payments: false,
      expenses: false,
      enquiries: false,
      projects: false,
      albums: false,
      tasks: false,
    }

    const markLoaded = (key) => {
      loaded[key] = true

      if (active && Object.values(loaded).every(Boolean)) {
        setLoading(false)
      }
    }

    const handleError = (label) => (err) => {
      console.error(`${label} subscription error:`, err)

      if (active) {
        setError(`Unable to load ${label.toLowerCase()} information. Please check your connection and try again.`)
        setLoading(false)
      }
    }

    const unsubscribers = [
      subscribeToBookings(
        (data) => {
          if (!active) return
          setBookings(data)
          markLoaded('bookings')
        },
        handleError('Bookings'),
      ),
      subscribeToPayments(
        (data) => {
          if (!active) return
          setPayments(data)
          markLoaded('payments')
        },
        handleError('Payments'),
      ),
      subscribeToExpenses(
        (data) => {
          if (!active) return
          setExpenses(data)
          markLoaded('expenses')
        },
        handleError('Expenses'),
      ),
      subscribeToEnquiries(
        (data) => {
          if (!active) return
          setEnquiries(data)
          markLoaded('enquiries')
        },
        handleError('Enquiries'),
      ),
      subscribeToProjects(
        (data) => {
          if (!active) return
          setProjects(data)
          markLoaded('projects')
        },
        handleError('Projects'),
      ),
      subscribeToAlbums(
        (data) => {
          if (!active) return
          setAlbums(data)
          markLoaded('albums')
        },
        handleError('Albums'),
      ),
      subscribeToTasks(
        (data) => {
          if (!active) return
          setTasks(data)
          markLoaded('tasks')
        },
        handleError('Tasks'),
      ),
    ]

    return () => {
      active = false
      unsubscribers.forEach((unsubscribe) => {
        if (typeof unsubscribe === 'function') unsubscribe()
      })
    }
  }, [])

  const dateRangeValid = !startDate || !endDate || startDate <= endDate

  const report = useMemo(() => {
    const activeBookings = bookings.filter((booking) => !isCancelled(booking))
    const bookingMap = new Map(
      activeBookings.map((booking) => [booking.id, booking]),
    )

    const periodBookings = activeBookings.filter((booking) =>
      isWithinRange(booking.eventDate, startDate, endDate),
    )

    const validPayments = payments.filter((payment) =>
      payment.bookingId && bookingMap.has(payment.bookingId),
    )

    const periodPayments = validPayments.filter((payment) =>
      isWithinRange(payment.paymentDate, startDate, endDate),
    )

    const periodExpenses = expenses.filter((expense) =>
      isWithinRange(expense.expenseDate, startDate, endDate),
    )

    const periodEnquiries = enquiries.filter((enquiry) =>
      isWithinRange(enquiry.createdAt, startDate, endDate),
    )

    const periodProjects = projects.filter((project) =>
      isWithinRange(project.eventDate || project.createdAt, startDate, endDate),
    )

    const periodAlbums = albums.filter((album) =>
      isWithinRange(album.startDate || album.createdAt, startDate, endDate),
    )

    const paidByBooking = new Map()

    validPayments.forEach((payment) => {
      paidByBooking.set(
        payment.bookingId,
        (paidByBooking.get(payment.bookingId) || 0) + getAmount(payment.amount),
      )
    })

    const bookingValue = periodBookings.reduce(
      (sum, booking) => sum + getAmount(booking.totalAmount),
      0,
    )

    const collected = periodPayments.reduce(
      (sum, payment) => sum + getAmount(payment.amount),
      0,
    )

    const expensesTotal = periodExpenses.reduce(
      (sum, expense) => sum + getAmount(expense.amount),
      0,
    )

    const outstanding = periodBookings.reduce((sum, booking) => {
      const paid = paidByBooking.get(booking.id) || 0

      return sum + Math.max(0, getAmount(booking.totalAmount) - paid)
    }, 0)

    const convertedEnquiries = periodEnquiries.filter(
      (enquiry) =>
        Boolean(enquiry.convertedToClientId) ||
        getStatus(enquiry.status).toLowerCase() === 'converted',
    ).length

    const statusBreakdown = Object.entries(
      periodEnquiries.reduce((result, enquiry) => {
        const status = getStatus(enquiry.status)
        result[status] = (result[status] || 0) + 1
        return result
      }, {}),
    )
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)

    const groupAmounts = (items, getLabel, getValue) => {
      const grouped = {}

      items.forEach((item) => {
        const label = getLabel(item)
        grouped[label] = (grouped[label] || 0) + getValue(item)
      })

      return Object.entries(grouped)
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount)
    }

    const expenseCategories = groupAmounts(
      periodExpenses,
      (expense) => getStatus(expense.category),
      (expense) => getAmount(expense.amount),
    )

    const eventTypes = groupAmounts(
      periodBookings,
      (booking) => getStatus(booking.eventType || 'Other Events'),
      (booking) => getAmount(booking.totalAmount),
    )

    const paymentMethods = groupAmounts(
      periodPayments,
      (payment) => getStatus(payment.method || 'Unspecified'),
      (payment) => getAmount(payment.amount),
    )

    const monthMap = new Map()

    const addMonthlyValue = (dateValue, key, amount) => {
      const date = getDate(dateValue)
      if (!date) return

      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

      if (!monthMap.has(monthKey)) {
        monthMap.set(monthKey, {
          key: monthKey,
          label: date.toLocaleDateString('en-IN', { month: 'short' }),
          bookingValue: 0,
          collections: 0,
          expenses: 0,
        })
      }

      monthMap.get(monthKey)[key] += amount
    }

    periodBookings.forEach((booking) =>
      addMonthlyValue(booking.eventDate, 'bookingValue', getAmount(booking.totalAmount)),
    )

    periodPayments.forEach((payment) =>
      addMonthlyValue(payment.paymentDate, 'collections', getAmount(payment.amount)),
    )

    periodExpenses.forEach((expense) =>
      addMonthlyValue(expense.expenseDate, 'expenses', getAmount(expense.amount)),
    )

    const monthly = [...monthMap.values()].sort((a, b) =>
      a.key.localeCompare(b.key),
    )

    const projectStatuses = Object.entries(
      projects.reduce((result, project) => {
        const status = getStatus(project.projectStatus)
        result[status] = (result[status] || 0) + 1
        return result
      }, {}),
    )
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)

    const albumStatuses = Object.entries(
      albums.reduce((result, album) => {
        const status = getStatus(album.albumStatus)
        result[status] = (result[status] || 0) + 1
        return result
      }, {}),
    )
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)

    const taskStatuses = Object.entries(
      tasks.reduce((result, task) => {
        const status = getStatus(task.status)
        result[status] = (result[status] || 0) + 1
        return result
      }, {}),
    )
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)

    const completedProjects = projects.filter(
      (project) => getStatus(project.projectStatus).toLowerCase() === 'delivered',
    ).length

    const deliveredAlbums = albums.filter(
      (album) => getStatus(album.albumStatus).toLowerCase() === 'delivered',
    ).length

    const completedTasks = tasks.filter(
      (task) => getStatus(task.status).toLowerCase() === 'completed',
    ).length

    const recentPayments = [...periodPayments]
      .sort((a, b) =>
        (getDate(b.paymentDate)?.getTime() || 0) -
        (getDate(a.paymentDate)?.getTime() || 0),
      )

    const recentExpenses = [...periodExpenses]
      .sort((a, b) =>
        (getDate(b.expenseDate)?.getTime() || 0) -
        (getDate(a.expenseDate)?.getTime() || 0),
      )

    return {
      periodBookings,
      periodPayments,
      periodExpenses,
      periodEnquiries,
      periodProjects,
      periodAlbums,
      bookingValue,
      collected,
      expensesTotal,
      outstanding,
      netPosition: collected - expensesTotal,
      convertedEnquiries,
      conversionRate: periodEnquiries.length
        ? (convertedEnquiries / periodEnquiries.length) * 100
        : 0,
      statusBreakdown,
      expenseCategories,
      eventTypes,
      paymentMethods,
      monthly,
      projectStatuses,
      albumStatuses,
      taskStatuses,
      completedProjects,
      deliveredAlbums,
      completedTasks,
      recentPayments,
      recentExpenses,
    }
  }, [
    bookings,
    payments,
    expenses,
    enquiries,
    projects,
    albums,
    tasks,
    startDate,
    endDate,
  ])

  const paymentPagination = usePagination(
    report.recentPayments,
    `${startDate}|${endDate}`,
  )
  const expensePagination = usePagination(
    report.recentExpenses,
    `${startDate}|${endDate}`,
  )

  const handlePreset = (preset) => {
    const now = new Date()
    const end = toDateInputValue(now)
    let start

    if (preset === 'month') {
      start = toDateInputValue(new Date(now.getFullYear(), now.getMonth(), 1))
    } else if (preset === 'quarter') {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3
      start = toDateInputValue(
        new Date(now.getFullYear(), quarterStartMonth, 1),
      )
    } else if (preset === 'year') {
      start = toDateInputValue(new Date(now.getFullYear(), 0, 1))
    } else {
      start = ''
    }

    setStartDate(start)
    setEndDate(end)
  }

  const handlePrint = () => window.print()

  const isLoading = loading

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <LoaderCircle size={30} className="animate-spin text-[#A58B69]" />
          <p className="text-sm text-[#777B73]">
            Preparing your studio reports...
          </p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <p className="font-medium text-red-700">{error}</p>
        <p className="mt-1 text-sm text-red-600">
          Please refresh the page and try again.
        </p>
      </div>
    )
  }

  if (!dateRangeValid) {
    return (
      <div className="space-y-5">
        <h1 className="font-serif text-3xl text-[#252A25]">
          Reports &amp; Analytics
        </h1>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
          The start date must be earlier than or equal to the end date.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-7 pb-10">
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.25em] text-[#A58B69]">
            Studio performance
          </p>

          <h1 className="mt-2 font-serif text-3xl text-[#252A25]">
            Reports &amp; Analytics
          </h1>

          <p className="mt-2 text-sm text-[#858A82]">
            A complete overview of your studio's financial and operational performance.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-2 rounded-xl bg-[#252A25] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#3B433B]"
        >
          <Printer size={16} />
          Print report
        </button>
      </div>

      <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5 print:hidden">
        <div className="mb-4 flex items-center gap-2">
          <Filter size={16} className="text-[#A58B69]" />
          <h2 className="text-sm font-semibold text-[#454A43]">
            Report date range
          </h2>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[160px] flex-1">
            <label className="mb-2 block text-xs text-[#777B73]">
              From
            </label>
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(event) => setStartDate(event.target.value)}
              className="w-full rounded-xl border border-[#E8E5DE] bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#454A43] outline-none focus:border-[#A58B69]"
            />
          </div>

          <div className="min-w-[160px] flex-1">
            <label className="mb-2 block text-xs text-[#777B73]">
              To
            </label>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => setEndDate(event.target.value)}
              className="w-full rounded-xl border border-[#E8E5DE] bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#454A43] outline-none focus:border-[#A58B69]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handlePreset('month')}
              className="rounded-lg border border-[#E8E5DE] px-3 py-2.5 text-xs text-[#777B73] transition hover:border-[#A58B69] hover:text-[#8A765B]"
            >
              This month
            </button>

            <button
              type="button"
              onClick={() => handlePreset('quarter')}
              className="rounded-lg border border-[#E8E5DE] px-3 py-2.5 text-xs text-[#777B73] transition hover:border-[#A58B69] hover:text-[#8A765B]"
            >
              This quarter
            </button>

            <button
              type="button"
              onClick={() => handlePreset('year')}
              className="rounded-lg border border-[#E8E5DE] px-3 py-2.5 text-xs text-[#777B73] transition hover:border-[#A58B69] hover:text-[#8A765B]"
            >
              This year
            </button>

            <button
              type="button"
              onClick={() => handlePreset('all')}
              className="rounded-lg border border-[#E8E5DE] px-3 py-2.5 text-xs text-[#777B73] transition hover:border-[#A58B69] hover:text-[#8A765B]"
            >
              All dates
            </button>
          </div>
        </div>
      </div>

      <div className="hidden border-b border-[#E8E5DE] pb-5 print:block">
        <p className="text-xs uppercase tracking-[0.2em] text-[#A58B69]">
          Kiranark Photography
        </p>
        <h1 className="mt-2 font-serif text-3xl text-[#252A25]">
          Studio Performance Report
        </h1>
        <p className="mt-2 text-sm text-[#777B73]">
          Period: {startDate ? formatDate(startDate) : 'All dates'} – {endDate ? formatDate(endDate) : 'Present'}
        </p>
        <p className="mt-1 text-xs text-[#92968F]">
          Generated on {formatDate(new Date())}
        </p>
      </div>

      <div>
        <SectionHeading
          title="Financial overview"
          subtitle={`${report.periodBookings.length} active bookings and ${report.periodPayments.length} payment transactions in the selected period`}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Booking Value"
            value={report.bookingValue}
            description={`${report.periodBookings.length} bookings by event date`}
            icon={BriefcaseBusiness}
            tone="bronze"
          />

          <StatCard
            title="Collections"
            value={report.collected}
            description={`${report.periodPayments.length} recorded payments`}
            icon={ArrowDownRight}
            tone="green"
          />

          <StatCard
            title="Outstanding"
            value={report.outstanding}
            description="Remaining balance on period bookings"
            icon={Clock}
            tone="amber"
          />

          <StatCard
            title="Total Expenses"
            value={report.expensesTotal}
            description={`${report.periodExpenses.length} expense records`}
            icon={Receipt}
            tone="red"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className={`rounded-2xl border p-5 ${report.netPosition >= 0 ? 'border-emerald-100 bg-emerald-50/60' : 'border-red-100 bg-red-50/60'}`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#777B73]">
                Net cash position
              </p>
              <h3 className={`mt-2 text-2xl font-semibold ${report.netPosition >= 0 ? 'text-emerald-800' : 'text-red-700'}`}>
                {formatCurrency(report.netPosition)}
              </h3>
              <p className="mt-2 text-xs text-[#92968F]">
                Collections minus recorded expenses
              </p>
            </div>
            <div className={`rounded-xl bg-white p-3 ${report.netPosition >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
              {report.netPosition >= 0
                ? <TrendingUp size={22} />
                : <TrendingDown size={22} />}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E5DE] bg-[#F7F5F0] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#777B73]">
                Collection rate
              </p>
              <h3 className="mt-2 text-2xl font-semibold text-[#252A25]">
                {report.bookingValue > 0
                  ? `${((report.collected / report.bookingValue) * 100).toFixed(1)}%`
                  : '0%'}
              </h3>
              <p className="mt-2 text-xs text-[#92968F]">
                Period collections compared with period booking value
              </p>
            </div>
            <div className="rounded-xl bg-white p-3 text-[#A58B69]">
              <TrendingUp size={22} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
          <SectionHeading
            title="Monthly financial trend"
            subtitle="Booking value, collections and expenses"
          />

          {report.monthly.length ? (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-4 text-[11px] text-[#777B73]">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#A58B69]" />
                  Booking value
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  Collections
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-red-400" />
                  Expenses
                </span>
              </div>

              <div>
                <p className="mb-2 text-xs text-[#92968F]">Booking value</p>
                <MonthlyBars
                  items={report.monthly}
                  valueKey="bookingValue"
                  color="bg-[#A58B69]"
                  emptyMessage="No booking values in this period."
                />
              </div>

              <div className="border-t border-[#F0EEE9] pt-4">
                <p className="mb-2 text-xs text-[#92968F]">Collections</p>
                <MonthlyBars
                  items={report.monthly}
                  valueKey="collections"
                  color="bg-emerald-600"
                  emptyMessage="No collections in this period."
                />
              </div>

              <div className="border-t border-[#F0EEE9] pt-4">
                <p className="mb-2 text-xs text-[#92968F]">Expenses</p>
                <MonthlyBars
                  items={report.monthly}
                  valueKey="expenses"
                  color="bg-red-400"
                  emptyMessage="No expenses in this period."
                />
              </div>
            </div>
          ) : (
            <EmptyState message="Financial trends will appear when records are available." />
          )}
        </div>

        <div className="space-y-5">
          <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
            <SectionHeading
              title="Expenses by category"
              subtitle="Where your studio spending goes"
            />

            <AmountBreakdown
              items={report.expenseCategories}
              total={report.expensesTotal}
              emptyMessage="Expense categories will appear here."
            />
          </div>

          <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
            <SectionHeading
              title="Collections by method"
              subtitle="Payment methods used by clients"
            />

            <AmountBreakdown
              items={report.paymentMethods}
              total={report.collected}
              emptyMessage="Payment method breakdown will appear here."
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
          <SectionHeading
            title="Enquiry performance"
            subtitle="Enquiries created during the selected period"
          />

          <div className="mb-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#F7F5F0] p-4">
              <p className="text-xs text-[#858A82]">Total enquiries</p>
              <p className="mt-2 text-2xl font-semibold text-[#252A25]">
                {report.periodEnquiries.length}
              </p>
            </div>

            <div className="rounded-xl bg-emerald-50 p-4">
              <p className="text-xs text-emerald-700">Converted</p>
              <p className="mt-2 text-2xl font-semibold text-emerald-800">
                {report.convertedEnquiries}
              </p>
            </div>
          </div>

          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm text-[#555B53]">Conversion rate</span>
              <span className="text-sm font-semibold text-[#252A25]">
                {report.conversionRate.toFixed(1)}%
              </span>
            </div>

            <div className="h-3 overflow-hidden rounded-full bg-[#F0EEE9]">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${report.conversionRate}%` }}
              />
            </div>
          </div>

          <div className="border-t border-[#F0EEE9] pt-5">
            <p className="mb-4 text-xs font-medium text-[#777B73]">
              Enquiry status distribution
            </p>

            {report.statusBreakdown.length ? (
              <div className="space-y-3">
                {report.statusBreakdown.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-sm text-[#555B53]">{item.name}</span>
                    <span className="rounded-lg bg-[#F5F3EE] px-2.5 py-1 text-xs font-medium text-[#555B53]">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState message="Enquiry status information will appear here." />
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
          <SectionHeading
            title="Booking value by event"
            subtitle="Event categories within the selected period"
          />

          <AmountBreakdown
            items={report.eventTypes}
            total={report.bookingValue}
            emptyMessage="Event breakdown will appear when bookings are added."
          />
        </div>
      </div>

      <div>
        <SectionHeading
          title="Studio operations"
          subtitle="Current workflow status across projects, albums and tasks"
        />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-xl bg-[#A58B69]/10 p-2.5 text-[#A58B69]">
                <Camera size={19} />
              </div>
              <div>
                <h3 className="font-medium text-[#252A25]">Projects</h3>
                <p className="text-xs text-[#92968F]">
                  {projects.length} total projects
                </p>
              </div>
            </div>

            <div className="mb-5 flex items-end justify-between">
              <p className="text-3xl font-semibold text-[#252A25]">
                {report.completedProjects}
              </p>
              <p className="text-xs text-[#92968F]">Delivered</p>
            </div>

            {report.projectStatuses.length ? (
              <div className="space-y-4">
                {report.projectStatuses.map((item) => (
                  <ProgressRow
                    key={item.name}
                    label={item.name}
                    value={item.count}
                    total={projects.length}
                  />
                ))}
              </div>
            ) : (
              <EmptyState message="Project progress will appear here." />
            )}
          </div>

          <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-xl bg-[#A58B69]/10 p-2.5 text-[#A58B69]">
                <Images size={19} />
              </div>
              <div>
                <h3 className="font-medium text-[#252A25]">Albums</h3>
                <p className="text-xs text-[#92968F]">
                  {albums.length} total albums
                </p>
              </div>
            </div>

            <div className="mb-5 flex items-end justify-between">
              <p className="text-3xl font-semibold text-[#252A25]">
                {report.deliveredAlbums}
              </p>
              <p className="text-xs text-[#92968F]">Delivered</p>
            </div>

            {report.albumStatuses.length ? (
              <div className="space-y-4">
                {report.albumStatuses.map((item) => (
                  <ProgressRow
                    key={item.name}
                    label={item.name}
                    value={item.count}
                    total={albums.length}
                  />
                ))}
              </div>
            ) : (
              <EmptyState message="Album progress will appear here." />
            )}
          </div>

          <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-xl bg-[#A58B69]/10 p-2.5 text-[#A58B69]">
                <CheckCircle2 size={19} />
              </div>
              <div>
                <h3 className="font-medium text-[#252A25]">Tasks</h3>
                <p className="text-xs text-[#92968F]">
                  {tasks.length} total tasks
                </p>
              </div>
            </div>

            <div className="mb-5 flex items-end justify-between">
              <p className="text-3xl font-semibold text-[#252A25]">
                {report.completedTasks}
              </p>
              <p className="text-xs text-[#92968F]">Completed</p>
            </div>

            {report.taskStatuses.length ? (
              <div className="space-y-4">
                {report.taskStatuses.map((item) => (
                  <ProgressRow
                    key={item.name}
                    label={item.name}
                    value={item.count}
                    total={tasks.length}
                  />
                ))}
              </div>
            ) : (
              <EmptyState message="Task progress will appear here." />
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-[#E8E5DE] bg-white">
          <div className="border-b border-[#F0EEE9] p-5">
            <SectionHeading
              title="Recent collections"
              subtitle="Latest payments in the selected period"
              action={
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-700">
                  {report.periodPayments.length} records
                </span>
              }
            />
          </div>

          {report.recentPayments.length ? (
            <div className="divide-y divide-[#F0EEE9]">
              {paymentPagination.pageItems.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#343A33]">
                      {payment.clientName || 'Unknown client'}
                    </p>
                    <p className="mt-1 text-xs text-[#92968F]">
                      {formatDate(payment.paymentDate)} · {payment.method || 'Unspecified'}
                    </p>
                  </div>

                  <p className="shrink-0 text-sm font-semibold text-emerald-700">
                    +{formatCurrency(payment.amount)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState message="No collections found for this period." />
          )}

          {report.recentPayments.length > 0 && (
            <Pagination
              page={paymentPagination.page}
              totalPages={paymentPagination.totalPages}
              total={paymentPagination.total}
              start={paymentPagination.start}
              end={paymentPagination.end}
              onPageChange={paymentPagination.setPage}
              label="payments"
              className="print:hidden"
            />
          )}
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E8E5DE] bg-white">
          <div className="border-b border-[#F0EEE9] p-5">
            <SectionHeading
              title="Recent expenses"
              subtitle="Latest recorded studio expenses"
              action={
                <span className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                  {report.periodExpenses.length} records
                </span>
              }
            />
          </div>

          {report.recentExpenses.length ? (
            <div className="divide-y divide-[#F0EEE9]">
              {expensePagination.pageItems.map((expense) => (
                <div
                  key={expense.id}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#343A33]">
                      {expense.title || 'Studio expense'}
                    </p>
                    <p className="mt-1 text-xs text-[#92968F]">
                      {expense.category || 'Uncategorised'} · {formatDate(expense.expenseDate)}
                    </p>
                  </div>

                  <p className="shrink-0 text-sm font-semibold text-red-700">
                    −{formatCurrency(expense.amount)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState message="No expenses found for this period." />
          )}

          {report.recentExpenses.length > 0 && (
            <Pagination
              page={expensePagination.page}
              totalPages={expensePagination.totalPages}
              total={expensePagination.total}
              start={expensePagination.start}
              end={expensePagination.end}
              onPageChange={expensePagination.setPage}
              label="expenses"
              className="print:hidden"
            />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8E5DE] pt-4 text-[11px] text-[#A0A39D] print:hidden">
        <p>
          Reports update automatically from your existing studio records.
        </p>

        <div className="flex items-center gap-1.5">
          <RefreshCw size={12} />
          Live data
        </div>
      </div>

      <div className="hidden border-t border-[#E8E5DE] pt-4 text-[10px] text-[#92968F] print:block">
        Financial calculations are based on recorded bookings, payment transactions and expenses. Net cash position is collections minus recorded expenses.
      </div>
    </div>
  )
}

export default Reports
