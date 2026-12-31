
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  Phone,
  Mail,
  Search,
  Clock,
  AlertCircle,
  CheckCircle2,
  ArrowUpRight,
  LoaderCircle,
} from 'lucide-react'
import {
  subscribeToEnquiries,
  updateEnquiry,
} from '../services/enquiryService'
import usePagination from '../hooks/usePagination'
import Pagination from '../components/Pagination'

const today = () => {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDate(value) {
  if (!value) return 'Not set'

  const date = new Date(`${value}T00:00:00`)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function isActive(enquiry) {
  return !['Converted', 'Lost'].includes(enquiry.status)
}

function FollowUpCard({ enquiry, todayDate, onComplete }) {
  const date = enquiry.followUpDate
  const isOverdue = date < todayDate
  const isToday = date === todayDate

  return (
    <div className="border border-[#E4E0D7] bg-white p-5 transition hover:border-[#C8B49A] sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="font-serif text-xl text-[#171A18]">
            {enquiry.name || 'Unnamed client'}
          </h3>

          <p className="mt-1 text-sm text-[#77766F]">
            {enquiry.eventType || 'Event not specified'}
            {enquiry.eventDate ? ` · ${formatDate(enquiry.eventDate)}` : ''}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs ${
                isOverdue
                  ? 'bg-red-50 text-red-700'
                  : isToday
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-[#F3F0E8] text-[#55544E]'
              }`}
            >
              <CalendarDays size={13} />
              {isOverdue
                ? `Overdue · ${formatDate(date)}`
                : isToday
                  ? 'Due today'
                  : formatDate(date)}
            </span>

            <span className="bg-[#F3F0E8] px-3 py-1 text-xs text-[#55544E]">
              {enquiry.status || 'New'}
            </span>
          </div>
        </div>

        <button
          onClick={() => onComplete(enquiry)}
          className="inline-flex shrink-0 items-center justify-center gap-2 border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] transition hover:bg-[#171A18] hover:text-[#F3F0E8]"
        >
          <CheckCircle2 size={15} />
          Mark contacted
        </button>
      </div>

      <div className="mt-5 flex flex-wrap gap-4 border-t border-[#EEEAE3] pt-4">
        {enquiry.phone && (
          <a
            href={`tel:${enquiry.phone}`}
            className="inline-flex items-center gap-2 text-sm text-[#55544E] hover:text-[#A58B69]"
          >
            <Phone size={15} />
            {enquiry.phone}
          </a>
        )}

        {enquiry.email && (
          <a
            href={`mailto:${enquiry.email}`}
            className="inline-flex items-center gap-2 text-sm text-[#55544E] hover:text-[#A58B69]"
          >
            <Mail size={15} />
            Email
          </a>
        )}

        {enquiry.phone && (
          <a
            href={`https://wa.me/${enquiry.phone.replace(/\D/g, '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm text-[#55544E] hover:text-[#A58B69]"
          >
            WhatsApp
            <ArrowUpRight size={14} />
          </a>
        )}

        <Link
          to={`/admin/enquiries?id=${enquiry.id}`}
          className="inline-flex items-center gap-2 text-sm text-[#55544E] hover:text-[#A58B69]"
        >
          Open enquiry
          <ArrowUpRight size={14} />
        </Link>

        {enquiry.convertedToClientId && (
          <Link
            to={`/admin/clients?id=${enquiry.convertedToClientId}`}
            className="inline-flex items-center gap-2 text-sm text-[#55544E] hover:text-[#A58B69]"
          >
            Open client
            <ArrowUpRight size={14} />
          </Link>
        )}
      </div>

      {enquiry.notes && (
        <div className="mt-4 border-l-2 border-[#A58B69] bg-[#FAF9F6] px-4 py-3">
          <p className="text-xs leading-5 text-[#77766F]">
            {enquiry.notes}
          </p>
        </div>
      )}
    </div>
  )
}

export default function FollowUps() {
  const [enquiries, setEnquiries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('Overdue')
  const [search, setSearch] = useState('')
  const [updatingId, setUpdatingId] = useState(null)

  const todayDate = today()

  useEffect(() => {
    const unsubscribe = subscribeToEnquiries(
      (data) => {
        setEnquiries(data)
        setLoading(false)
      },
      (err) => {
        setError(err.message || 'Unable to load follow-ups.')
        setLoading(false)
      },
    )

    return unsubscribe
  }, [])

  const scheduled = useMemo(
    () =>
      enquiries.filter(
        (enquiry) => enquiry.followUpDate && isActive(enquiry),
      ),
    [enquiries],
  )

  const overdue = scheduled.filter(
    (enquiry) => enquiry.followUpDate < todayDate,
  )

  const dueToday = scheduled.filter(
    (enquiry) => enquiry.followUpDate === todayDate,
  )

  const upcoming = scheduled.filter(
    (enquiry) => enquiry.followUpDate > todayDate,
  )

  const filtered = useMemo(() => {
    let list = scheduled

    if (filter === 'Overdue') {
      list = overdue
    } else if (filter === 'Today') {
      list = dueToday
    } else if (filter === 'Upcoming') {
      list = upcoming
    }

    const searchValue = search.trim().toLowerCase()

    if (!searchValue) return list

    return list.filter((item) =>
      [item.name, item.email, item.phone, item.venue]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(searchValue)),
    )
  }, [scheduled, overdue, dueToday, upcoming, filter, search])

  const pagination = usePagination(filtered, `${filter}|${search}`)

  async function handleMarkContacted(enquiry) {
    setUpdatingId(enquiry.id)
    setError('')

    try {
      await updateEnquiry(enquiry.id, {
        status: 'Contacted',
        followUpDate: '',
      })
    } catch (err) {
      console.error('Follow-up update error:', err)
      setError(err.message || 'Unable to update enquiry.')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="space-y-8">
      {/* Heading */}
      <div>
        <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.25em] text-[#A58B69]">
          Client Management
        </p>

        <h1 className="font-serif text-3xl tracking-tight text-[#171A18] sm:text-4xl">
          Follow-up Tracker
        </h1>

        <p className="mt-2 max-w-xl text-sm leading-6 text-[#77766F]">
          Keep every conversation moving. Stay on top of callbacks
          and never let a potential booking slip away.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Overdue"
          value={overdue.length}
          icon={<AlertCircle size={18} />}
          tone="red"
        />

        <StatCard
          label="Due Today"
          value={dueToday.length}
          icon={<Clock size={18} />}
          tone="amber"
        />

        <StatCard
          label="Upcoming"
          value={upcoming.length}
          icon={<CalendarDays size={18} />}
          tone="neutral"
        />
      </div>

      {/* Filters */}
      <div className="border border-[#E4E0D7] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {['Overdue', 'Today', 'Upcoming', 'All'].map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                className={`px-4 py-2.5 text-sm transition ${
                  filter === item
                    ? 'bg-[#171A18] text-[#F3F0E8]'
                    : 'border border-[#E5E1D8] text-[#55544E] hover:bg-[#F3F0E8]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#96938A]"
            />

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search clients..."
              className="w-full border border-[#E5E1D8] bg-[#FAF9F6] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#A58B69] lg:w-64"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Follow-up list */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex min-h-64 items-center justify-center border border-[#E4E0D7] bg-white">
            <div className="text-center">
              <LoaderCircle
                size={24}
                className="mx-auto animate-spin text-[#A58B69]"
              />
              <p className="mt-3 text-sm text-[#77766F]">
                Loading follow-ups...
              </p>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center border border-[#E4E0D7] bg-white px-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F0E8]">
              <CheckCircle2 size={24} className="text-[#A58B69]" />
            </div>

            <h2 className="mt-5 font-serif text-xl text-[#171A18]">
              Nothing to follow up here
            </h2>

            <p className="mt-2 max-w-sm text-sm leading-6 text-[#77766F]">
              {filter === 'Overdue'
                ? 'You have no overdue follow-ups. Wonderful!'
                : filter === 'Today'
                  ? 'No follow-ups are scheduled for today.'
                  : filter === 'Upcoming'
                    ? 'No upcoming follow-ups have been scheduled.'
                    : 'Add follow-up dates to your enquiries to track callbacks here.'}
            </p>
          </div>
        ) : (
          pagination.pageItems.map((enquiry) => (
            <div key={enquiry.id} className="relative">
              {updatingId === enquiry.id && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70">
                  <LoaderCircle
                    size={24}
                    className="animate-spin text-[#A58B69]"
                  />
                </div>
              )}

              <FollowUpCard
                enquiry={enquiry}
                todayDate={todayDate}
                onComplete={handleMarkContacted}
              />
            </div>
          ))
        )}
      </div>

      {!loading && filtered.length > 0 && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          start={pagination.start}
          end={pagination.end}
          onPageChange={pagination.setPage}
          label="follow-ups"
          className="border border-[#E4E0D7] bg-white"
        />
      )}
    </div>
  )
}

function StatCard({ label, value, icon, tone }) {
  const iconStyles = {
    red: 'bg-red-50 text-red-700',
    amber: 'bg-amber-50 text-amber-700',
    neutral: 'bg-[#F3F0E8] text-[#A58B69]',
  }

  return (
    <div className="border border-[#E4E0D7] bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[#77766F]">{label}</p>

        <div className={`flex h-9 w-9 items-center justify-center ${iconStyles[tone]}`}>
          {icon}
        </div>
      </div>

      <p className="mt-4 font-serif text-3xl text-[#171A18]">{value}</p>

      <div className="mt-4 h-px w-10 bg-[#A58B69]" />
    </div>
  )
}
