import {
  collection,
  getAggregateFromServer,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  sum,
  where,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const CACHE_KEY = 'kiranark.dashboard.v2'
const CACHE_TTL_MS = 2 * 60 * 1000
const UPCOMING_LIMIT = 15
const RECENT_PAYMENT_LIMIT = 5
const CANCELLED_LIMIT = 40

const enquiriesRef = collection(db, 'enquiries')
const bookingsRef = collection(db, 'bookings')
const paymentsRef = collection(db, 'payments')

function getAmount(value) {
  return Number(value) || 0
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

function getDateKey(value) {
  const date = getDate(value)

  if (!date) return null

  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).formatToParts(date)

  const year = parts.find((part) => part.type === 'year')?.value
  const month = parts.find((part) => part.type === 'month')?.value
  const day = parts.find((part) => part.type === 'day')?.value

  return year && month && day
    ? `${year}-${month}-${day}`
    : null
}

function serializeDate(value) {
  const date = getDate(value)
  return date ? date.toISOString() : null
}

function mapDoc(item) {
  return {
    id: item.id,
    ...item.data(),
  }
}

function isCancelled(booking) {
  return String(booking.bookingStatus || '').toLowerCase() === 'cancelled'
}

function readCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    if (!raw) return null

    const cached = JSON.parse(raw)
    if (!cached?.loadedAt || Date.now() - cached.loadedAt > CACHE_TTL_MS) {
      return null
    }

    return cached.data || null
  } catch {
    return null
  }
}

function writeCache(data) {
  try {
    sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        loadedAt: Date.now(),
        data,
      }),
    )
  } catch {
    // Ignore quota or private-mode storage failures.
  }
}

async function countCollection(ref) {
  const snapshot = await getCountFromServer(ref)
  return snapshot.data().count || 0
}

async function sumField(ref, field) {
  const snapshot = await getAggregateFromServer(ref, {
    total: sum(field),
  })

  return getAmount(snapshot.data().total)
}

function mapUpcomingBooking(booking) {
  return {
    id: booking.id,
    clientName: booking.clientName || 'Client',
    eventType: booking.eventType || 'Event',
    bookingStatus: booking.bookingStatus || 'Pending',
    eventDate: serializeDate(booking.eventDate) || booking.eventDate || null,
    venue: booking.venue || '',
  }
}

function pickUpcomingBookings(bookings, todayKey) {
  return bookings
    .filter((booking) => {
      const eventDate = getDateKey(booking.eventDate)
      return eventDate && eventDate >= todayKey && !isCancelled(booking)
    })
    .sort((a, b) => {
      const left = getDate(a.eventDate)?.getTime() || 0
      const right = getDate(b.eventDate)?.getTime() || 0
      return left - right
    })
    .slice(0, 5)
    .map(mapUpcomingBooking)
}

async function loadUpcomingBookings(todayKey) {
  try {
    const snapshot = await getDocs(
      query(
        bookingsRef,
        where('eventDate', '>=', todayKey),
        limit(UPCOMING_LIMIT),
      ),
    )

    return pickUpcomingBookings(snapshot.docs.map(mapDoc), todayKey)
  } catch (error) {
    console.error('Dashboard upcoming bookings query failed:', error)

    const snapshot = await getDocs(query(bookingsRef, limit(40)))
    return pickUpcomingBookings(snapshot.docs.map(mapDoc), todayKey)
  }
}

async function loadCancelledOutstanding() {
  const snapshot = await getDocs(
    query(
      bookingsRef,
      where('bookingStatus', '==', 'Cancelled'),
      limit(CANCELLED_LIMIT),
    ),
  )

  return snapshot.docs.reduce(
    (total, item) => total + getAmount(item.data().balanceAmount),
    0,
  )
}

async function loadRecentPayments() {
  try {
    const snapshot = await getDocs(
      query(
        paymentsRef,
        orderBy('paymentDate', 'desc'),
        limit(RECENT_PAYMENT_LIMIT),
      ),
    )

    return snapshot.docs.map((item) => {
      const payment = mapDoc(item)
      return {
        id: payment.id,
        clientName: payment.clientName || 'Client',
        type: payment.type || 'Payment',
        method: payment.method || '',
        amount: getAmount(payment.amount),
        paymentDate: serializeDate(payment.paymentDate) || payment.paymentDate || null,
      }
    })
  } catch (error) {
    console.error('Dashboard recent payments query failed:', error)

    const snapshot = await getDocs(query(paymentsRef, limit(20)))

    return snapshot.docs
      .map(mapDoc)
      .sort((a, b) => {
        const left = getDate(b.paymentDate)?.getTime() || 0
        const right = getDate(a.paymentDate)?.getTime() || 0
        return left - right
      })
      .slice(0, RECENT_PAYMENT_LIMIT)
      .map((payment) => ({
        id: payment.id,
        clientName: payment.clientName || 'Client',
        type: payment.type || 'Payment',
        method: payment.method || '',
        amount: getAmount(payment.amount),
        paymentDate: serializeDate(payment.paymentDate) || payment.paymentDate || null,
      }))
  }
}

export async function loadDashboardData({ force = false } = {}) {
  if (!force) {
    const cached = readCache()
    if (cached) return cached
  }

  const todayKey = getDateKey(new Date())

  const [
    enquiryCount,
    newEnquiryCount,
    contactedEnquiryCount,
    confirmedCount,
    completedBookingCount,
    collected,
    outstandingAll,
    outstandingCancelled,
    upcomingBookings,
    recentPayments,
  ] = await Promise.all([
    countCollection(enquiriesRef),
    countCollection(query(enquiriesRef, where('status', '==', 'New'))),
    countCollection(query(enquiriesRef, where('status', '==', 'Contacted'))),
    countCollection(query(bookingsRef, where('bookingStatus', '==', 'Confirmed'))),
    countCollection(query(bookingsRef, where('bookingStatus', '==', 'Completed'))),
    sumField(paymentsRef, 'amount'),
    sumField(bookingsRef, 'balanceAmount'),
    loadCancelledOutstanding(),
    loadUpcomingBookings(todayKey),
    loadRecentPayments(),
  ])

  const data = {
    enquiryCount,
    newEnquiryCount,
    contactedEnquiryCount,
    confirmedCount,
    completedBookingCount,
    collected,
    outstanding: Math.max(0, outstandingAll - outstandingCancelled),
    upcomingBookings,
    recentPayments,
  }

  writeCache(data)
  return data
}
