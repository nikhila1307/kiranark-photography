import {
  addDoc,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  query,
  where,
  limit,
  orderBy,
  startAfter,
  serverTimestamp,
} from 'firebase/firestore'

import { db } from '../../firebase/firebase'

const CACHE_TTL_MS = 10 * 60 * 1000
const HOME_CACHE_KEY = 'kiranark.public.home.v7'
export const defaultPublicSettings = {
  loader: {
    brandName: 'KIRANARK PHOTOGRAPHY',
    descriptor: 'WEDDING PHOTOGRAPHY & FILMS',
    images: [
      'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=2400&q=90',
      'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2400&q=90',
      'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=2400&q=90',
    ],
    enterText: 'Discover the Moments',
  },
  navigation: {
    brandName: 'KIRANARK',
    inquiryText: 'INQUIRE',
    footerDescriptor: 'WEDDING PHOTOGRAPHY & FILMS',
    location: 'India · Worldwide',
    mobileCta: 'BEGIN YOUR INQUIRY',
  },
  storiesHero: {
    eyebrow: 'KIRANARK / THE ARCHIVE',
    overline: 'WEDDINGS, HONESTLY REMEMBERED',
    title: 'The way',
    italicTitle: 'it felt.',
    subtitle: 'Stories told in light, love and life.',
    images: [],
    image: '',
  },
  archiveIntro: {
    heading: 'No two stories are alike.',
    highlightedText: 'Nor should they be.',
    description:
      'A collection of fleeting moments, extraordinary people and celebrations that deserve to be remembered differently.',
  },
  closing: {
    title: 'Your story,',
    italicTitle: 'beautifully told.',
    inquiryText: "LET'S TALK ABOUT YOUR WEDDING",
    contactLink: 'mailto:hello@kiranark.com',
  },
  footer: {
    brandName: 'KIRANARK',
    descriptor: 'WEDDING PHOTOGRAPHY & FILMS',
    location: 'India · Worldwide',
    copyright: '© 2026 Kiran Ark Photography. All rights reserved.',
    email: 'hello@kiranark.com',
    phone: '9192837465',
    whatsapp: '9192837465',
    instagram: 'https://www.instagram.com/kiranarkphotography/',
    youtube: 'https://www.youtube.com/@kiranARK.photography',
    facebook: '',
  },
}

function readCache(key) {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null

    const parsed = JSON.parse(raw)
    if (!parsed?.savedAt || Date.now() - parsed.savedAt > CACHE_TTL_MS) {
      sessionStorage.removeItem(key)
      return null
    }

    return parsed.data
  } catch {
    return null
  }
}

function writeCache(key, data) {
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({
        savedAt: Date.now(),
        data,
      }),
    )
  } catch {
    // Ignore quota errors; the site can still fetch live data.
  }
}

function mapDocs(snapshot) {
  return snapshot.docs.map((item) => ({
    id: item.id,
    ...item.data(),
  }))
}

function sortByDisplayOrder(items) {
  return [...items].sort(
    (a, b) => Number(a.displayOrder ?? 0) - Number(b.displayOrder ?? 0),
  )
}

function mergeSettings(data) {
  if (!data) return defaultPublicSettings

  return {
    loader: {
      ...defaultPublicSettings.loader,
      images: data.loader?.images ?? defaultPublicSettings.loader.images,
    },
    navigation: { ...defaultPublicSettings.navigation, ...data.navigation },
    storiesHero: {
      ...defaultPublicSettings.storiesHero,
      images:
        data.storiesHero?.images ?? defaultPublicSettings.storiesHero.images,
      image: data.storiesHero?.image ?? defaultPublicSettings.storiesHero.image,
    },
    archiveIntro: defaultPublicSettings.archiveIntro,
    closing: defaultPublicSettings.closing,
    footer: defaultPublicSettings.footer,
  }
}

async function loadPublicSettings(fallback = defaultPublicSettings) {
  try {
    const snapshot = await getDoc(doc(db, 'websiteContent', 'settings'))
    return mergeSettings(snapshot.exists() ? snapshot.data() : null)
  } catch (error) {
    console.error('Website settings load failed:', error)
    return fallback
  }
}

async function safeQuery(runQuery) {
  try {
    return mapDocs(await runQuery())
  } catch (error) {
    console.error('Public content query failed:', error)
    return []
  }
}

function sortTestimonials(testimonials) {
  return [...testimonials].sort(
    (a, b) => Number(b.featured) - Number(a.featured),
  )
}

