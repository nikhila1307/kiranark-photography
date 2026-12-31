
import { useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  MapPin,
  Phone,
  Mail,
  X,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react'

import { subscribeToBookings } from '../services/bookingService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'

const statusStyles = {
  Confirmed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Pending: 'bg-amber-100 text-amber-800 border-amber-200',
  Completed: 'bg-blue-100 text-blue-800 border-blue-200',
  Cancelled: 'bg-red-100 text-red-800 border-red-200',
}

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function parseEventDate(value) {
  if (!value) return null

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

  if (value?.toDate) {
    return value.toDate()
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? null : date
}

function formatDate(value) {
  const date = parseEventDate(value)

  if (!date) return 'Date not specified'

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatCurrency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`
}

export default function Calendar() {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1)
  })
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [selectedDate, setSelectedDate] = useState(dateKey(new Date()))

  useEffect(() => {
    const unsubscribe = subscribeToBookings(
      (data) => {
        setBookings(data)
        setLoading(false)
        setError('')
      },
      (err) => {
        console.error('Calendar bookings error:', err)
        setError(err.message || 'Unable to load calendar events.')
        setLoading(false)
      },
    )

    return () => unsubscribe()
  }, [])

  const monthLabel = currentMonth.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear()
    const month = currentMonth.getMonth()

    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)

    // Convert Sunday-first JavaScript index to Monday-first.
    const leadingDays = (firstDay.getDay() + 6) % 7
    const totalCells = Math.ceil((leadingDays + lastDay.getDate()) / 7) * 7

    return Array.from({ length: totalCells }, (_, index) => {
      const date = new Date(year, month, index - leadingDays + 1)

      return {
        date,
        key: dateKey(date),
        inCurrentMonth: date.getMonth() === month,
      }
    })
  }, [currentMonth])

  const bookingsByDate = useMemo(() => {
    return bookings.reduce((groups, booking) => {
      const date = parseEventDate(booking.eventDate)

      if (!date) return groups

      const key = dateKey(date)

      if (!groups[key]) groups[key] = []

      groups[key].push(booking)

      return groups
    }, {})
  }, [bookings])

  const selectedDateBookings = bookingsByDate[selectedDate] || []
  const pagination = usePagination(selectedDateBookings, selectedDate)

  const monthBookings = useMemo(() => {
    return bookings
      .filter((booking) => {
        const date = parseEventDate(booking.eventDate)

        return (
          date &&
          date.getFullYear() === currentMonth.getFullYear() &&
          date.getMonth() === currentMonth.getMonth()
        )
      })
      .sort((a, b) => {
        return String(a.eventDate).localeCompare(String(b.eventDate))
      })
  }, [bookings, currentMonth])

  const todayKey = dateKey(new Date())

  function changeMonth(amount) {
    setCurrentMonth(
      (previous) =>
        new Date(
          previous.getFullYear(),
          previous.getMonth() + amount,
          1,
        ),
    )
  }

  function goToToday() {
    const today = new Date()

    setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1))
    setSelectedDate(dateKey(today))
  }

  function selectDay(key) {
    setSelectedDate(key)
    setSelectedBooking(null)
  }

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.25em] text-[#A58B69]">
            Studio Operations
          </p>

          <h1 className="font-serif text-3xl tracking-tight text-[#171A18] sm:text-4xl">
            Calendar
          </h1>

          <p className="mt-2 text-sm leading-6 text-[#77766F]">
            Keep track of your studio's events and upcoming bookings.
          </p>
        </div>

        <button
          onClick={goToToday}
          className="inline-flex items-center justify-center gap-2 border border-[#DCD6CA] bg-white px-4 py-2.5 text-sm text-[#171A18] transition hover:border-[#A58B69]"
        >
          <RefreshCw size={15} />
          Today
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Events This Month"
          value={monthBookings.length}
        />

        <SummaryCard
          label="Confirmed Events"
          value={
            monthBookings.filter(
              (booking) => booking.bookingStatus === 'Confirmed',
            ).length
          }
        />

        <SummaryCard
          label="Upcoming Events"
          value={
            monthBookings.filter((booking) => {
              const date = parseEventDate(booking.eventDate)

              return (
                date &&
                dateKey(date) >= todayKey &&
                booking.bookingStatus !== 'Cancelled' &&
                booking.bookingStatus !== 'Completed'
              )
            }).length
          }
        />
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Calendar */}
      <div className="overflow-hidden border border-[#E4E0D7] bg-white">
        <div className="flex flex-col gap-4 border-b border-[#EAE7E0] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="font-serif text-2xl text-[#171A18]">
              {monthLabel}
            </h2>

            <p className="mt-1 text-xs text-[#88867E]">
              {monthBookings.length} scheduled event
              {monthBookings.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => changeMonth(-1)}
              aria-label="Previous month"
              className="border border-[#E5E1D8] p-2.5 text-[#55544E] transition hover:bg-[#F3F0E8]"
            >
              <ChevronLeft size={18} />
            </button>

            <button
              onClick={() => changeMonth(1)}
              aria-label="Next month"
              className="border border-[#E5E1D8] p-2.5 text-[#55544E] transition hover:bg-[#F3F0E8]"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-80 items-center justify-center">
            <LoaderCircle
              size={25}
              className="animate-spin text-[#A58B69]"
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[700px]">
              <div className="grid grid-cols-7 border-b border-[#EAE7E0] bg-[#FAF9F6]">
                {weekdays.map((day) => (
                  <div
                    key={day}
                    className="px-2 py-3 text-center text-[10px] font-medium uppercase tracking-[0.15em] text-[#88867E]"
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7">
                {calendarDays.map(({ date, key, inCurrentMonth }) => {
                  const dayBookings = bookingsByDate[key] || []
                  const isToday = key === todayKey
                  const isSelected = key === selectedDate

                  return (
                    <button
                      key={key}
                      onClick={() => selectDay(key)}
                      className={`min-h-28 border-b border-r border-[#EEEAE3] p-2 text-left transition sm:min-h-32 ${
                        inCurrentMonth ? 'bg-white' : 'bg-[#FAF9F6]'
                      } ${
                        isSelected
                          ? 'bg-[#F3F0E8] ring-1 ring-inset ring-[#A58B69]'
                          : 'hover:bg-[#FCFBF8]'
                      }`}
                    >
                      <div className="mb-2 flex justify-between">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                            isToday
                              ? 'bg-[#171A18] font-semibold text-[#F3F0E8]'
                              : inCurrentMonth
                                ? 'text-[#171A18]'
                                : 'text-[#B8B3A9]'
                          }`}
                        >
                          {date.getDate()}
                        </span>

                        {dayBookings.length > 0 && (
                          <span className="text-[10px] text-[#A58B69]">
                            {dayBookings.length} event
                            {dayBookings.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        {dayBookings.slice(0, 2).map((booking) => (
                          <div
                            key={booking.id}
                            className={`truncate border-l-2 px-1.5 py-1 text-[10px] ${
                              booking.bookingStatus === 'Cancelled'
                                ? 'border-red-400 bg-red-50 text-red-700'
                                : booking.bookingStatus === 'Completed'
                                  ? 'border-blue-400 bg-blue-50 text-blue-700'
                                  : booking.bookingStatus === 'Pending'
                                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                                    : 'border-emerald-500 bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            {booking.clientName || booking.eventType || 'Booking'}
                          </div>
                        ))}

                        {dayBookings.length > 2 && (
                          <p className="px-1 text-[10px] text-[#88867E]">
                            +{dayBookings.length - 2} more
                          </p>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[#EAE7E0] px-4 py-4 sm:px-5">
          {Object.entries(statusStyles).map(([status]) => (
            <div key={status} className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  status === 'Confirmed'
                    ? 'bg-emerald-500'
                    : status === 'Pending'
                      ? 'bg-amber-500'
                      : status === 'Completed'
                        ? 'bg-blue-500'
                        : 'bg-red-500'
                }`}
              />

              <span className="text-xs text-[#77766F]">{status}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Selected date events */}
      <div className="border border-[#E4E0D7] bg-white">
        <div className="border-b border-[#EAE7E0] px-5 py-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#A58B69]">
            Selected Date
          </p>

          <h2 className="mt-1 font-serif text-xl text-[#171A18]">
            {formatDate(selectedDate)}
          </h2>
        </div>

        {selectedDateBookings.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <CalendarDays
              size={25}
              className="mx-auto text-[#A58B69]"
            />

            <p className="mt-3 text-sm text-[#77766F]">
              No bookings scheduled for this date.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EEEAE3]">
            {pagination.pageItems.map((booking) => (
              <button
                key={booking.id}
                onClick={() => setSelectedBooking(booking)}
                className="flex w-full flex-col gap-3 px-5 py-4 text-left transition hover:bg-[#FCFBF8] sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-[#171A18]">
                    {booking.clientName || 'Unnamed client'}
                  </p>

                  <p className="mt-1 text-xs text-[#77766F]">
                    {booking.eventType || 'Event'} · {booking.packageName || 'No package'}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`border px-3 py-1 text-xs ${
                      statusStyles[booking.bookingStatus] ||
                      statusStyles.Pending
                    }`}
                  >
                    {booking.bookingStatus || 'Pending'}
                  </span>

                  <span className="text-sm text-[#171A18]">
                    {formatCurrency(booking.totalAmount)}
                  </span>

                  <ChevronRight size={16} className="text-[#A58B69]" />
                </div>
              </button>
            ))}
          </div>
        )}

        {selectedDateBookings.length > 0 && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            start={pagination.start}
            end={pagination.end}
            onPageChange={pagination.setPage}
            label="bookings"
          />
        )}
      </div>

      {/* Booking details */}
      {selectedBooking && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto bg-[#F3F0E8] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DED9CF] px-6 py-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-[#A58B69]">
                  Calendar Event
                </p>

                <h2 className="mt-2 font-serif text-2xl text-[#171A18]">
                  {selectedBooking.clientName || 'Unnamed client'}
                </h2>
              </div>

              <button
                onClick={() => setSelectedBooking(null)}
                className="p-2 text-[#77766F] hover:bg-white"
                aria-label="Close event details"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-5 px-6 py-6">
              <div className="flex flex-wrap gap-2">
                <span
                  className={`border px-3 py-1 text-xs ${
                    statusStyles[selectedBooking.bookingStatus] ||
                    statusStyles.Pending
                  }`}
                >
                  {selectedBooking.bookingStatus || 'Pending'}
                </span>

                <span className="border border-[#DED9CF] bg-white px-3 py-1 text-xs text-[#55544E]">
                  {selectedBooking.eventType || 'Event'}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Detail label="Event Date" value={formatDate(selectedBooking.eventDate)} />
                <Detail label="Package" value={selectedBooking.packageName} />
                <Detail label="Total Amount" value={formatCurrency(selectedBooking.totalAmount)} />
                <Detail label="Advance Paid" value={formatCurrency(selectedBooking.advancePaid)} />
                <Detail label="Balance Due" value={formatCurrency(Math.max(0, Number(selectedBooking.totalAmount || 0) - Number(selectedBooking.advancePaid || 0)))} />
              </div>

              {selectedBooking.venue && (
                <div className="flex items-start gap-3 border-t border-[#DED9CF] pt-4">
                  <MapPin size={17} className="mt-0.5 text-[#A58B69]" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#88867E]">
                      Venue
                    </p>
                    <p className="mt-1 text-sm text-[#171A18]">
                      {selectedBooking.venue}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {selectedBooking.phone && (
                  <a
                    href={`tel:${selectedBooking.phone}`}
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] hover:bg-white"
                  >
                    <Phone size={15} />
                    Call
                  </a>
                )}

                {selectedBooking.email && (
                  <a
                    href={`mailto:${selectedBooking.email}`}
                    className="inline-flex items-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] hover:bg-white"
                  >
                    <Mail size={15} />
                    Email
                  </a>
                )}
              </div>

              {selectedBooking.notes && (
                <div className="border-t border-[#DED9CF] pt-4">
                  <p className="mb-2 text-xs font-medium text-[#55544E]">
                    Notes
                  </p>

                  <p className="whitespace-pre-wrap bg-white p-4 text-sm leading-6 text-[#77766F]">
                    {selectedBooking.notes}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SummaryCard({ label, value }) {
  return (
    <div className="border border-[#E4E0D7] bg-white p-5">
      <p className="text-xs text-[#77766F]">{label}</p>
      <p className="mt-3 font-serif text-3xl text-[#171A18]">{value}</p>
      <div className="mt-4 h-px w-10 bg-[#A58B69]" />
    </div>
  )
}

function Detail({ label, value }) {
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
