import { useEffect } from 'react'

const SITE_URL = import.meta.env.VITE_SITE_URL?.trim() || ''
const JSON_LD_ID = 'kiranark-seo-jsonld'

function getSiteOrigin() {
  if (!SITE_URL) return ''

  try {
    const siteUrl = new URL(SITE_URL)
    if (siteUrl.protocol !== 'https:') return ''
    return siteUrl.origin
  } catch {
    return ''
  }
}

function getCanonicalUrl(pathname, siteOrigin) {
  return siteOrigin ? new URL(pathname, `${siteOrigin}/`).href : ''
}

function setMeta(attribute, key, content) {
  let element = document.head.querySelector(
    `meta[${attribute}="${key}"]`,
  )

  if (!content) {
    element?.remove()
    return
  }

  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.append(element)
  }

  element.content = content
}

function setCanonical(url) {
  let element = document.head.querySelector('link[rel="canonical"]')

  if (!url) {
    element?.remove()
    return
  }

  if (!element) {
    element = document.createElement('link')
    element.rel = 'canonical'
    document.head.append(element)
  }

  element.href = url
}

function absoluteImageUrl(image) {
  try {
    return new URL(image || '/kiranark-luxury-logo.png', window.location.href)
      .href
  } catch {
    return ''
  }
}

function normalizeDescription(description) {
  const text = String(description || '').replace(/\s+/g, ' ').trim()
  if (text.length <= 160) return text

  const shortened = text.slice(0, 157)
  const lastSpace = shortened.lastIndexOf(' ')
  return `${shortened.slice(0, lastSpace > 0 ? lastSpace : 157)}...`
}

export function useSeoMetadata({
  title,
  description,
  image,
  type = 'website',
  noIndex = false,
  structuredData,
}) {
  useEffect(() => {
    const pageTitle = title || 'Wedding Photography & Films in India | KIRANARK'
    const pageDescription = normalizeDescription(
      description ||
        'KIRANARK Photography captures weddings across India with thoughtful photography and cinematic films.',
    )
    const imageUrl = absoluteImageUrl(image)
    const siteOrigin = getSiteOrigin()
    const canonicalUrl = getCanonicalUrl(window.location.pathname, siteOrigin)

    document.title = pageTitle
    setMeta('name', 'description', pageDescription)
    setMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow')
    setMeta('property', 'og:title', pageTitle)
    setMeta('property', 'og:description', pageDescription)
    setMeta('property', 'og:type', type)
    setMeta('property', 'og:image', imageUrl)
    setMeta('property', 'og:image:alt', 'Wedding photography by KIRANARK Photography')
    setMeta('property', 'og:url', canonicalUrl)
    setMeta('property', 'og:site_name', 'KIRANARK Photography')
    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', pageTitle)
    setMeta('name', 'twitter:description', pageDescription)
    setMeta('name', 'twitter:image', imageUrl)
    setMeta('name', 'twitter:image:alt', 'Wedding photography by KIRANARK Photography')
    setCanonical(canonicalUrl)

    let schemaElement = document.getElementById(JSON_LD_ID)
    if (!structuredData) {
      schemaElement?.remove()
      return
    }

    if (!schemaElement) {
      schemaElement = document.createElement('script')
      schemaElement.id = JSON_LD_ID
      schemaElement.type = 'application/ld+json'
      document.head.append(schemaElement)
    }

    const schema = {
      ...structuredData,
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
      ...(siteOrigin
        ? { logo: new URL('/kiranark-luxury-logo.png', siteOrigin).href }
        : {}),
    }
    schemaElement.textContent = JSON.stringify(schema).replace(/</g, '\\u003c')
  }, [title, description, image, type, noIndex, structuredData])
}
