'use strict'

const { createHmac } = require('node:crypto')
const { initializeApp } = require('firebase-admin/app')
const {
  FieldValue,
  Timestamp,
  getFirestore,
} = require('firebase-admin/firestore')
const { defineSecret } = require('firebase-functions/params')
const {
  HttpsError,
  onCall,
} = require('firebase-functions/v2/https')

initializeApp()

const db = getFirestore()
const rateLimitSalt = defineSecret('ENQUIRY_RATE_LIMIT_SALT')
const MAX_ENQUIRIES_PER_HOUR = 3
const RATE_WINDOW_MS = 60 * 60 * 1000
const allowedFields = new Set([
  'name',
  'email',
  'phone',
  'eventType',
  'eventDate',
  'venue',
  'packageName',
  'notes',
  'company',
])

function invalidEnquiry() {
  return new HttpsError('invalid-argument', 'Please check the enquiry details and try again.')
}

function readString(data, field, maxLength) {
  const value = data[field] ?? ''

  if (typeof value !== 'string' || value.length > maxLength) {
    throw invalidEnquiry()
  }

  return value.trim()
}

function validateEnquiry(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw invalidEnquiry()
  }

  if (Object.keys(data).some((field) => !allowedFields.has(field))) {
    throw invalidEnquiry()
  }

  const company = readString(data, 'company', 120)
  if (company) return { ignored: true }

  const enquiry = {
    name: readString(data, 'name', 120),
    email: readString(data, 'email', 254),
    phone: readString(data, 'phone', 40),
    eventType: readString(data, 'eventType', 80) || 'Wedding',
    eventDate: readString(data, 'eventDate', 10),
    venue: readString(data, 'venue', 200),
    packageName: readString(data, 'packageName', 120),
    notes: readString(data, 'notes', 2000),
  }

  if (!enquiry.name || (!enquiry.email && !enquiry.phone)) {
    throw invalidEnquiry()
  }

  if (
    enquiry.email &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enquiry.email)
  ) {
    throw invalidEnquiry()
  }

  if (
    enquiry.phone &&
    !/^[+()\d\s.-]{7,40}$/.test(enquiry.phone)
  ) {
    throw invalidEnquiry()
  }

  if (enquiry.eventDate) {
    const parsedDate = new Date(`${enquiry.eventDate}T00:00:00.000Z`)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(enquiry.eventDate) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== enquiry.eventDate
    ) {
      throw invalidEnquiry()
    }
  }

  return { enquiry }
}

exports.submitPublicEnquiry = onCall(
  {
    enforceAppCheck: true,
    secrets: [rateLimitSalt],
  },
  async (request) => {
    const validated = validateEnquiry(request.data)
    if (validated.ignored) return { ignored: true }

    const salt = rateLimitSalt.value()
    if (salt.length < 32) {
      throw new HttpsError(
        'failed-precondition',
        'Online enquiry protection is not configured.',
      )
    }

    const ipAddress = request.rawRequest.ip
    if (!ipAddress) {
      throw new HttpsError(
        'internal',
        'Unable to verify the enquiry source. Please try again later.',
      )
    }

    const rateLimitId = createHmac('sha256', salt)
      .update(ipAddress)
      .digest('hex')
    const publicSettingsRef = db.doc('websiteContent/publicSettings')
    const rateLimitRef = db.doc(`publicEnquiryRateLimits/${rateLimitId}`)
    const enquiryRef = db.collection('enquiries').doc()

    await db.runTransaction(async (transaction) => {
      const [settingsSnapshot, rateLimitSnapshot] = await Promise.all([
        transaction.get(publicSettingsRef),
        transaction.get(rateLimitRef),
      ])

      if (
        !settingsSnapshot.exists ||
        settingsSnapshot.get('publicEnquiryEnabled') !== true
      ) {
        throw new HttpsError(
          'failed-precondition',
          'Online enquiries are currently closed. Please email the studio.',
        )
      }

      const now = Timestamp.now()
      const cutoff = now.toMillis() - RATE_WINDOW_MS
      const timestamps = rateLimitSnapshot.exists
        ? rateLimitSnapshot.get('timestamps')
        : []
      const recentTimestamps = Array.isArray(timestamps)
        ? timestamps.filter(
            (timestamp) =>
              timestamp instanceof Timestamp &&
              timestamp.toMillis() > cutoff,
          )
        : []

      if (recentTimestamps.length >= MAX_ENQUIRIES_PER_HOUR) {
        throw new HttpsError(
          'resource-exhausted',
          'Please wait before sending another enquiry.',
        )
      }

      transaction.set(rateLimitRef, {
        timestamps: [...recentTimestamps, now],
        expiresAt: Timestamp.fromMillis(now.toMillis() + RATE_WINDOW_MS),
        updatedAt: FieldValue.serverTimestamp(),
      })
      transaction.set(enquiryRef, {
        ...validated.enquiry,
        status: 'New',
        source: 'website',
        followUpDate: '',
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      })
    })

    return { ignored: false }
  },
)
