import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

// Stored beside existing website content so current admin Firestore
// access can read and write these documents on the Spark plan.
const profileRef = doc(db, 'websiteContent', 'studioProfile')
const automationsRef = doc(db, 'websiteContent', 'automations')
const publicSettingsRef = doc(db, 'websiteContent', 'publicSettings')

const CACHE_TTL_MS = 5 * 60 * 1000

let automationsCache = {
  data: null,
  loadedAt: 0,
}

export const defaultStudioProfile = {
  studioName: 'KIRANARK',
  tagline: 'Wedding Photography & Films',
  email: 'hello@kiranark.com',
  phone: '',
  address: '',
  state: '',
  location: 'India · Worldwide',
  gstin: '',
  websiteUrl: '',
}

export const defaultAutomations = {
  autoCreateProject: true,
  autoCreateContract: true,
  defaultFollowUpDays: 2,
  publicEnquiryEnabled: true,
}

function mergeProfile(data) {
  return {
    ...defaultStudioProfile,
    ...(data || {}),
  }
}

function mergeAutomations(data) {
  const followUpDays = Number(data?.defaultFollowUpDays)

  return {
    ...defaultAutomations,
    ...(data || {}),
    defaultFollowUpDays:
      Number.isFinite(followUpDays) && followUpDays >= 0
        ? followUpDays
        : defaultAutomations.defaultFollowUpDays,
    autoCreateProject: data?.autoCreateProject !== false,
    autoCreateContract: data?.autoCreateContract !== false,
    publicEnquiryEnabled: data?.publicEnquiryEnabled !== false,
  }
}

export async function getStudioProfile() {
  const snapshot = await getDoc(profileRef)
  return mergeProfile(snapshot.exists() ? snapshot.data() : null)
}

export async function saveStudioProfile(data) {
  const profile = mergeProfile(data)

  await setDoc(
    profileRef,
    {
      studioName: String(profile.studioName || '').trim() || defaultStudioProfile.studioName,
      tagline: String(profile.tagline || '').trim(),
      email: String(profile.email || '').trim(),
      phone: String(profile.phone || '').trim(),
      address: String(profile.address || '').trim(),
      state: String(profile.state || '').trim(),
      location: String(profile.location || '').trim(),
      gstin: String(profile.gstin || '').trim(),
      websiteUrl: String(profile.websiteUrl || '').trim(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )

  return profile
}

export async function getAutomationSettings({ force = false } = {}) {
  const now = Date.now()

  if (
    !force &&
    automationsCache.data &&
    now - automationsCache.loadedAt < CACHE_TTL_MS
  ) {
    return automationsCache.data
  }

  const snapshot = await getDoc(automationsRef)
  const settings = mergeAutomations(snapshot.exists() ? snapshot.data() : null)

  automationsCache = {
    data: settings,
    loadedAt: now,
  }

  return settings
}

export async function saveAutomationSettings(data) {
  const settings = mergeAutomations(data)

  const batch = writeBatch(db)
  batch.set(
    automationsRef,
    {
      ...settings,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
  batch.set(
    publicSettingsRef,
    {
      publicEnquiryEnabled: settings.publicEnquiryEnabled,
      updatedAt: serverTimestamp(),
    },
  )
  await batch.commit()

  automationsCache = {
    data: settings,
    loadedAt: Date.now(),
  }

  return settings
}

export function getDefaultFollowUpDate(days) {
  const followUpDays = Number(days)

  if (!Number.isFinite(followUpDays) || followUpDays <= 0) {
    return ''
  }

  const date = new Date()
  date.setDate(date.getDate() + followUpDays)

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}
