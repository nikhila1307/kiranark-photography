
import {
  doc,
  collection,
  onSnapshot,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

// Website settings
const settingsRef = doc(db, 'websiteContent', 'settings')

// Wedding stories
const storiesRef = collection(db, 'websiteStories')

// ------------------------------
// WEBSITE SETTINGS
// ------------------------------

export function subscribeToWebsiteSettings(callback, onError) {
  return onSnapshot(
    settingsRef,
    (snapshot) => {
      callback(snapshot.exists() ? snapshot.data() : null)
    },
    onError,
  )
}

export async function saveWebsiteSettings(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid website settings.')
  }

  await setDoc(
    settingsRef,
    {
      ...data,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

// ------------------------------
// WEDDING STORIES
// ------------------------------

export function subscribeToWebsiteStories(callback, onError) {
  return onSnapshot(
    storiesRef,
    (snapshot) => {
      const stories = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }))

      stories.sort((a, b) => {
        const orderA = Number(a.displayOrder ?? 0)
        const orderB = Number(b.displayOrder ?? 0)

        return orderA - orderB
      })

      callback(stories)
    },
    onError,
  )
}

function validateStory(data) {
  if (!data.title?.trim()) {
    throw new Error('Please enter the wedding story title.')
  }

  if (!data.location?.trim()) {
    throw new Error('Please enter the wedding location.')
  }

  if (!Array.isArray(data.images) || data.images.length === 0) {
    throw new Error('Please add at least one wedding photograph.')
  }

  if (data.images.some((image) => typeof image !== 'string' || !image.trim())) {
    throw new Error('Please check the wedding photograph URLs.')
  }
}

function prepareStoryData(data) {
  validateStory(data)

  return {
    title: data.title.trim(),
    location: data.location.trim(),
    description: data.description?.trim() || '',
    images: data.images.map((image) => image.trim()),
    displayOrder: Number(data.displayOrder) || 0,
    status: data.status || 'Draft',
    updatedAt: serverTimestamp(),
  }
}

export async function addWebsiteStory(data) {
  return addDoc(storiesRef, {
    ...prepareStoryData(data),
    createdAt: serverTimestamp(),
  })
}

export async function updateWebsiteStory(storyId, data) {
  if (!storyId) {
    throw new Error('Wedding story ID is required.')
  }

  return updateDoc(doc(db, 'websiteStories', storyId), {
    ...prepareStoryData(data),
  })
}

export async function deleteWebsiteStory(storyId) {
  if (!storyId) {
    throw new Error('Wedding story ID is required.')
  }

  return deleteDoc(doc(db, 'websiteStories', storyId))
}
