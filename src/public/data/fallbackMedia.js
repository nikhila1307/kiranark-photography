export const fallbackImages = [
  'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2000&q=80',
  'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=2000&q=80',
  'https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=2000&q=80',
  'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=2000&q=80',
  'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=2000&q=80',
  'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=2000&q=80',
  'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=2000&q=80',
  'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=2000&q=80',
]

function resolveGoogleDriveImage(parsed, width) {
  if (parsed.hostname.replace(/^www\./, '') !== 'drive.google.com') return ''

  const fileId =
    parsed.pathname.match(/^\/file\/d\/([^/]+)/)?.[1] ||
    parsed.searchParams.get('id')

  if (!fileId) return ''

  const imageUrl = new URL('https://drive.google.com/thumbnail')
  imageUrl.searchParams.set('id', fileId)
  imageUrl.searchParams.set('sz', `w${width}`)
  const resourceKey = parsed.searchParams.get('resourcekey')
  if (resourceKey) imageUrl.searchParams.set('resourcekey', resourceKey)
  return imageUrl.toString()
}

export function resolveImage(
  url,
  fallback = fallbackImages[0],
  { width = 2000, quality = 80 } = {},
) {
  const source = String(url || '').trim() || fallback

  try {
    const parsed = new URL(source)
    const driveImage = resolveGoogleDriveImage(parsed, width)
    if (driveImage) return driveImage

    if (parsed.hostname.includes('unsplash.com')) {
      parsed.searchParams.set('auto', 'format')
      parsed.searchParams.set('fit', 'crop')
      parsed.searchParams.set('w', String(width))
      parsed.searchParams.set('q', String(quality))
      return parsed.toString()
    }
  } catch {
    return source
  }

  return source
}

export function resolveImageCandidates(url, widths, fallback) {
  const source = String(url || '').trim()
  if (!source) return ''

  try {
    const parsed = new URL(source)
    if (parsed.hostname.replace(/^www\./, '') === 'drive.google.com') {
      return widths
        .map((width) => {
          const image = resolveGoogleDriveImage(parsed, width)
          return image ? `${image} ${width}w` : ''
        })
        .filter(Boolean)
        .join(', ')
    }

    if (!parsed.hostname.includes('unsplash.com')) return ''
  } catch {
    return ''
  }

  return widths
    .map(
      (width) =>
        `${resolveImage(source, fallback, { width, quality: 90 })} ${width}w`,
    )
    .join(', ')
}

export const fallbackStories = [
  {
    id: 'fallback-1',
    title: 'A promise in the quiet',
    location: 'Coorg, India',
    images: [fallbackImages[0], fallbackImages[3]],
    fallback: true,
  },
  {
    id: 'fallback-2',
    title: 'Light after the rain',
    location: 'Udaipur, India',
    images: [fallbackImages[1], fallbackImages[4]],
    fallback: true,
  },
  {
    id: 'fallback-3',
    title: 'The long afternoon',
    location: 'Goa, India',
    images: [fallbackImages[2], fallbackImages[5]],
    fallback: true,
  },
]
