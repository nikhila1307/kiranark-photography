
import { useEffect, useMemo, useState } from 'react'
import {
  Wallet,
  TrendingUp,
  ArrowDownToLine,
  Clock,
  CalendarDays,
  CreditCard,
  RefreshCw,
  ChevronDown,
  BriefcaseBusiness,
  LoaderCircle,
} from 'lucide-react'

import { subscribeToBookings } from '../services/bookingService'
import { subscribeToPayments } from '../services/paymentService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'

const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const monthNames = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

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
    const dateOnlyMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/)

    if (dateOnlyMatch) {
      const date = new Date(
        Number(dateOnlyMatch[1]),
        Number(dateOnlyMatch[2]) - 1,
        Number(dateOnlyMatch[3]),
        12,
      )

      return Number.isNaN(date.getTime()) ? null : date
    }

    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? null : date
  }

  return null
}

function isCancelled(booking) {
  const status = String(
    booking.bookingStatus || booking.status || '',
  )
    .trim()
    .toLowerCase()

  return ['cancelled', 'canceled'].includes(status)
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

function getPaymentType(type) {
  const value = String(type || 'Payment').trim().toLowerCase()

  if (value.includes('advance')) return 'Advance'
  if (value.includes('legacy')) return 'Legacy Advance'
  if (value.includes('final')) return 'Final Payment'

  return 'Payment'
}

function getEventName(eventType) {
  return String(eventType || '').trim() || 'Other Events'
}

function getPaymentMethod(method) {
  return String(method || '').trim() || 'Unspecified'
}

function getBookingFinancials(bookings, payments) {
  const activeBookings = bookings.filter(
    (booking) => !isCancelled(booking),
  )

  const bookingMap = new Map(
    activeBookings.map((booking) => [booking.id, booking]),
  )

  const validPayments = payments.filter(
    (payment) =>
      payment.bookingId &&
      bookingMap.has(payment.bookingId),
  )

  const collected = validPayments.reduce(
    (total, payment) => total + getAmount(payment.amount),
    0,
  )

  const totalRevenue = activeBookings.reduce(
    (total, booking) => total + getAmount(booking.totalAmount),
    0,
  )

  const paidByBooking = new Map()

  validPayments.forEach((payment) => {
    const current = paidByBooking.get(payment.bookingId) || 0

    paidByBooking.set(
      payment.bookingId,
      current + getAmount(payment.amount),
    )
  })

  const outstanding = activeBookings.reduce((total, booking) => {
    const paid = paidByBooking.get(booking.id) || 0

    return total + Math.max(
      0,
      getAmount(booking.totalAmount) - paid,
    )
  }, 0)

  return {
    activeBookings,
    validPayments,
    totalRevenue,
    collected,
    outstanding,
    paidByBooking,
  }
}

function StatCard({
  title,
  amount,
  description,
  icon: Icon,
  iconClass,
  valueClass,
}) {
  return (
    <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-[#777B73]">
          {title}
        </p>

        <div className={`rounded-xl p-2.5 ${iconClass}`}>
          <Icon size={19} strokeWidth={1.7} />
        </div>
      </div>

      <h3 className={`mt-5 text-2xl font-semibold tracking-tight ${valueClass || 'text-[#252A25]'}`}>
        {formatCurrency(amount)}
      </h3>

      <p className="mt-2 text-xs text-[#92968F]">
        {description}
      </p>
    </div>
  )
}

function SectionHeading({ title, subtitle, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="font-serif text-xl text-[#252A25]">
          {title}
        </h2>

        {subtitle && (
          <p className="mt-1 text-xs text-[#92968F]">
            {subtitle}
          </p>
        )}
      </div>

      {action}
    </div>
  )
}

function EmptyState({ message }) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center text-center">
      <div className="mb-3 rounded-full bg-[#F3F0E8] p-3">
        <Wallet size={22} className="text-[#A58B69]" />
      </div>

      <p className="text-sm font-medium text-[#555B53]">
        Nothing to display yet
      </p>

      <p className="mt-1 text-xs text-[#92968F]">
        {message}
      </p>
    </div>
  )
}

