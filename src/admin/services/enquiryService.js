
import {
  collection,
  addDoc,
  onSnapshot,
  doc,
  runTransaction,
  serverTimestamp,
  query,
  orderBy,
  where,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'
import {
  getAutomationSettings,
  getDefaultFollowUpDate,
} from './studioSettingsService'

const enquiryCollection = collection(db, 'enquiries')
const enquiryStatuses = new Set([
  'New',
  'Contacted',
  'Follow-up',
  'Confirmed',
  'Completed',
  'Cancelled',
])

// Fields that must only be controlled by the service.
const protectedFields = [
  'id',
  'convertedToClientId',
  'createdAt',
  'updatedAt',
  'convertedAt',
]

function sanitizeEnquiryData(data = {}) {
  return Object.fromEntries(
    Object.entries(data).filter(
      ([key]) => !protectedFields.includes(key),
    ),
  )
}

function getSafeConvertedUpdates(updates = {}) {
  const allowedFields = [
    'notes',
    'followUpDate',
    'followUpTime',
    'followUpNotes',
    'lastContactedAt',
  ]

  return Object.fromEntries(
    Object.entries(updates).filter(([key]) =>
      allowedFields.includes(key),
    ),
  )
}

/* Create a new enquiry */
export async function createEnquiry(data) {
  const name = data.name?.trim()
  const status = data.status || 'New'

  if (!name) {
    throw new Error('Enquiry name is required.')
  }

  if (!enquiryStatuses.has(status)) {
    throw new Error('Choose a valid enquiry status.')
  }

  const safeData = sanitizeEnquiryData(data)
  const automations = await getAutomationSettings().catch(() => null)
  const followUpDate =
    safeData.followUpDate ||
    getDefaultFollowUpDate(automations?.defaultFollowUpDays)

  return addDoc(enquiryCollection, {
    ...safeData,
    name,
    status,
    notes: data.notes || '',
    followUpDate,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

/* Listen to all enquiries in real time */
export function subscribeToEnquiries(callback, onError) {
  const enquiryQuery = query(
    enquiryCollection,
    orderBy('createdAt', 'desc'),
  )

  return onSnapshot(
    enquiryQuery,
    (snapshot) => {
      const enquiries = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      callback(enquiries)
    },
    (error) => {
      console.error('Enquiry listener error:', error)

      if (onError) {
        onError(error)
      }
    },
  )
}

export function subscribeToNewEnquiryCount(callback, onError) {
  const newEnquiryQuery = query(
    enquiryCollection,
    where('status', '==', 'New'),
  )

  return onSnapshot(
    newEnquiryQuery,
    (snapshot) => callback(snapshot.size),
    (error) => {
      console.error('New enquiry count listener error:', error)
      onError?.(error)
    },
  )
}

/* Update an enquiry */
export async function updateEnquiry(id, updates) {
  if (!id) {
    throw new Error('Enquiry ID is required.')
  }

  if (
    updates.name !== undefined &&
    !updates.name?.trim()
  ) {
    throw new Error('Enquiry name is required.')
  }

  if (
    updates.status !== undefined &&
    !enquiryStatuses.has(updates.status)
  ) {
    throw new Error('Choose a valid enquiry status.')
  }

  return runTransaction(db, async (transaction) => {
    const enquiryRef = doc(db, 'enquiries', id)
    const enquirySnapshot = await transaction.get(enquiryRef)

    if (!enquirySnapshot.exists()) {
      throw new Error('Enquiry not found.')
    }

    const existingEnquiry = enquirySnapshot.data()

    // Converted enquiries cannot have their conversion data or
    // status changed through normal enquiry editing.
    if (existingEnquiry.convertedToClientId) {
      const safeUpdates = getSafeConvertedUpdates(updates)

      transaction.update(enquiryRef, {
        ...safeUpdates,
        status: 'Converted',
        updatedAt: serverTimestamp(),
      })

      return id
    }

    if (updates.status === 'Converted') {
      throw new Error(
        'Use the client conversion process to convert this enquiry.',
      )
    }

    const safeUpdates = sanitizeEnquiryData(updates)

    transaction.update(enquiryRef, {
      ...safeUpdates,
      updatedAt: serverTimestamp(),
    })

    return id
  })
}

/* Delete an enquiry */
export async function deleteEnquiry(id) {
  if (!id) {
    throw new Error('Enquiry ID is required.')
  }

  return runTransaction(db, async (transaction) => {
    const enquiryRef = doc(db, 'enquiries', id)
    const enquirySnapshot = await transaction.get(enquiryRef)

    if (!enquirySnapshot.exists()) {
      throw new Error('Enquiry not found.')
    }

    const enquiry = enquirySnapshot.data()

    if (enquiry.convertedToClientId) {
      throw new Error(
        'This enquiry has already been converted into a client and cannot be deleted.',
      )
    }

    transaction.delete(enquiryRef)

    return id
  })
}