export async function loadPublicTestimonials() {
  try {
    const snapshot = await getDocs(
      query(
        collection(db, 'testimonials'),
        where('status', '==', 'Active'),
        limit(8),
      ),
    )

    return sortTestimonials(mapDocs(snapshot))
  } catch (error) {
    console.error('Public testimonials load failed:', error)
    return null
  }
}

export async function loadPublicHomeContent({
  force = false,
  onSettingsLoaded,
} = {}) {
  const testimonialsPromise = loadPublicTestimonials()

  if (!force) {
    const cached = readCache(HOME_CACHE_KEY)
    if (cached) {
      onSettingsLoaded?.(cached.settings)
      const [settings, liveTestimonials] = await Promise.all([
        loadPublicSettings(cached.settings || defaultPublicSettings),
        testimonialsPromise,
      ])
      onSettingsLoaded?.(settings)
      const content = {
        ...cached,
        settings,
        testimonials: liveTestimonials ?? cached.testimonials ?? [],
      }
      writeCache(HOME_CACHE_KEY, content)
      return content
    }
  }

  const [
    settingsSnapshot,
    stories,
    films,
    testimonials,
    packages,
    categories,
    galleries,
  ] = await Promise.all([
    loadPublicSettings().then((settings) => {
      onSettingsLoaded?.(settings)
      return settings
    }),
    safeQuery(() =>
      getDocs(
        query(
          collection(db, 'websiteStories'),
          where('status', '==', 'Published'),
          limit(12),
        ),
      ),
    ),
    safeQuery(() =>
      getDocs(
        query(
          collection(db, 'films'),
          where('status', '==', 'Published'),
        ),
      ),
    ),
    testimonialsPromise,
    safeQuery(() =>
      getDocs(
        query(
          collection(db, 'packages'),
          where('status', '==', 'Active'),
          limit(12),
        ),
      ),
    ),
    safeQuery(() =>
      getDocs(
        query(
          collection(db, 'photographyCategories'),
          where('status', '==', 'Published'),
          limit(12),
        ),
      ),
    ),
    safeQuery(() =>
      getDocs(
        query(
          collection(db, 'photographyGalleries'),
          where('status', '==', 'Published'),
          limit(16),
        ),
      ),
    ),
  ])

  const content = {
    settings: settingsSnapshot,
    stories: sortByDisplayOrder(stories),
    films: sortByDisplayOrder(films),
    testimonials: testimonials || [],
    packages: packages.sort(
      (a, b) => Number(b.featured) - Number(a.featured),
    ),
    categories: sortByDisplayOrder(categories),
    galleries: sortByDisplayOrder(galleries),
  }

  writeCache(HOME_CACHE_KEY, content)
  return content
}

export async function loadPublicStory(storyId) {
  if (!storyId) return null

  const home = await loadPublicHomeContent()
  const cachedStory = home.stories.find((story) => story.id === storyId)
  if (cachedStory) return cachedStory

  try {
    const snapshot = await getDoc(doc(db, 'websiteStories', storyId))
    if (!snapshot.exists()) return null

    const story = { id: snapshot.id, ...snapshot.data() }
    return story.status === 'Published' ? story : null
  } catch (error) {
    console.error('Public story load failed:', error)
    return null
  }
}

export const PUBLIC_GALLERY_PAGE_SIZE = 24

async function loadGalleryPhotoPage(galleryId, cursor = null) {
  const photoCollection = collection(
    db,
    'photographyGalleries',
    galleryId,
    'photos',
  )
  const constraints = [orderBy('displayOrder', 'asc')]
  if (cursor) constraints.push(startAfter(cursor))
  constraints.push(limit(PUBLIC_GALLERY_PAGE_SIZE + 1))

  try {
    const snapshot = await getDocs(query(photoCollection, ...constraints))
    const visibleDocs = snapshot.docs.slice(0, PUBLIC_GALLERY_PAGE_SIZE)

    return {
      photos: visibleDocs.map((item) => ({
        id: item.id,
        ...item.data(),
      })),
      lastVisible: visibleDocs[visibleDocs.length - 1] || null,
      hasNextPage: snapshot.docs.length > PUBLIC_GALLERY_PAGE_SIZE,
    }
  } catch (error) {
    console.error('Public gallery photographs load failed:', error)
    throw new Error('Unable to load photographs for this gallery.', {
      cause: error,
    })
  }
}