function MonthlyChart({ data, title, subtitle, color, selectedYear }) {
  const maxValue = Math.max(
    ...data.map((item) => item.value),
    1,
  )

  return (
    <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
      <SectionHeading
        title={title}
        subtitle={subtitle}
        action={
          <span className="rounded-lg bg-[#F5F3EE] px-3 py-1.5 text-xs text-[#777B73]">
            {selectedYear}
          </span>
        }
      />

      <div className="flex h-[220px] items-end gap-2 sm:gap-3">
        {data.map((item) => {
          const height = item.value > 0
            ? Math.max((item.value / maxValue) * 100, 3)
            : 0

          return (
            <div
              key={item.month}
              className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            >
              <div className="relative mb-2 w-full flex-1">
                <div className="absolute inset-x-0 bottom-0 flex h-full items-end justify-center">
                  <div
                    title={`${item.month}: ${formatCurrency(item.value)}`}
                    className={`w-full max-w-[34px] rounded-t-md transition-all duration-300 ${color}`}
                    style={{ height: `${height}%` }}
                  />
                </div>
              </div>

              <span className="text-[10px] text-[#92968F] sm:text-xs">
                {item.month}
              </span>
            </div>
          )
        })}
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-[#F0EEE9] pt-4">
        <span className="text-xs text-[#92968F]">
          Total for {selectedYear}
        </span>

        <span className="text-sm font-semibold text-[#252A25]">
          {formatCurrency(
            data.reduce((total, item) => total + item.value, 0),
          )}
        </span>
      </div>
    </div>
  )
}

function BreakdownRow({ label, amount, total, color }) {
  const percentage = total > 0
    ? Math.min((amount / total) * 100, 100)
    : 0

  return (
    <div className="mb-5 last:mb-0">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-sm text-[#555B53]">
          {label}
        </span>

        <span className="text-sm font-medium text-[#252A25]">
          {formatCurrency(amount)}
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-[#F0EEE9]">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      <p className="mt-1 text-right text-[10px] text-[#A0A39D]">
        {percentage.toFixed(1)}%
      </p>
    </div>
  )
}

function Revenue() {
  const [bookings, setBookings] = useState([])
  const [payments, setPayments] = useState([])
  const [loadingBookings, setLoadingBookings] = useState(true)
  const [loadingPayments, setLoadingPayments] = useState(true)
  const [error, setError] = useState('')
  const [selectedYear, setSelectedYear] = useState(
    new Date().getFullYear(),
  )

  useEffect(() => {
    const unsubscribeBookings = subscribeToBookings(
      (data) => {
        setBookings(data)
        setLoadingBookings(false)
      },
      (err) => {
        console.error('Bookings subscription error:', err)
        setError('Unable to load booking information.')
        setLoadingBookings(false)
      },
    )

    const unsubscribePayments = subscribeToPayments(
      (data) => {
        setPayments(data)
        setLoadingPayments(false)
      },
      (err) => {
        console.error('Payments subscription error:', err)
        setError('Unable to load payment information.')
        setLoadingPayments(false)
      },
    )

    return () => {
      unsubscribeBookings()
      unsubscribePayments()
    }
  }, [])

  const financials = useMemo(
    () => getBookingFinancials(bookings, payments),
    [bookings, payments],
  )

  const {
    activeBookings,
    validPayments,
    totalRevenue,
    collected,
    outstanding,
    paidByBooking,
  } = financials

  const yearOptions = useMemo(() => {
    const years = new Set([
      new Date().getFullYear(),
      selectedYear,
    ])

    activeBookings.forEach((booking) => {
      const date = getDate(booking.eventDate)

      if (date) years.add(date.getFullYear())
    })

    validPayments.forEach((payment) => {
      const date = getDate(payment.paymentDate)

      if (date) years.add(date.getFullYear())
    })

    return [...years].sort((a, b) => b - a)
  }, [activeBookings, validPayments, selectedYear])

  const monthlyBookingRevenue = useMemo(() => {
    const data = monthNames.map((month) => ({
      month,
      value: 0,
    }))

    activeBookings.forEach((booking) => {
      const date = getDate(booking.eventDate)

      if (!date || date.getFullYear() !== selectedYear) return

      data[date.getMonth()].value += getAmount(booking.totalAmount)
    })

    return data
  }, [activeBookings, selectedYear])

  const monthlyCollections = useMemo(() => {
    const data = monthNames.map((month) => ({
      month,
      value: 0,
    }))

    validPayments.forEach((payment) => {
      const date = getDate(payment.paymentDate)

      if (!date || date.getFullYear() !== selectedYear) return

      data[date.getMonth()].value += getAmount(payment.amount)
    })

    return data
  }, [validPayments, selectedYear])

  const eventBreakdown = useMemo(() => {
    const breakdown = {}

    activeBookings.forEach((booking) => {
      const eventName = getEventName(booking.eventType)

      breakdown[eventName] =
        (breakdown[eventName] || 0) +
        getAmount(booking.totalAmount)
    })

    return Object.entries(breakdown)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
  }, [activeBookings])

  const paymentTypeBreakdown = useMemo(() => {
    const breakdown = {}

    validPayments.forEach((payment) => {
      const type = getPaymentType(payment.type)

      breakdown[type] =
        (breakdown[type] || 0) + getAmount(payment.amount)
    })

    return Object.entries(breakdown)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
  }, [validPayments])

  const recentPayments = useMemo(() => {
    return [...validPayments]
      .sort((a, b) => {
        const dateA = getDate(a.paymentDate)?.getTime() || 0
        const dateB = getDate(b.paymentDate)?.getTime() || 0

        return dateB - dateA
      })
  }, [validPayments])

  const pagination = usePagination(recentPayments, selectedYear)

  const currentMonthCollections = useMemo(() => {
    const now = new Date()

    return validPayments.reduce((total, payment) => {
      const date = getDate(payment.paymentDate)

      if (
        date &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      ) {
        return total + getAmount(payment.amount)
      }

      return total
    }, 0)
  }, [validPayments])

  const currentMonthBookings = useMemo(() => {
    const now = new Date()

    return activeBookings.reduce((total, booking) => {
      const date = getDate(booking.eventDate)

      if (
        date &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear()
      ) {
        return total + getAmount(booking.totalAmount)
      }

      return total
    }, 0)
  }, [activeBookings])

  const unpaidBookings = activeBookings.filter((booking) => {
    const paid = paidByBooking.get(booking.id) || 0

    return getAmount(booking.totalAmount) - paid > 0
  }).length

  const isLoading = loadingBookings || loadingPayments

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <LoaderCircle
            size={30}
            className="animate-spin text-[#A58B69]"
          />

          <p className="text-sm text-[#777B73]">
            Loading revenue information...
          </p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <p className="font-medium text-red-700">
          {error}
        </p>

        <p className="mt-1 text-sm text-red-600">
          Please refresh the page and try again.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-7 pb-10">
      {/* Page header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.25em] text-[#A58B69]">
            Financial overview
          </p>

          <h1 className="mt-2 font-serif text-3xl text-[#252A25]">
            Revenue
          </h1>

          <p className="mt-2 text-sm text-[#858A82]">
            Track your studio's revenue, collections and outstanding balances.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[#E8E5DE] bg-white px-3 py-2.5">
          <CalendarDays size={16} className="text-[#A58B69]" />

          <select
            value={selectedYear}
            onChange={(event) => setSelectedYear(Number(event.target.value))}
            className="bg-transparent text-sm font-medium text-[#454A43] outline-none"
          >
            {yearOptions.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>

          <ChevronDown size={14} className="text-[#92968F]" />
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Booking Value"
          amount={totalRevenue}
          description={`${activeBookings.length} active bookings`}
          icon={BriefcaseBusiness}
          iconClass="bg-[#A58B69]/10 text-[#A58B69]"
        />

        <StatCard
          title="Total Collected"
          amount={collected}
          description={`${validPayments.length} recorded transactions`}
          icon={ArrowDownToLine}
          iconClass="bg-emerald-50 text-emerald-700"
          valueClass="text-emerald-700"
        />

        <StatCard
          title="Outstanding"
          amount={outstanding}
          description={`${unpaidBookings} bookings with pending balances`}
          icon={Clock}
          iconClass="bg-amber-50 text-amber-700"
          valueClass="text-amber-700"
        />

        <StatCard
          title="Collection Rate"
          amount={totalRevenue > 0 ? (collected / totalRevenue) * 100 : 0}
          description="Collected against total booking value"
          icon={TrendingUp}
          iconClass="bg-blue-50 text-blue-700"
          valueClass="text-blue-700"
        />
      </div>

      {/* Collection progress */}
      <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg text-[#252A25]">
              Collection Progress
            </h2>

            <p className="mt-1 text-xs text-[#92968F]">
              How much of your booking value has been collected
            </p>
          </div>

          <span className="text-lg font-semibold text-[#A58B69]">
            {totalRevenue > 0
              ? `${((collected / totalRevenue) * 100).toFixed(1)}%`
              : '0%'}
          </span>
        </div>

        <div className="h-3 overflow-hidden rounded-full bg-[#F0EEE9]">
          <div
            className="h-full rounded-full bg-[#A58B69] transition-all duration-500"
            style={{
              width: `${totalRevenue > 0
                ? Math.min((collected / totalRevenue) * 100, 100)
                : 0}%`,
            }}
          />
        </div>

        <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs">
          <span className="text-emerald-700">
            Collected: {formatCurrency(collected)}
          </span>

          <span className="text-amber-700">
            Remaining: {formatCurrency(outstanding)}
          </span>
        </div>
      </div>

      {/* Monthly charts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <MonthlyChart
          title="Booking Revenue"
          subtitle="Total booking value grouped by event date"
          data={monthlyBookingRevenue}
          color="bg-[#A58B69]"
          selectedYear={selectedYear}
        />

        <MonthlyChart
          title="Collections"
          subtitle="Actual payments grouped by payment date"
          data={monthlyCollections}
          color="bg-emerald-600"
          selectedYear={selectedYear}
        />
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
          <SectionHeading
            title="Revenue by Event"
            subtitle="Booking value across event categories"
          />

          {eventBreakdown.length > 0 ? (
            eventBreakdown.map((item, index) => (
              <BreakdownRow
                key={item.name}
                label={item.name}
                amount={item.amount}
                total={totalRevenue}
                color={
                  index === 0
                    ? 'bg-[#A58B69]'
                    : index === 1
                      ? 'bg-[#69766A]'
                      : 'bg-[#B8BDB5]'
                }
              />
            ))
          ) : (
            <EmptyState message="Your event revenue breakdown will appear here." />
          )}
        </div>

        <div className="rounded-2xl border border-[#E8E5DE] bg-white p-5">
          <SectionHeading
            title="Payment Breakdown"
            subtitle="Collections grouped by payment type"
          />

          {paymentTypeBreakdown.length > 0 ? (
            paymentTypeBreakdown.map((item, index) => (
              <BreakdownRow
                key={item.name}
                label={item.name}
                amount={item.amount}
                total={collected}
                color={
                  index === 0
                    ? 'bg-emerald-600'
                    : index === 1
                      ? 'bg-[#A58B69]'
                      : 'bg-[#92978F]'
                }
              />
            ))
          ) : (
            <EmptyState message="Payment breakdown will appear when payments are recorded." />
          )}
        </div>
      </div>

      {/* Current month overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#E8E5DE] bg-[#F7F5F0] p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white p-2.5 text-[#A58B69]">
              <CalendarDays size={19} />
            </div>

            <div>
              <p className="text-xs text-[#858A82]">
                This month's booking value
              </p>

              <h3 className="mt-1 text-xl font-semibold text-[#252A25]">
                {formatCurrency(currentMonthBookings)}
              </h3>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E5DE] bg-[#F7F5F0] p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white p-2.5 text-emerald-700">
              <ArrowDownToLine size={19} />
            </div>

            <div>
              <p className="text-xs text-[#858A82]">
                This month's collections
              </p>

              <h3 className="mt-1 text-xl font-semibold text-[#252A25]">
                {formatCurrency(currentMonthCollections)}
              </h3>
            </div>
          </div>
        </div>
      </div>

      {/* Recent payments */}
      <div className="overflow-hidden rounded-2xl border border-[#E8E5DE] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0EEE9] p-5">
          <div>
            <h2 className="font-serif text-xl text-[#252A25]">
              Recent Collections
            </h2>

            <p className="mt-1 text-xs text-[#92968F]">
              Latest payments received by your studio
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-[#F5F3EE] px-3 py-2 text-xs text-[#777B73]">
            <CreditCard size={14} />
            {validPayments.length} transactions
          </div>
        </div>

        {recentPayments.length > 0 ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[#F0EEE9] bg-[#FAF9F6] text-[10px] uppercase tracking-wider text-[#92968F]">
                    <th className="px-5 py-3 font-medium">Client</th>
                    <th className="px-5 py-3 font-medium">Payment Type</th>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Method</th>
                    <th className="px-5 py-3 text-right font-medium">Amount</th>
                  </tr>
                </thead>

                <tbody>
                  {pagination.pageItems.map((payment) => (
                    <tr
                      key={payment.id}
                      className="border-b border-[#F5F3EE] last:border-0 hover:bg-[#FAF9F6]"
                    >
                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-[#343A33]">
                          {payment.clientName || 'Unknown client'}
                        </p>

                        <p className="mt-1 text-[10px] text-[#A0A39D]">
                          {payment.bookingId || 'No booking reference'}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-full bg-[#F3F0E8] px-2.5 py-1 text-[11px] text-[#8A765B]">
                          {getPaymentType(payment.type)}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-xs text-[#777B73]">
                        {formatDate(payment.paymentDate)}
                      </td>

                      <td className="px-5 py-4 text-xs text-[#777B73]">
                        {getPaymentMethod(payment.method)}
                      </td>

                      <td className="px-5 py-4 text-right text-sm font-semibold text-emerald-700">
                        +{formatCurrency(payment.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#F0EEE9] md:hidden">
              {pagination.pageItems.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between gap-3 p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#343A33]">
                      {payment.clientName || 'Unknown client'}
                    </p>

                    <p className="mt-1 text-xs text-[#92968F]">
                      {getPaymentType(payment.type)} · {formatDate(payment.paymentDate)}
                    </p>

                    <p className="mt-1 text-[10px] text-[#A0A39D]">
                      {getPaymentMethod(payment.method)}
                    </p>
                  </div>

                  <p className="shrink-0 text-sm font-semibold text-emerald-700">
                    +{formatCurrency(payment.amount)}
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <EmptyState message="Your recorded payments will appear here." />
        )}

        {recentPayments.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="payments"
          />
        )}
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A0A39D]">
        <p>
          Revenue figures update automatically from bookings and payment records.
        </p>

        <div className="flex items-center gap-1.5">
          <RefreshCw size={12} />
          Live data
        </div>
      </div>
    </div>
  )
}

export default Revenue
