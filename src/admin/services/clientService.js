import {
  collection,
  addDoc,
  onSnapshot,
  doc,
  getDoc,
  serverTimestamp,
  runTransaction,
  query,
  where,
  getDocs,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const clientsRef = collection(db, 'clients')
const bookingsRef = collection(db, 'bookings')
const contractsRef = collection(db, 'contracts')

function normalizePhone(value) {
  return String(value || '').replace(/\D/g, '')
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase()
}

export function subscribeToClients(callback, onError) {
  return onSnapshot(
    clientsRef,
    (snapshot) => {
      const clients = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      callback(clients)
    },
    onError,
  )
}

export async function createClient(data) {
  return addDoc(clientsRef, {
    ...data,
    status: data.status || 'Active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

/**
 * Update a client and synchronize their contact details
 * to every linked booking and contract.
 */
export async function updateClient(clientId, data) {
  const clientRef = doc(db, 'clients', clientId)

  const contactFields = ['name', 'phone', 'email']
  const contactUpdates = {}

  contactFields.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(data, field)) {
      contactUpdates[field] = data[field] || ''
    }
  })

  return runTransaction(db, async (transaction) => {
    const clientSnapshot = await transaction.get(clientRef)

    if (!clientSnapshot.exists()) {
      throw new Error('Client not found.')
    }

    const bookingsQuery = query(
      bookingsRef,
      where('clientId', '==', clientId),
    )

    const contractsQuery = query(
      contractsRef,
      where('clientId', '==', clientId),
    )

    const [bookingsSnapshot, contractsSnapshot] = await Promise.all([
      transaction.get(bookingsQuery),
      transaction.get(contractsQuery),
    ])

    transaction.update(clientRef, {
      ...data,
      updatedAt: serverTimestamp(),
    })

    if (Object.keys(contactUpdates).length > 0) {
      bookingsSnapshot.docs.forEach((booking) => {
        transaction.update(booking.ref, {
          clientName:
            contactUpdates.name ??
            booking.data().clientName ??
            '',
          phone:
            contactUpdates.phone ??
            booking.data().phone ??
            '',
          email:
            contactUpdates.email ??
            booking.data().email ??
            '',
          updatedAt: serverTimestamp(),
        })
      })

      contractsSnapshot.docs.forEach((contract) => {
        transaction.update(contract.ref, {
          clientName:
            contactUpdates.name ??
            contract.data().clientName ??
            '',
          phone:
            contactUpdates.phone ??
            contract.data().phone ??
            '',
          email:
            contactUpdates.email ??
            contract.data().email ??
            '',
          updatedAt: serverTimestamp(),
        })
      })
    }
  })
}

/**
 * A client cannot be deleted while bookings or contracts
 * are still linked to their record.
 */

export async function deleteClient(clientId) {
  if (!clientId) {
    throw new Error('Invalid client ID.')
  }

  const clientRef = doc(db, 'clients', clientId)

  // Check for linked records outside the transaction.
  const bookingsQuery = query(
    bookingsRef,
    where('clientId', '==', clientId),
  )

  const contractsQuery = query(
    contractsRef,
    where('clientId', '==', clientId),
  )

  const [bookingsSnapshot, contractsSnapshot] = await Promise.all([
    getDocs(bookingsQuery),
    getDocs(contractsQuery),
  ])

  if (!bookingsSnapshot.empty || !contractsSnapshot.empty) {
    throw new Error(
      'This client has linked bookings or contracts. Remove those links before deleting the client.',
    )
  }

  // Verify the client still exists before deleting.
  return runTransaction(db, async (transaction) => {
    const clientSnapshot = await transaction.get(clientRef)

    if (!clientSnapshot.exists()) {
      throw new Error('Client not found.')
    }

    transaction.delete(clientRef)
  })
}


/**
 * Convert an enquiry into a client.
 * Prevents repeated conversion and checks for duplicate
 * phone numbers or email addresses.
 */


/**
 * Find an existing client matching an enquiry's phone or email.
 * Used to show the user a confirmation before linking.
 */
export async function findMatchingClientForEnquiry(enquiryId) {
  const enquiryRef = doc(db, 'enquiries', enquiryId)
  const enquirySnapshot = await getDoc(enquiryRef)

  if (!enquirySnapshot.exists()) {
    throw new Error('Enquiry not found.')
  }

  const enquiry = enquirySnapshot.data()
  const enquiryPhone = normalizePhone(enquiry.phone)
  const enquiryEmail = normalizeEmail(enquiry.email)

  const clientsSnapshot = await getDocs(clientsRef)

  const match = clientsSnapshot.docs.find((clientDoc) => {
    const existing = clientDoc.data()

    const existingPhone = normalizePhone(existing.phone)
    const existingEmail = normalizeEmail(existing.email)

    const phoneMatch =
      enquiryPhone.length >= 7 &&
      existingPhone.length >= 7 &&
      enquiryPhone === existingPhone

    const emailMatch =
      enquiryEmail.length > 0 &&
      existingEmail.length > 0 &&
      enquiryEmail === existingEmail

    return phoneMatch || emailMatch
  })

  if (!match) return null

  return {
    id: match.id,
    ...match.data(),
  }
}

/**
 * Convert an enquiry into a new client or link it
 * to an existing client after explicit confirmation.
 */
export async function convertEnquiryToClient(
  enquiryId,
  existingClientId = null,
) {
  if (!enquiryId) {
    throw new Error('Invalid enquiry ID.')
  }

  // Protect against creating a duplicate if a matching
  // client appeared after the confirmation screen opened.
  if (!existingClientId) {
    const duplicate = await findMatchingClientForEnquiry(enquiryId)

    if (duplicate) {
      throw new Error(
        `An existing client named ${duplicate.name || 'Unnamed client'} was found. Please confirm linking to this client.`,
      )
    }
  }

  const enquiryRef = doc(db, 'enquiries', enquiryId)
  const newClientRef = doc(db, 'clients', `enquiry_${enquiryId}`)

  const targetClientRef = existingClientId
    ? doc(db, 'clients', existingClientId)
    : newClientRef

  return runTransaction(db, async (transaction) => {
    const enquirySnapshot = await transaction.get(enquiryRef)
    const targetClientSnapshot = await transaction.get(targetClientRef)

    if (!enquirySnapshot.exists()) {
      throw new Error('Enquiry not found.')
    }

    const enquiry = enquirySnapshot.data()

    if (enquiry.status === 'Converted' || enquiry.convertedToClientId) {
      throw new Error('This enquiry has already been converted.')
    }

    if (existingClientId) {
      if (!targetClientSnapshot.exists()) {
        throw new Error('The selected existing client no longer exists.')
      }

      const existing = targetClientSnapshot.data()

      const phoneMatch =
        normalizePhone(enquiry.phone).length >= 7 &&
        normalizePhone(enquiry.phone) === normalizePhone(existing.phone)

      const emailMatch =
        normalizeEmail(enquiry.email).length > 0 &&
        normalizeEmail(enquiry.email) === normalizeEmail(existing.email)

      if (!phoneMatch && !emailMatch) {
        throw new Error(
          'The selected client no longer matches this enquiry.',
        )
      }

      transaction.update(enquiryRef, {
        status: 'Confirmed',
        convertedToClientId: targetClientRef.id,
        updatedAt: serverTimestamp(),
      })

      return targetClientRef.id
    }

    if (targetClientSnapshot.exists()) {
      throw new Error('A client record already exists for this enquiry.')
    }

    const clientData = {
      name: enquiry.name || '',
      phone: enquiry.phone || '',
      email: enquiry.email || '',
      eventType: enquiry.eventType || '',
      eventDate: enquiry.eventDate || '',
      venue: enquiry.venue || '',
      photographyRequirements: enquiry.photographyRequirements || '',
      additionalMessage: enquiry.additionalMessage || '',
      packageName: enquiry.packageName || enquiry.package || '',
      totalAmount: Number(enquiry.totalAmount || enquiry.budget || 0),
      advancePaid: Number(enquiry.advancePaid || 0),
      notes: enquiry.additionalMessage || enquiry.notes || '',
      status: 'Active',
      sourceEnquiryId: enquiryId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }

    transaction.set(newClientRef, clientData)

    transaction.update(enquiryRef, {
      status: 'Confirmed',
      convertedToClientId: newClientRef.id,
      updatedAt: serverTimestamp(),
    })

    return newClientRef.id
  })
}