export async function loadPublicGallery(galleryId) {
  if (!galleryId) return null

  let gallerySnapshot

  try {
    gallerySnapshot = await getDoc(
      doc(db, 'photographyGalleries', galleryId),
    )
  } catch (error) {
    console.error('Public gallery load failed:', error)
    throw new Error('Unable to load this gallery. Please try again.', {
      cause: error,
    })
  }

  if (!gallerySnapshot.exists()) return null

  const gallery = {
    id: gallerySnapshot.id,
    ...gallerySnapshot.data(),
  }

  if (gallery.status !== 'Published') return null

  try {
    const photoCollection = collection(
      db,
      'photographyGalleries',
      galleryId,
      'photos',
    )
    const [photoPage, countSnapshot] = await Promise.all([
      loadGalleryPhotoPage(galleryId),
      getCountFromServer(photoCollection),
    ])

    return {
      gallery,
      ...photoPage,
      totalPhotos: countSnapshot.data().count,
    }
  } catch (error) {
    console.error('Public gallery content load failed:', error)
    throw new Error('Unable to load this gallery. Please try again.', {
      cause: error,
    })
  }
}

export async function loadPublicGalleryPage(galleryId, cursor) {
  if (!galleryId) {
    throw new Error('A gallery ID is required.')
  }

  return loadGalleryPhotoPage(galleryId, cursor)
}

export async function createPublicEnquiry(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Please check your enquiry details and try again.')
  }

  const eventTypes = [
    'Wedding',
    'Pre-Wedding',
    'Engagement',
    'Reception',
    'Maternity',
    'Birthday',
    'Other',
  ]
  const name = String(data.name || '').trim()
  const email = String(data.email || '').trim()
  const phone = String(data.phone || '').trim()
  const eventType = String(data.eventType || '').trim()
  const eventDate = String(data.eventDate || '').trim()
  const venue = String(data.venue || '').trim()
  const photographyRequirements = String(
    data.photographyRequirements || '',
  ).trim()
  const additionalMessage = String(data.additionalMessage || '').trim()
  const packageName = String(data.packageName || '').trim()
  const phoneDigits = phone.replace(/\D/g, '')

  if (!name || name.length > 120) {
    throw new Error('Enter your full name (up to 120 characters).')
  }
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254
  ) {
    throw new Error('Enter a valid email address.')
  }
  if (
    !/^[+()\d\s.-]{7,40}$/.test(phone) ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15
  ) {
    throw new Error('Enter a valid mobile number.')
  }
  if (!eventTypes.includes(eventType)) {
    throw new Error('Choose a valid event type.')
  }
  const parsedEventDate = new Date(`${eventDate}T00:00:00.000Z`)
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(eventDate) ||
    Number.isNaN(parsedEventDate.getTime()) ||
    parsedEventDate.toISOString().slice(0, 10) !== eventDate
  ) {
    throw new Error('Choose a valid event date.')
  }
  if (!venue || venue.length > 200) {
    throw new Error('Enter the event location (up to 200 characters).')
  }
  if (
    !photographyRequirements ||
    photographyRequirements.length > 1000
  ) {
    throw new Error('Describe your photography requirements (up to 1,000 characters).')
  }
  if (additionalMessage.length > 2000 || packageName.length > 120) {
    throw new Error('Some enquiry details are too long. Please shorten them and try again.')
  }
  if (String(data.company || '').trim()) {
    throw new Error('Unable to send your enquiry. Please try again.')
  }

  let settingsSnapshot
  try {
    settingsSnapshot = await getDoc(
      doc(db, 'websiteContent', 'publicSettings'),
    )
  } catch (error) {
    console.error('Public enquiry settings check failed:', error)
    throw new Error(
      'Unable to verify enquiry availability. Please try again shortly.',
      { cause: error },
    )
  }
  if (
    settingsSnapshot.exists() &&
    settingsSnapshot.data().publicEnquiryEnabled === false
  ) {
    throw new Error(
      'The studio is not accepting enquiries right now. Please contact us directly.',
    )
  }

  try {
    return await addDoc(collection(db, 'enquiries'), {
      name,
      email,
      phone,
      eventType,
      eventDate,
      venue,
      photographyRequirements,
      additionalMessage,
      packageName,
      company: '',
      notes: '',
      followUpDate: '',
      status: 'New',
      source: 'website',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  } catch (error) {
    console.error('Public enquiry Firestore write failed:', error)
    if (error.code === 'permission-denied') {
      throw new Error(
        'We could not submit your enquiry right now. Please try again later or contact the studio directly.',
        { cause: error },
      )
    }
    if (error.code === 'unavailable') {
      throw new Error(
        'The enquiry service is temporarily unavailable. Please check your connection and try again.',
        { cause: error },
      )
    }
    throw new Error('Unable to send your enquiry. Please try again.', {
      cause: error,
    })
  }
}
