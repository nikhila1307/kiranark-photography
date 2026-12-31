
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const testimonialsRef = collection(db, 'testimonials')

export function subscribeToTestimonials(callback, onError) {
  return onSnapshot(
    testimonialsRef,
    (snapshot) => {
      const testimonials = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      testimonials.sort((a, b) => {
        if (a.featured !== b.featured) {
          return Number(b.featured) - Number(a.featured)
        }

        const dateA = a.createdAt?.toDate?.()?.getTime() || 0
        const dateB = b.createdAt?.toDate?.()?.getTime() || 0

        return dateB - dateA
      })

      callback(testimonials)
    },
    onError,
  )
}

function validateTestimonial(data, { requirePhoto = false } = {}) {
  if (!data.clientName?.trim()) {
    throw new Error('Please enter the client name.')
  }

  if (!data.content?.trim()) {
    throw new Error('Please enter the testimonial.')
  }

  const rating = Number(data.rating)

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Rating must be between 1 and 5.')
  }

  if (requirePhoto && !String(data.photo || '').trim()) {
    throw new Error('Please add a photo for this testimonial.')
  }
}

function prepareTestimonialData(data, options) {
  validateTestimonial(data, options)

  return {
    clientName: data.clientName.trim(),
    designation: data.designation?.trim() || '',
    eventType: data.eventType?.trim() || '',
    content: data.content.trim(),
    photo: String(data.photo || '').trim(),
    rating: Number(data.rating),
    featured: Boolean(data.featured),
    status: data.status || 'Active',
    updatedAt: serverTimestamp(),
  }
}

export async function addTestimonial(data) {
  return addDoc(testimonialsRef, {
    ...prepareTestimonialData(data, { requirePhoto: true }),
    createdAt: serverTimestamp(),
  })
}

export async function updateTestimonial(testimonialId, data) {
  if (!testimonialId) {
    throw new Error('Testimonial ID is required.')
  }

  return updateDoc(doc(db, 'testimonials', testimonialId), {
    ...prepareTestimonialData(data, {
      requirePhoto: data.requirePhoto === true,
    }),
  })
}

export async function deleteTestimonial(testimonialId) {
  if (!testimonialId) {
    throw new Error('Testimonial ID is required.')
  }

  return deleteDoc(doc(db, 'testimonials', testimonialId))
}
