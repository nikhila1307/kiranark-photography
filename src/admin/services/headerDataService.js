import {
  collection,
  getDocs,
  limit,
  query,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const CACHE_TTL_MS = 2 * 60 * 1000
const SEARCH_LIMIT = 40

let cache = {
  loadedAt: 0,
  data: null,
}

function mapDocs(snapshot) {
  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }))
}

async function loadCollection(name) {
  try {
    const snapshot = await getDocs(query(collection(db, name), limit(SEARCH_LIMIT)))
    return mapDocs(snapshot)
  } catch (error) {
    console.error(`Header ${name} load failed:`, error)
    return []
  }
}

export async function loadHeaderStudioData({ force = false } = {}) {
  if (
    !force &&
    cache.data &&
    Date.now() - cache.loadedAt < CACHE_TTL_MS
  ) {
    return cache.data
  }

  const [enquiries, clients, bookings, invoices, tasks] = await Promise.all([
    loadCollection('enquiries'),
    loadCollection('clients'),
    loadCollection('bookings'),
    loadCollection('invoices'),
    loadCollection('tasks'),
  ])

  const data = {
    enquiries,
    clients,
    bookings,
    invoices,
    tasks,
  }

  cache = {
    loadedAt: Date.now(),
    data,
  }

  return data
}

function includesQuery(values, search) {
  return values
    .filter(Boolean)
    .some((value) => String(value).toLowerCase().includes(search))
}

export function searchStudioRecords(data, rawQuery) {
  const search = String(rawQuery || '').trim().toLowerCase()
  if (search.length < 2 || !data) return []

  const results = []

  data.enquiries.forEach((item) => {
    if (includesQuery([item.name, item.email, item.phone, item.venue], search)) {
      results.push({
        id: `enquiry-${item.id}`,
        type: 'Enquiry',
        title: item.name || 'Enquiry',
        detail: item.eventType || item.phone || item.email || '',
        href: `/admin/enquiries?id=${item.id}`,
      })
    }
  })

  data.clients.forEach((item) => {
    if (includesQuery([item.name, item.email, item.phone], search)) {
      results.push({
        id: `client-${item.id}`,
        type: 'Client',
        title: item.name || 'Client',
        detail: item.phone || item.email || '',
        href: `/admin/clients?id=${item.id}`,
      })
    }
  })

  data.bookings.forEach((item) => {
    if (
      includesQuery(
        [item.clientName, item.phone, item.venue, item.eventType],
        search,
      )
    ) {
      results.push({
        id: `booking-${item.id}`,
        type: 'Booking',
        title: item.clientName || 'Booking',
        detail: item.eventType || item.eventDate || '',
        href: '/admin/bookings',
      })
    }
  })

  data.invoices.forEach((item) => {
    if (
      includesQuery(
        [item.invoiceNumber, item.clientName, item.bookingId],
        search,
      )
    ) {
      results.push({
        id: `invoice-${item.id}`,
        type: 'Invoice',
        title: item.invoiceNumber || 'Invoice',
        detail: item.clientName || '',
        href: '/admin/invoices',
      })
    }
  })

  data.tasks.forEach((item) => {
    if (includesQuery([item.title, item.assignee, item.clientName], search)) {
      results.push({
        id: `task-${item.id}`,
        type: 'Task',
        title: item.title || 'Task',
        detail: item.assignee || item.status || '',
        href: '/admin/tasks',
      })
    }
  })

  return results.slice(0, 12)
}

function parseDate(value) {
  if (!value) return null
  if (value?.toDate) return value.toDate()
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return new Date(`${value.slice(0, 10)}T00:00:00`)
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function buildHeaderReminders(data) {
  if (!data) return []

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const upcomingLimit = new Date(today)
  upcomingLimit.setDate(upcomingLimit.getDate() + 7)

  const reminders = []

  data.enquiries.forEach((enquiry) => {
    if (['Converted', 'Lost'].includes(enquiry.status)) return
    const date = parseDate(enquiry.followUpDate)
    if (!date || date > upcomingLimit) return

    reminders.push({
      id: `enquiry-${enquiry.id}`,
      title: `Follow up with ${enquiry.name || 'enquiry'}`,
      href: '/admin/follow-ups',
    })
  })

  data.bookings.forEach((booking) => {
    if (['Cancelled', 'Completed'].includes(booking.bookingStatus)) return
    const date = parseDate(booking.eventDate)
    if (!date || date < today || date > upcomingLimit) return

    reminders.push({
      id: `booking-${booking.id}`,
      title: `${booking.eventType || 'Event'} · ${booking.clientName || 'Client'}`,
      href: '/admin/calendar',
    })
  })

  data.invoices.forEach((invoice) => {
    if (['Draft', 'Paid', 'Cancelled'].includes(invoice.invoiceStatus)) return
    const date = parseDate(invoice.dueDate)
    if (!date || date > upcomingLimit) return

    reminders.push({
      id: `invoice-${invoice.id}`,
      title: `Invoice ${invoice.invoiceNumber || ''} due`,
      href: '/admin/invoices',
    })
  })

  data.tasks.forEach((task) => {
    if (task.status === 'Completed') return
    const date = parseDate(task.dueDate)
    if (!date || date > upcomingLimit) return

    reminders.push({
      id: `task-${task.id}`,
      title: task.title || 'Task due',
      href: '/admin/tasks',
    })
  })

  return reminders.slice(0, 8)
}
