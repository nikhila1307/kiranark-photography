import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  MessageSquare,
  PhoneCall,
  CalendarDays,
  CircleCheck,
  Wallet,
  Receipt,
  ArrowUpRight,
  MapPin,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'

import DashboardCard from '../components/DashboardCard'
import { loadDashboardData } from '../services/dashboardService'

function getAmount(value) {
  return Number(value) || 0
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}

function getDate(value) {
  if (!value) return null

  if (value?.toDate) return value.toDate()

  if (value instanceof Date) return value

  if (typeof value === 'string') {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T00:00:00+05:30`)
      : new Date(value)

    return Number.isNaN(date.getTime()) ? null : date
  }

  return null
}

function formatDate(value) {
  const date = getDate(value)

  if (!date) return 'Date not available'

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date)
}

const emptyDashboard = {
  enquiryCount: 0,
  newEnquiryCount: 0,
  contactedEnquiryCount: 0,
  confirmedCount: 0,
  completedBookingCount: 0,
  collected: 0,
  outstanding: 0,
  upcomingBookings: [],
  recentPayments: [],
}

export default function Dashboard() {
  const [dashboard, setDashboard] = useState(emptyDashboard)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const data = await loadDashboardData()
        if (!active) return
        setDashboard(data)
        setError('')
      } catch (err) {
        console.error('Dashboard load error:', err)
        if (!active) return
        setError('Unable to load dashboard information.')
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [])

  const stats = [
    {
      title: 'Total Enquiries',
      value: dashboard.enquiryCount.toLocaleString('en-IN'),
      note: 'Leads received',
      icon: Users,
    },
    {
      title: 'New Enquiries',
      value: dashboard.newEnquiryCount.toLocaleString('en-IN'),
      note: 'Awaiting first contact',
      icon: MessageSquare,
    },
    {
      title: 'Contacted Enquiries',
      value: dashboard.contactedEnquiryCount.toLocaleString('en-IN'),
      note: 'In conversation',
      icon: PhoneCall,
    },
    {
      title: 'Confirmed Bookings',
      value: dashboard.confirmedCount.toLocaleString('en-IN'),
      note: 'Confirmed events',
      icon: CalendarDays,
    },
    {
      title: 'Completed Bookings',
      value: dashboard.completedBookingCount.toLocaleString('en-IN'),
      note: 'Completed events',
      icon: CircleCheck,
    },
    {
      title: 'Collected',
      value: formatCurrency(dashboard.collected),
      note: 'Actual payment transactions',
      icon: Wallet,
    },
    {
      title: 'Outstanding',
      value: formatCurrency(dashboard.outstanding),
      note: 'Remaining booking balances',
      icon: Receipt,
    },
  ]

  const today = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date())

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#A58B69]">
            Studio overview
          </p>

          <h1 className="mt-2 font-serif text-3xl text-[#171A18] sm:text-4xl">
            Dashboard
          </h1>

          <p className="mt-2 text-sm text-[#77776F]">
            Key studio numbers, upcoming bookings, and recent payments.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:items-end">
          <div className="flex items-center gap-2 text-sm text-[#77776F]">
            <CalendarDays size={16} className="text-[#A58B69]" />
            <span>{today}</span>
          </div>

          <Link
            to="/admin/reports"
            className="flex items-center gap-2 text-sm text-[#A58B69] transition hover:text-[#343B35]"
          >
            View reports
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <DashboardCard
            key={stat.title}
            title={stat.title}
            value={loading ? '—' : stat.value}
            note={stat.note}
            icon={stat.icon}
          />
        ))}
      </div>

      <section className="rounded-2xl border border-[#E5E0D6] bg-white/70 p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#A58B69]">
              Schedule
            </p>

            <h2 className="mt-2 font-serif text-2xl">
              Upcoming bookings
            </h2>
          </div>

          <Link
            to="/admin/bookings"
            className="flex items-center gap-2 text-sm text-[#A58B69] transition hover:text-[#343B35]"
          >
            View all bookings
            <ArrowUpRight size={16} />
          </Link>
        </div>

        {loading ? (
          <div className="flex min-h-[180px] items-center justify-center">
            <LoaderCircle className="animate-spin text-[#A58B69]" size={24} />
          </div>
        ) : dashboard.upcomingBookings.length === 0 ? (
          <div className="mt-8 flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-[#D9D2C5] text-center">
            <CalendarDays size={30} className="text-[#A58B69]" />

            <p className="mt-3 text-sm text-[#77776F]">
              No upcoming bookings.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {dashboard.upcomingBookings.map((booking) => (
              <Link
                key={booking.id}
                to="/admin/bookings"
                className="block rounded-xl border border-[#EDE9E1] p-4 transition hover:border-[#A58B69]/50 hover:bg-[#F8F6F1]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#343B35]">
                      {booking.clientName || 'Client'}
                    </p>

                    <p className="mt-1 text-xs text-[#85857D]">
                      {booking.eventType || 'Event'}
                    </p>
                  </div>

                  <span className="shrink-0 rounded-full bg-[#EEF0E9] px-2.5 py-1 text-[10px] text-[#53634F]">
                    {booking.bookingStatus || 'Pending'}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#85857D]">
                  <span className="flex items-center gap-1.5">
                    <CalendarDays size={13} className="text-[#A58B69]" />
                    {formatDate(booking.eventDate)}
                  </span>

                  {booking.venue && (
                    <span className="flex items-center gap-1.5">
                      <MapPin size={13} className="text-[#A58B69]" />
                      {booking.venue}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[#E5E0D6] bg-white/70 p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#A58B69]">
              Financial activity
            </p>

            <h2 className="mt-2 font-serif text-2xl">
              Recent payments
            </h2>

            <p className="mt-2 text-xs text-[#85857D]">
              Latest transactions recorded in your studio.
            </p>
          </div>

          <Link
            to="/admin/payments"
            className="flex items-center gap-2 text-sm text-[#A58B69] transition hover:text-[#343B35]"
          >
            View all payments
            <ArrowUpRight size={16} />
          </Link>
        </div>

        {loading ? (
          <div className="flex min-h-[180px] items-center justify-center">
            <LoaderCircle className="animate-spin text-[#A58B69]" size={24} />
          </div>
        ) : dashboard.recentPayments.length === 0 ? (
          <div className="mt-8 flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-[#D9D2C5] text-center">
            <Wallet size={30} className="text-[#A58B69]" />

            <p className="mt-3 text-sm text-[#77776F]">
              No payments recorded yet.
            </p>

            <Link
              to="/admin/payments"
              className="mt-3 text-xs text-[#A58B69] hover:text-[#343B35]"
            >
              Record a payment
            </Link>
          </div>
        ) : (
          <div className="mt-6 divide-y divide-[#EDE9E1]">
            {dashboard.recentPayments.map((payment) => (
              <Link
                key={payment.id}
                to="/admin/payments"
                className="flex flex-col justify-between gap-3 py-4 transition hover:bg-[#F8F6F1] sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F0ECE3] text-[#A58B69]">
                    <Wallet size={17} />
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#343B35]">
                      {payment.clientName || 'Client'}
                    </p>

                    <p className="mt-1 text-xs text-[#85857D]">
                      {payment.type || 'Payment'}
                      {payment.method ? ` · ${payment.method}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <p className="font-medium text-[#343B35]">
                    {formatCurrency(getAmount(payment.amount))}
                  </p>

                  <span className="shrink-0 text-[11px] text-[#99958C]">
                    {formatDate(payment.paymentDate)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
