
import {
  collection,
  doc,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
  orderBy,
  getDocs,
  where,
  limit,
  writeBatch,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

// Firestore collections
const categoriesRef = collection(db, 'photographyCategories')
const galleriesRef = collection(db, 'photographyGalleries')

// ------------------------------
// HELPERS
// ------------------------------

function validateRequired(value, message) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(message)
  }
}

function validateStatus(status) {
  if (!['Draft', 'Published'].includes(status)) {
    throw new Error('Status must be Draft or Published.')
  }
}

function getDisplayOrder(value) {
  const order = Number(value)
  return Number.isFinite(order) ? order : 0
}

function createSlug(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

// ------------------------------
// PHOTOGRAPHY CATEGORIES
// ------------------------------

export function subscribeToPhotographyCategories(callback, onError) {
  const categoriesQuery = query(
    categoriesRef,
    orderBy('displayOrder', 'asc'),
  )

  return onSnapshot(
    categoriesQuery,
    (snapshot) => {
      callback(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })),
      )
    },
    onError,
  )
}

function prepareCategoryData(data) {
  validateRequired(data.name, 'Please enter a category name.')

  const status = data.status || 'Published'
  validateStatus(status)

  return {
    name: data.name.trim(),
    slug: data.slug?.trim() || createSlug(data.name),
    description: data.description?.trim() || '',
    coverImage: data.coverImage?.trim() || '',
    displayOrder: getDisplayOrder(data.displayOrder),
    status,
    updatedAt: serverTimestamp(),
  }
}

export async function addPhotographyCategory(data) {
  return addDoc(categoriesRef, {
    ...prepareCategoryData(data),
    createdAt: serverTimestamp(),
  })
}

export async function updatePhotographyCategory(categoryId, data) {
  if (!categoryId) {
    throw new Error('Category ID is required.')
  }

  return updateDoc(
    doc(db, 'photographyCategories', categoryId),
    prepareCategoryData(data),
  )
}

export async function deletePhotographyCategory(categoryId) {
  if (!categoryId) {
    throw new Error('Category ID is required.')
  }

  // Prevent deletion while galleries are using this category.
  const linkedGalleriesQuery = query(
    galleriesRef,
    where('categoryId', '==', categoryId),
    limit(1),
  )

  const linkedGalleries = await getDocs(linkedGalleriesQuery)

  if (!linkedGalleries.empty) {
    throw new Error(
      'This category contains galleries. Move or delete those galleries before deleting the category.',
    )
  }

  return deleteDoc(doc(db, 'photographyCategories', categoryId))
}

// ------------------------------
// PHOTOGRAPHY GALLERIES
// ------------------------------

export function subscribeToPhotographyGalleries(callback, onError) {
  const galleriesQuery = query(
    galleriesRef,
    orderBy('displayOrder', 'asc'),
  )

  return onSnapshot(
    galleriesQuery,
    (snapshot) => {
      callback(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })),
      )
    },
    onError,
  )
}

function prepareGalleryData(data) {
  validateRequired(data.title, 'Please enter a gallery title.')
  validateRequired(data.categoryId, 'Please select a photography category.')

  const status = data.status || 'Draft'
  validateStatus(status)

  return {
    title: data.title.trim(),
    categoryId: data.categoryId,
    categoryName: data.categoryName?.trim() || '',
    description: data.description?.trim() || '',
    coverImage: data.coverImage?.trim() || '',
    displayOrder: getDisplayOrder(data.displayOrder),
    featured: Boolean(data.featured),
    status,
    updatedAt: serverTimestamp(),
  }
}

export async function addPhotographyGallery(data) {
  return addDoc(galleriesRef, {
    ...prepareGalleryData(data),
    createdAt: serverTimestamp(),
  })
}

export async function updatePhotographyGallery(galleryId, data) {
  if (!galleryId) {
    throw new Error('Gallery ID is required.')
  }

  return updateDoc(
    doc(db, 'photographyGalleries', galleryId),
    prepareGalleryData(data),
  )
}

export async function deletePhotographyGallery(galleryId) {
  if (!galleryId) {
    throw new Error('Gallery ID is required.')
  }

  const photosRef = collection(
    db,
    'photographyGalleries',
    galleryId,
    'photos',
  )

  // Delete photos in batches before deleting the gallery.
  // Firestore allows a maximum of 500 writes per batch.
  while (true) {
    const photosSnapshot = await getDocs(
      query(photosRef, limit(400)),
    )

    if (photosSnapshot.empty) {
      break
    }

    const batch = writeBatch(db)

    photosSnapshot.docs.forEach((photo) => {
      batch.delete(photo.ref)
    })

    await batch.commit()

    if (photosSnapshot.size < 400) {
      break
    }
  }

  return deleteDoc(
    doc(db, 'photographyGalleries', galleryId),
  )
}

// ------------------------------
// GALLERY PHOTOS
// ------------------------------

export function subscribeToGalleryPhotos(galleryId, callback, onError) {
  if (!galleryId) {
    throw new Error('Gallery ID is required.')
  }

  const photosRef = collection(
    db,
    'photographyGalleries',
    galleryId,
    'photos',
  )

  const photosQuery = query(
    photosRef,
    orderBy('displayOrder', 'asc'),
  )

  return onSnapshot(
    photosQuery,
    (snapshot) => {
      callback(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })),
      )
    },
    onError,
  )
}

function preparePhotoData(data) {
  validateRequired(data.imageUrl, 'Please provide a photograph URL.')

  return {
    imageUrl: data.imageUrl.trim(),
    caption: data.caption?.trim() || '',
    altText: data.altText?.trim() || '',
    displayOrder: getDisplayOrder(data.displayOrder),
    updatedAt: serverTimestamp(),
  }
}

export async function addGalleryPhoto(galleryId, data) {
  if (!galleryId) {
    throw new Error('Gallery ID is required.')
  }

  const photosRef = collection(
    db,
    'photographyGalleries',
    galleryId,
    'photos',
  )

  return addDoc(photosRef, {
    ...preparePhotoData(data),
    createdAt: serverTimestamp(),
  })
}

export async function updateGalleryPhoto(galleryId, photoId, data) {
  if (!galleryId || !photoId) {
    throw new Error('Gallery and photograph IDs are required.')
  }

  return updateDoc(
    doc(db, 'photographyGalleries', galleryId, 'photos', photoId),
    preparePhotoData(data),
  )
}

export async function deleteGalleryPhoto(galleryId, photoId) {
  if (!galleryId || !photoId) {
    throw new Error('Gallery and photograph IDs are required.')
  }

  return deleteDoc(
    doc(db, 'photographyGalleries', galleryId, 'photos', photoId),
  )
}
