
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const filmsCollection = collection(db, 'films')

function validateRequired(value, fieldName) {
  if (!String(value ?? '').trim()) {
    throw new Error(`${fieldName} is required.`)
  }
}

function validateStatus(status) {
  if (!['Draft', 'Published'].includes(status)) {
    throw new Error('Invalid film status.')
  }
}

function normalizeFilmData(data) {
  const title = String(data.title || '').trim()
  const description = String(data.description || '').trim()
  const category = String(data.category || '').trim()
  const videoUrl = String(data.videoUrl || '').trim()
  const thumbnailUrl = String(data.thumbnailUrl || '').trim()
  const status = data.status || 'Draft'

  validateRequired(title, 'Film title')
  validateRequired(category, 'Category')
  validateRequired(videoUrl, 'Video URL')
  validateRequired(thumbnailUrl, 'Thumbnail URL')
  validateStatus(status)

  const displayOrder = Number(data.displayOrder ?? 0)

  if (!Number.isFinite(displayOrder) || displayOrder < 0) {
    throw new Error('Display order must be a valid non-negative number.')
  }

  return {
    title,
    description,
    category,
    videoUrl,
    thumbnailUrl,
    featured: Boolean(data.featured),
    displayOrder,
    status,
  }
}

export function subscribeToFilms(callback, onError) {
  const filmsQuery = query(
    filmsCollection,
    orderBy('displayOrder', 'asc')
  )

  return onSnapshot(
    filmsQuery,
    (snapshot) => {
      const films = snapshot.docs.map((filmDoc) => ({
        id: filmDoc.id,
        ...filmDoc.data(),
      }))

      callback(films)
    },
    (error) => {
      console.error('Films subscription failed:', error)
      onError?.(error)
    }
  )
}

export async function addFilm(data) {
  const filmData = normalizeFilmData(data)

  return addDoc(filmsCollection, {
    ...filmData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

export async function updateFilm(filmId, data) {
  validateRequired(filmId, 'Film ID')

  const filmData = normalizeFilmData(data)

  return updateDoc(doc(db, 'films', filmId), {
    ...filmData,
    updatedAt: serverTimestamp(),
  })
}

export async function deleteFilm(filmId) {
  validateRequired(filmId, 'Film ID')

  return deleteDoc(doc(db, 'films', filmId))
}
