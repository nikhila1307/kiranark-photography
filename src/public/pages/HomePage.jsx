import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Play,
  Star,
} from 'lucide-react'

import CinematicLoader from '../components/CinematicLoader'
import PublicFooter from '../components/PublicFooter'
import PublicLayout from '../components/PublicLayout'
import { useSeoMetadata } from '../components/seoMetadata'
import Reveal from '../components/Reveal'
import {
  fallbackImages,
  fallbackStories,
  resolveImage,
  resolveImageCandidates,
} from '../data/fallbackMedia'
import {
  createPublicEnquiry,
  defaultPublicSettings,
  loadPublicHomeContent,
  loadPublicTestimonials,
} from '../services/publicContentService'

const emptyEnquiry = {
  name: '',
  email: '',
  phone: '',
  eventType: 'Wedding',
  eventDate: '',
  venue: '',
  packageName: '',
  photographyRequirements: '',
  additionalMessage: '',
  company: '',
}

const businessStructuredData = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Kiran Ark Photography',
  alternateName: 'KIRANARK',
  description:
    'Wedding photography and cinematic films for celebrations across India.',
  email: 'hello@kiranark.com',
  telephone: '+9192837465',
  areaServed: {
    '@type': 'Country',
    name: 'India',
  },
  knowsAbout: [
    'Wedding photography',
    'Wedding films',
    'Pre-wedding photography',
    'Engagement photography',
  ],
  sameAs: [
    'https://www.instagram.com/kiranarkphotography/',
    'https://www.youtube.com/@kiranARK.photography',
  ],
}

const fallbackPackages = [
  {
    id: 'collection-signature',
    category: 'Wedding',
    name: 'The Signature Day',
    description:
      'A full-day photography and film story, from the first quiet hour to the last dance.',
    price: 185000,
  },
  {
    id: 'collection-destination',
    category: 'Destination',
    name: 'The Destination Edit',
    description:
      'For celebrations that travel. Coverage shaped around the place, the people, and the pace of the weekend.',
    price: 265000,
  },
]

const fallbackTestimonials = [
  {
    id: 'quote-1',
    clientName: 'Ananya & Rohan',
    photo: fallbackImages[0],
    content:
      'They photographed the day the way it felt — unhurried, intimate, and completely ours.',
  },
  {
    id: 'quote-2',
    clientName: 'Meera & Kabir',
    photo: fallbackImages[1],
    content:
      'Every frame still feels like the afternoon itself. Soft light, real laughter, nothing staged.',
  },
]

const serviceCards = [
  {
    id: 'wedding-photography',
    eyebrow: '01 / Weddings',
    title: 'Wedding Photography',
    description:
      'Every wedding has a story worth telling. We capture the emotions, traditions, celebrations, and precious moments of your special day, creating timeless memories that last forever.',
  },
  {
    id: 'pre-wedding-photography',
    eyebrow: '02 / Before the day',
    title: 'Pre-Wedding Photography',
    description:
      'Celebrate your love story before the big day. Through creative concepts, beautiful locations, and natural moments, we create stunning photographs that reflect your unique connection.',
  },
  {
    id: 'kids-maternity',
    eyebrow: '03 / Family',
    title: 'Kids & Maternity Photography',
    description:
      "From the beautiful journey of motherhood to your little one's innocent smiles, we capture every precious milestone with creativity, warmth, and care. Memories your family will cherish forever.",
  },
  {
    id: 'corporate-photography',
    eyebrow: '04 / Business',
    title: 'Corporate Photography',
    description:
      'Make a lasting professional impression with high-quality corporate portraits, team photographs, workplace photography, and business event coverage that showcase your brand.',
  },
  {
    id: 'online-invitations',
    eyebrow: '05 / Invitations',
    title: 'Online Invitations',
    description:
      'Invite your loved ones in style with beautifully designed digital invitations. From elegant wedding invitations to creative event announcements, make every celebration special even before it begins.',
  },
  {
    id: 'birthday-event-photography',
    eyebrow: '06 / Celebrations',
    title: 'Birthday & Event Photography',
    description:
      'Capturing birthdays, anniversaries, engagements, and special celebrations.',
  },
  {
    id: 'baby-newborn-photography',
    eyebrow: '07 / New beginnings',
    title: 'Baby & Newborn Photography',
    description:
      "Preserving the adorable first days and milestones of your little one.",
  },
  {
    id: 'traditional-candid-photography',
    eyebrow: '08 / Every moment',
    title: 'Traditional & Candid Photography',
    description:
      'A perfect blend of traditional portraits and natural, spontaneous moments.',
  },
  {
    id: 'wedding-films-cinematography',
    eyebrow: '09 / In motion',
    title: 'Wedding Films & Cinematography',
    description:
      'Beautifully crafted wedding films that bring your special memories to life.',
  },
  {
    id: 'photo-albums-prints',
    eyebrow: '10 / Keepsakes',
    title: 'Photo Albums & Prints',
    description:
      'Premium-quality albums and prints to preserve your memories.',
  },
]

const quoteOrbitDuration = 30000

function getYouTubeVideoId(url) {
  if (!url) return ''

  try {
    const parsed = new URL(url)
    const host = parsed.hostname.replace(/^www\./, '')

    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || ''
    }

    if (['youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) {
      return (
        parsed.searchParams.get('v') ||
        parsed.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1] ||
        ''
      )
    }
  } catch {
    return ''
  }

  return ''
}

function filmEmbedUrl(url) {
  const youtubeId = getYouTubeVideoId(url)
  if (youtubeId) return `https://www.youtube.com/embed/${youtubeId}`

  try {
    const parsed = new URL(url)
    const host = parsed.hostname.replace(/^www\./, '')

    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const id = parsed.pathname.match(/\/(?:video\/)?(\d+)/)?.[1]
      return id ? `https://player.vimeo.com/video/${id}` : ''
    }
  } catch {
    return ''
  }

  return ''
}

function getCarouselPageSize(width, maxVisibleItems = 4) {
  return Math.max(
    1,
    Math.min(maxVisibleItems, Math.floor((width + 26) / 286)),
  )
}

function usePublicCarousel(
  itemCount,
  carouselRef,
  maxVisibleItems = 4,
  reserveVisibleSlots = false,
) {
  const [layout, setLayout] = useState(() => ({
    pageSize: reserveVisibleSlots
      ? getCarouselPageSize(window.innerWidth, maxVisibleItems)
      : Math.min(
          getCarouselPageSize(window.innerWidth, maxVisibleItems),
          Math.max(1, itemCount),
        ),
    cardWidth: 0,
    gap: 26,
  }))
  const [startIndex, setStartIndex] = useState(0)

  useLayoutEffect(() => {
    const carousel = carouselRef.current
    if (!carousel) return undefined

    function updateLayout() {
      const width = carousel.clientWidth
      const gap = width <= 640 ? 18 : 26
      const visibleSlots = getCarouselPageSize(width, maxVisibleItems)
      const pageSize = reserveVisibleSlots
        ? visibleSlots
        : Math.min(visibleSlots, Math.max(1, itemCount))
      const cardWidth = (width - gap * (pageSize - 1)) / pageSize

      setLayout((current) =>
        current.pageSize === pageSize &&
        current.gap === gap &&
        Math.abs(current.cardWidth - cardWidth) < 0.5
          ? current
          : { pageSize, cardWidth, gap },
      )
    }

    updateLayout()
    const observer = new ResizeObserver(updateLayout)
    observer.observe(carousel)

    return () => observer.disconnect()
  }, [carouselRef, itemCount, maxVisibleItems, reserveVisibleSlots])

  const maxStartIndex = Math.max(0, itemCount - layout.pageSize)
  const safeStartIndex = Math.min(startIndex, maxStartIndex)

  return {
    layout,
    pageSize: layout.pageSize,
    maxStartIndex,
    safeStartIndex,
    hasMoreItems: itemCount > layout.pageSize,
    showItem: (index) =>
      index >= safeStartIndex && index < safeStartIndex + layout.pageSize,
    previous: () => setStartIndex(safeStartIndex - 1),
    next: () => setStartIndex(safeStartIndex + 1),
  }
}

function PublicCarouselControls({
  hasMoreItems,
  safeStartIndex,
  maxStartIndex,
  itemLabel,
  onPrevious,
  onNext,
}) {
  if (!hasMoreItems) return null

  return (
    <>
      <button
        type="button"
        className="vk-carousel-nav is-previous"
        onClick={onPrevious}
        disabled={safeStartIndex === 0}
        aria-label={`Show previous ${itemLabel}`}
      >
        <ChevronLeft size={38} strokeWidth={1.4} />
      </button>
      <button
        type="button"
        className="vk-carousel-nav is-next"
        onClick={onNext}
        disabled={safeStartIndex >= maxStartIndex}
        aria-label={`Show next ${itemLabel}`}
      >
        <ChevronRight size={38} strokeWidth={1.4} />
      </button>
    </>
  )
}

function PublicFilmCard({ film, visible }) {
  const [playing, setPlaying] = useState(false)
  const youtubeId = getYouTubeVideoId(film.videoUrl)
  const fallbackThumbnail = youtubeId
    ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
    : ''
  const [thumbnailUrl, setThumbnailUrl] = useState(
    film.thumbnailUrl || fallbackThumbnail,
  )
  const embedUrl = filmEmbedUrl(film.videoUrl)

  return (
    <article
      className={`vk-film-card${film.featured ? ' is-featured' : ''}`}
      aria-hidden={!visible}
    >
      <div className="vk-film-screen">
        {playing && embedUrl ? (
          <iframe
            src={`${embedUrl}?autoplay=1`}
            title={film.title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            tabIndex={visible ? 0 : -1}
          />
        ) : (
          <>
            {thumbnailUrl ? (
              <img
                src={resolveImage(thumbnailUrl)}
                alt={`${film.title} film thumbnail`}
                loading="lazy"
                onError={() =>
                  setThumbnailUrl(
                    thumbnailUrl === fallbackThumbnail ? '' : fallbackThumbnail,
                  )
                }
              />
            ) : (
              <div className="vk-film-placeholder" aria-hidden="true">
                <Play size={30} />
              </div>
            )}
            {embedUrl ? (
              <button
                type="button"
                className="vk-film-play"
                onClick={() => setPlaying(true)}
                aria-label={`Play ${film.title}`}
                tabIndex={visible ? 0 : -1}
              >
                <Play size={22} fill="currentColor" />
              </button>
            ) : (
              <a
                className="vk-film-play"
                href={film.videoUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${film.title}`}
                tabIndex={visible ? 0 : -1}
              >
                <Play size={22} fill="currentColor" />
              </a>
            )}
          </>
        )}
        {film.featured && (
          <span className="vk-film-featured">
            <Star size={12} fill="currentColor" />
            Featured
          </span>
        )}
      </div>

      <div className="vk-film-copy">
        <p className="vk-film-category">{film.category}</p>
        <h3>{film.title}</h3>
        {film.description && <p className="vk-film-description">{film.description}</p>}
      </div>
    </article>
  )
}

function PublicFilmCarousel({ films }) {
  const carouselRef = useRef(null)
  const carousel = usePublicCarousel(films.length, carouselRef)

  return (
    <div className="vk-film-carousel" ref={carouselRef}>
      <PublicCarouselControls
        hasMoreItems={carousel.hasMoreItems}
        safeStartIndex={carousel.safeStartIndex}
        maxStartIndex={carousel.maxStartIndex}
        itemLabel="film"
        onPrevious={carousel.previous}
        onNext={carousel.next}
      />
      <div className="vk-film-window">
        <div
          className="vk-film-grid"
          style={{
            '--vk-film-card-width': `${carousel.layout.cardWidth}px`,
            '--vk-film-gap': `${carousel.layout.gap}px`,
            transform: `translate3d(-${carousel.safeStartIndex * (carousel.layout.cardWidth + carousel.layout.gap)}px, 0, 0)`,
          }}
        >
          {films.map((film, index) => (
            <Reveal
              key={film.id || film.videoUrl || index}
              className="vk-film-item"
            >
              <PublicFilmCard
                film={film}
                visible={carousel.showItem(index)}
              />
            </Reveal>
          ))}
        </div>
      </div>
    </div>
  )
}

function PublicStoryCarousel({ stories }) {
  const carouselRef = useRef(null)
  const carousel = usePublicCarousel(stories.length, carouselRef, 3)

  return (
    <div className="vk-story-carousel" ref={carouselRef}>
      <PublicCarouselControls
        hasMoreItems={carousel.hasMoreItems}
        safeStartIndex={carousel.safeStartIndex}
        maxStartIndex={carousel.maxStartIndex}
        itemLabel="story"
        onPrevious={carousel.previous}
        onNext={carousel.next}
      />
      <div className="vk-story-window">
        <div
          className="vk-story-grid"
          style={{
            '--vk-story-card-width': `${carousel.layout.cardWidth}px`,
            '--vk-story-gap': `${carousel.layout.gap}px`,
            transform: `translate3d(-${carousel.safeStartIndex * (carousel.layout.cardWidth + carousel.layout.gap)}px, 0, 0)`,
          }}
        >
          {stories.map((story, index) => {
            const visible = carousel.showItem(index)
            const card = (
              <>
                <img
                  src={resolveImage(
                    story.images?.[0] ||
                      fallbackImages[index % fallbackImages.length],
                  )}
                  alt={story.title}
                  loading="lazy"
                />
                <div className="vk-story-meta">
                  <p>{story.location}</p>
                  <h3>{story.title}</h3>
                </div>
              </>
            )

            return (
              <Reveal
                key={story.id || index}
                className="vk-story-item"
              >
                {story.fallback ? (
                  <a
                    href="#contact"
                    className="vk-story-card"
                    aria-hidden={!visible}
                    tabIndex={visible ? 0 : -1}
                  >
                    {card}
                  </a>
                ) : (
                  <Link
                    to={`/stories/${story.id}`}
                    className="vk-story-card"
                    aria-hidden={!visible}
                    tabIndex={visible ? 0 : -1}
                  >
                    {card}
                  </Link>
                )}
              </Reveal>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function PublicGalleryCarousel({ galleries }) {
  const carouselRef = useRef(null)
  const carousel = usePublicCarousel(galleries.length, carouselRef, 3, true)

  return (
    <div className="vk-gallery-carousel" ref={carouselRef}>
      <PublicCarouselControls
        hasMoreItems={carousel.hasMoreItems}
        safeStartIndex={carousel.safeStartIndex}
        maxStartIndex={carousel.maxStartIndex}
        itemLabel="gallery"
        onPrevious={carousel.previous}
        onNext={carousel.next}
      />
      <div className="vk-gallery-window">
        <div
          className="vk-gallery-grid"
          style={{
            '--vk-gallery-card-width': `${carousel.layout.cardWidth}px`,
            '--vk-gallery-gap': `${carousel.layout.gap}px`,
            transform: `translate3d(-${carousel.safeStartIndex * (carousel.layout.cardWidth + carousel.layout.gap)}px, 0, 0)`,
          }}
        >
          {galleries.map((gallery, index) => {
            const visible = carousel.showItem(index)
            const card = (
              <>
                <div className="vk-gallery-frame">
                  {gallery.coverImage ? (
                    <img
                      src={resolveImage(gallery.coverImage, undefined, {
                        width: 2400,
                        quality: 90,
                      })}
                      srcSet={resolveImageCandidates(
                        gallery.coverImage,
                        [960, 1600, 2400],
                      )}
                      sizes="(min-width: 860px) 31vw, 100vw"
                      alt={gallery.title}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="vk-gallery-placeholder" aria-hidden="true" />
                  )}
                  <span className="vk-gallery-number">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="vk-gallery-explore">Explore gallery</span>
                </div>
                <div className="vk-gallery-copy">
                  <p>{gallery.categoryName || 'Selected work'}</p>
                  <h3>{gallery.title}</h3>
                </div>
              </>
            )

            return (
              <Reveal
                key={gallery.id || index}
                className="vk-gallery-item"
              >
                {gallery.fallback ? (
                  <div className="vk-gallery-card" aria-hidden={!visible}>
                    {card}
                  </div>
                ) : (
                  <Link
                    to={`/galleries/${gallery.id}`}
                    className="vk-gallery-card"
                    aria-hidden={!visible}
                    tabIndex={visible ? 0 : -1}
                  >
                    {card}
                  </Link>
                )}
              </Reveal>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default function HomePage() {
  const [entered, setEntered] = useState(
    () => sessionStorage.getItem('kiranark.entered') === '1',
  )
  const [loaderSettings, setLoaderSettings] = useState(null)
  const [content, setContent] = useState({
    settings: defaultPublicSettings,
    stories: [],
    films: [],
    testimonials: [],
    packages: [],
    categories: [],
    galleries: [],
  })
  const [form, setForm] = useState(emptyEnquiry)
  const [sending, setSending] = useState(false)
  const sendingRef = useRef(false)
  const [formMessage, setFormMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [quoteIndex, setQuoteIndex] = useState(0)
  const [quotePaused, setQuotePaused] = useState(false)
  const [heroImageIndex, setHeroImageIndex] = useState(0)
  const quoteOrbitRef = useRef(null)
  const quoteAngleRef = useRef(0)
  const quoteIndexRef = useRef(0)
  const serviceCarouselRef = useRef(null)
  const serviceCarousel = usePublicCarousel(
    serviceCards.length,
    serviceCarouselRef,
    3,
  )

  useEffect(() => {
    let cancelled = false

    function applyContent(nextContent) {
      if (!cancelled) setContent(nextContent)
    }

    loadPublicHomeContent({
      onSettingsLoaded: (loadedSettings) => {
        if (!cancelled) setLoaderSettings(loadedSettings.loader)
      },
    })
      .then((nextContent) => {
        applyContent(nextContent)
        if (!cancelled) setLoaderSettings(nextContent.settings.loader)
      })
      .catch((error) => {
        console.error('Public homepage load failed:', error)
        if (!cancelled) setLoaderSettings(defaultPublicSettings.loader)
      })

    function refreshTestimonials() {
      if (document.visibilityState !== 'visible') return

      loadPublicTestimonials()
        .then((testimonials) => {
          if (cancelled || !testimonials) return
          setContent((current) => ({
            ...current,
            testimonials,
          }))
        })
        .catch((error) => {
          console.error('Public testimonials refresh failed:', error)
        })
    }

    window.addEventListener('focus', refreshTestimonials)
    document.addEventListener('visibilitychange', refreshTestimonials)

    return () => {
      cancelled = true
      window.removeEventListener('focus', refreshTestimonials)
      document.removeEventListener('visibilitychange', refreshTestimonials)
    }
  }, [])

  const settings = content.settings || defaultPublicSettings
  const stories = content.stories.length > 0 ? content.stories : fallbackStories
  const packages = content.packages.length > 0 ? content.packages : fallbackPackages
  const testimonials =
    content.testimonials.length > 0 ? content.testimonials : fallbackTestimonials
  const safeQuoteIndex =
    testimonials.length === 0 ? 0 : quoteIndex % testimonials.length
  const heroImages = useMemo(() => {
    const configuredImages = Array.isArray(settings.storiesHero.images)
      ? settings.storiesHero.images.filter(
          (image) => typeof image === 'string' && image.trim(),
        )
      : []
    const selectedImages =
      configuredImages.length > 0
        ? configuredImages
        : [
            settings.storiesHero.image ||
              stories[0]?.images?.[0] ||
              settings.loader.images?.[0] ||
              fallbackImages[0],
          ]

    return selectedImages.map((image) => resolveImage(image.trim()))
  }, [settings.loader.images, settings.storiesHero, stories])
  useSeoMetadata({
    title: 'Wedding Photography & Films in India | KIRANARK',
    description:
      'KIRANARK Photography captures weddings across India with thoughtful photography and cinematic films. Explore real wedding stories, films and galleries.',
    image: heroImages[0],
    structuredData: businessStructuredData,
  })
  const activeHeroImageIndex = heroImageIndex % heroImages.length

  useEffect(() => {
    if (
      heroImages.length < 2 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return undefined
    }

    const interval = window.setInterval(
      () =>
        setHeroImageIndex((index) => (index + 1) % heroImages.length),
      7000,
    )

    return () => window.clearInterval(interval)
  }, [heroImages])

  const stripImages = useMemo(() => {
    const imageSources = [
      ...stories.map((story) =>
        (Array.isArray(story.images) ? story.images : []).filter(Boolean),
      ),
      content.galleries
      .map((gallery) => gallery.coverImage)
        .filter(Boolean),
    ]
    const maxImagesPerSource = Math.max(
      0,
      ...imageSources.map((source) => source.length),
    )
    const contentImages = []

    for (let index = 0; index < maxImagesPerSource; index += 1) {
      imageSources.forEach((source) => {
        if (source[index]) contentImages.push(source[index])
      })
    }

    const pool = [...contentImages, ...fallbackImages].map((image) =>
      resolveImage(image),
    )
    return [...pool, ...pool].slice(0, 16)
  }, [content.galleries, stories])

  const galleryCards =
    content.galleries.length > 0
      ? content.galleries
      : fallbackImages.slice(0, 6).map((image, index) => ({
          id: `fallback-gallery-${index}`,
          title: ['Ceremony', 'Portraits', 'Details', 'Evening', 'Family', 'The table'][index],
          categoryName: 'Selected work',
          coverImage: image,
          fallback: true,
        }))

  useEffect(() => {
    if (testimonials.length === 0) return

    quoteIndexRef.current %= testimonials.length
    quoteAngleRef.current =
      (quoteIndexRef.current * 2 * Math.PI) / testimonials.length
  }, [testimonials.length])

  useEffect(() => {
    const orbit = quoteOrbitRef.current
    if (!orbit || testimonials.length === 0) return undefined

    const stage = orbit.parentElement
    const cards = Array.from(orbit.children)
    const cardCount = cards.length
    const anglePerCard = (2 * Math.PI) / cardCount
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    let lastFrameTime = 0
    let frameId = 0

    function updateStageHeight() {
      if (!stage) return

      const tallestCard = Math.max(...cards.map((card) => card.scrollHeight))
      const minHeight = window.matchMedia('(max-width: 640px)').matches
        ? 480
        : 520
      stage.style.height = `${Math.max(minHeight, tallestCard + 64)}px`
    }

    updateStageHeight()
    window.addEventListener('resize', updateStageHeight)

    function animateOrbit(time) {
      if (lastFrameTime && !quotePaused && !reducedMotion) {
        quoteAngleRef.current +=
          ((time - lastFrameTime) * 2 * Math.PI) / quoteOrbitDuration
      }
      lastFrameTime = time

      const angle =
        ((quoteAngleRef.current % (2 * Math.PI)) + 2 * Math.PI) %
        (2 * Math.PI)
      const activeIndex = Math.round(angle / anglePerCard) % cardCount

      if (activeIndex !== quoteIndexRef.current) {
        quoteIndexRef.current = activeIndex
        setQuoteIndex(activeIndex)
      }

      const radiusX = Math.min(
        orbit.clientWidth * (orbit.clientWidth <= 640 ? 0.18 : 0.38),
        400,
      )

      cards.forEach((card, index) => {
        const cardAngle = angle - index * anglePerCard
        const depth = Math.cos(cardAngle)

        card.style.transform = `translate(-50%, -50%) translate3d(${Math.sin(cardAngle) * radiusX}px, ${depth * 35}px, ${depth * 180 - 180}px) rotateY(${Math.sin(cardAngle) * -35}deg)`
        card.style.zIndex = String(Math.round((depth + 1) * 100) + 1)
        card.style.filter = `brightness(${0.65 + ((depth + 1) / 2) * 0.35})`
        card.style.opacity = String(0.55 + ((depth + 1) / 2) * 0.45)
        card.setAttribute('aria-hidden', String(index !== activeIndex))
      })

      frameId = window.requestAnimationFrame(animateOrbit)
    }

    frameId = window.requestAnimationFrame(animateOrbit)
    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('resize', updateStageHeight)
      if (stage) stage.style.height = ''
    }
  }, [testimonials, quotePaused])

  function selectQuote(index) {
    if (testimonials.length === 0) return

    const nextIndex =
      ((index % testimonials.length) + testimonials.length) % testimonials.length
    quoteIndexRef.current = nextIndex
    quoteAngleRef.current =
      (nextIndex * 2 * Math.PI) / testimonials.length
    setQuoteIndex(nextIndex)
  }

  function handleEnter() {
    sessionStorage.setItem('kiranark.entered', '1')
    setEntered(true)
  }

  async function handleEnquiry(event) {
    event.preventDefault()
    if (sendingRef.current) return

    sendingRef.current = true
    setSending(true)
    setFormError('')
    setFormMessage('')

    try {
      await createPublicEnquiry(form)
      setForm(emptyEnquiry)
      setFormMessage('Thank you. The studio will be in touch shortly.')
    } catch (error) {
      setFormError(error.message || 'Unable to send your enquiry.')
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  return (
    <>
      {!entered && (
        <CinematicLoader
          settings={loaderSettings || settings.loader}
          settingsReady={Boolean(loaderSettings)}
          onEnter={handleEnter}
        />
      )}

      <PublicLayout settings={settings} inverted>
        <section id="top" className="vk-hero">
          <div className="vk-hero-media-stack" aria-hidden="true">
            {heroImages.map((image, index) => (
              <div
                key={`${image}-${index}`}
                className={`vk-hero-media${index === activeHeroImageIndex ? ' is-active' : ''}`}
                style={{ backgroundImage: `url("${image}")` }}
              />
            ))}
          </div>
          <div className="vk-hero-veil" />
          <div className="vk-hero-copy">
            <p className="vk-kicker">
              {defaultPublicSettings.storiesHero.overline}
            </p>
            <h1>
              {defaultPublicSettings.storiesHero.title}{' '}
              <em>{defaultPublicSettings.storiesHero.italicTitle}</em>
            </h1>
            <p>{defaultPublicSettings.storiesHero.subtitle}</p>
          </div>
          <div className="vk-hero-scroll">
            Scroll
            <span />
          </div>
        </section>

        <section className="vk-strip" aria-hidden="true">
          <div className="vk-strip-track">
            {stripImages.map((image, index) => (
              <div className="vk-strip-card" key={`${image}-${index}`}>
                <img src={resolveImage(image)} alt="" />
              </div>
            ))}
          </div>
          <div className="vk-script">unscripted</div>
        </section>

        <section id="about" className="vk-section">
          <div className="vk-about-grid">
            <Reveal>
              <p className="vk-eyebrow">About Kiran Ark</p>
              <h2>
                Every moment <em>has a story.</em>
              </h2>
              <p className="vk-lede">
                Welcome to KIRAN ARK PHOTOGRAPHY, where every photograph tells
                a story and every moment becomes a beautiful memory.
              </p>
              <p className="vk-lede">
                Photography is more than just capturing an image. It is about
                capturing emotions, expressions, special moments, and the
                beauty of life through a creative lens.
              </p>
              <p className="vk-lede">
                At KIRAN ARK PHOTOGRAPHY, we believe that every picture has a
                story to tell. Our passion is to transform ordinary moments
                into extraordinary memories through creativity, artistic
                vision, and attention to detail.
              </p>
              <p className="vk-lede">
                Our goal is to deliver photographs that you will cherish for a
                lifetime.
              </p>
              <p className="vk-about-tagline">
                Our Vision: To capture the beauty of every moment and turn it
                into a timeless memory.
              </p>
            </Reveal>
            <Reveal delay={120}>
              <img
                className="vk-about-image"
                src={resolveImage(fallbackImages[7])}
                alt="Wedding celebration"
              />
            </Reveal>
          </div>
        </section>

        <section id="stories" className="vk-section">
          <Reveal className="vk-section-head">
            <p className="vk-eyebrow">
              {defaultPublicSettings.storiesHero.eyebrow}
            </p>
            <h2>
              {defaultPublicSettings.archiveIntro.heading}{' '}
              <em>{defaultPublicSettings.archiveIntro.highlightedText}</em>
            </h2>
            <p className="vk-lede">
              {defaultPublicSettings.archiveIntro.description}
            </p>
          </Reveal>

          <PublicStoryCarousel stories={stories} />
        </section>

        <section id="films" className="vk-section">
          <div className="vk-film-collection">
            <div className="vk-film-heading">
              <div>
                <p className="vk-eyebrow">Films / In motion</p>
                <h3>Stories that <em>move.</em></h3>
              </div>
              <p className="vk-film-intro">
                Relive the moments, the movement, and the feeling of each celebration.
              </p>
            </div>

            {content.films.length > 0 ? (
              <PublicFilmCarousel films={content.films} />
            ) : (
              <p className="vk-film-empty">New wedding films are coming soon.</p>
            )}
          </div>
        </section>

        <section id="journal" className="vk-section">
          <Reveal className="vk-section-head">
            <p className="vk-eyebrow">Photography galleries</p>
            <h2>
              Selected work, <em>kept close.</em>
            </h2>
          </Reveal>

          <PublicGalleryCarousel galleries={galleryCards} />
        </section>

        <section id="services" className="vk-section">
          <Reveal className="vk-section-head">
            <p className="vk-eyebrow">Our services</p>
            <h2>
              Thoughtful coverage, <em>your way.</em>
            </h2>
            <p className="vk-lede">
              From wedding and pre-wedding photography to family milestones,
              corporate imagery, and digital invitations, explore our services
              for life&apos;s important moments.
            </p>
          </Reveal>

          <div className="vk-service-carousel" ref={serviceCarouselRef}>
            <PublicCarouselControls
              hasMoreItems={serviceCarousel.hasMoreItems}
              safeStartIndex={serviceCarousel.safeStartIndex}
              maxStartIndex={serviceCarousel.maxStartIndex}
              itemLabel="service"
              onPrevious={serviceCarousel.previous}
              onNext={serviceCarousel.next}
            />
            <div className="vk-service-window">
              <div
                className="vk-service-grid"
                style={{
                  '--vk-service-card-width': `${serviceCarousel.layout.cardWidth}px`,
                  '--vk-service-gap': `${serviceCarousel.layout.gap}px`,
                  transform: `translate3d(-${serviceCarousel.safeStartIndex * (serviceCarousel.layout.cardWidth + serviceCarousel.layout.gap)}px, 0, 0)`,
                }}
              >
                {serviceCards.map((service, index) => (
                  <Reveal
                    key={service.id}
                    className="vk-service-item"
                    delay={(index % serviceCarousel.pageSize) * 150}
                  >
                    <article className="vk-service-card">
                      <span>{service.eyebrow}</span>
                      <h3>{service.title}</h3>
                      <p>{service.description}</p>
                    </article>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="testimonials" className="vk-section vk-quote">
          <Reveal>
            <p className="vk-eyebrow">Kind words</p>
            <div
              className="vk-quote-stage"
              onMouseEnter={() => setQuotePaused(true)}
              onMouseLeave={() => setQuotePaused(false)}
            >
              <div className="vk-quote-orbit" ref={quoteOrbitRef}>
                {testimonials.map((testimonial, index) => (
                  <blockquote
                    key={testimonial.id || index}
                    className="vk-quote-card"
                    aria-hidden={index !== safeQuoteIndex}
                  >
                    <img
                      className="vk-quote-photo"
                      src={resolveImage(
                        testimonial.photo,
                        fallbackImages[index % fallbackImages.length],
                      )}
                      alt={`Wedding couple: ${testimonial.clientName || 'testimonial photo'}`}
                    />
                    <div className="vk-quote-card-content">
                      {Number(testimonial.rating) > 0 && (
                        <p
                          className="vk-quote-stars"
                          aria-label={`${testimonial.rating} out of 5`}
                        >
                          {'★'.repeat(Math.min(5, Number(testimonial.rating)))}
                        </p>
                      )}
                      <p className="vk-quote-text">{testimonial.content}</p>
                      <footer>
                        <strong>{testimonial.clientName}</strong>
                        {(testimonial.designation || testimonial.eventType) && (
                          <span>
                            {[testimonial.designation, testimonial.eventType]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        )}
                      </footer>
                    </div>
                  </blockquote>
                ))}
              </div>
            </div>
            {testimonials.length > 1 && (
              <div className="vk-quote-nav">
                <button
                  type="button"
                  onClick={() => selectQuote(quoteIndexRef.current - 1)}
                >
                  Prev
                </button>
                <div className="vk-quote-dots">
                  {testimonials.map((item, index) => (
                    <button
                      key={item.id || index}
                      type="button"
                      className={index === safeQuoteIndex ? 'is-active' : ''}
                      onClick={() => selectQuote(index)}
                      aria-label={`Show testimonial ${index + 1}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => selectQuote(quoteIndexRef.current + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </Reveal>
        </section>

        <section id="faqs" className="vk-section vk-faqs">
          <Reveal className="vk-section-head">
            <p className="vk-eyebrow">A few helpful notes</p>
            <h2>
              Frequently asked <em>questions.</em>
            </h2>
            <p className="vk-lede">
              Have another question? Share the details of your celebration in
              the enquiry form and we’ll be happy to talk it through.
            </p>
          </Reveal>

          <div className="vk-faq-list">
            <details className="vk-faq-item">
              <summary>How do we check your availability?</summary>
              <p>
                Send us your date, location, and a little about your plans
                through the contact form. We’ll get back to you about
                availability and next steps.
              </p>
            </details>
            <details className="vk-faq-item">
              <summary>Can we book photography and films together?</summary>
              <p>
                Yes. Tell us which parts of the celebration you would like
                covered, and we can talk through photography and film options
                together.
              </p>
            </details>
            <details className="vk-faq-item">
              <summary>Do you cover celebrations outside your home city?</summary>
              <p>
                We consider celebrations across India and destination events.
                Share the location and dates so we can discuss the plans with
                you.
              </p>
            </details>
            <details className="vk-faq-item">
              <summary>Can coverage be tailored to our wedding plans?</summary>
              <p>
                Share your schedule, priorities, and the events you have in
                mind. We’ll help you find a collection that fits the
                celebration.
              </p>
            </details>
            <details className="vk-faq-item">
              <summary>When will we receive our photographs and film?</summary>
              <p>
                Delivery timing depends on the coverage and final collection.
                We’ll confirm the expected timeline with you before booking.
              </p>
            </details>
          </div>
        </section>

        <section id="contact" className="vk-section">
          <div className="vk-contact-grid">
            <Reveal>
              <p className="vk-eyebrow">Contact</p>
              <h2>
                {defaultPublicSettings.closing.title}{' '}
                <em>{defaultPublicSettings.closing.italicTitle}</em>
              </h2>
              <p className="vk-lede">
                Tell us the date, the place, and the feeling you want to keep.
              </p>
            </Reveal>

            <Reveal delay={100}>
              <form onSubmit={handleEnquiry} className="vk-form">
                <input
                  required
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Your name"
                  aria-label="Full name"
                  maxLength={120}
                />
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  placeholder="Email"
                  aria-label="Email address"
                  maxLength={254}
                />
                <input
                  required
                  type="tel"
                  inputMode="tel"
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  placeholder="Phone"
                  aria-label="Mobile number"
                  maxLength={40}
                />
                <select
                  required
                  value={form.eventType}
                  onChange={(event) =>
                    setForm({ ...form, eventType: event.target.value })
                  }
                  aria-label="Event type"
                >
                  <option value="Wedding">Wedding</option>
                  <option value="Pre-Wedding">Pre-Wedding</option>
                  <option value="Engagement">Engagement</option>
                  <option value="Reception">Reception</option>
                  <option value="Maternity">Maternity</option>
                  <option value="Birthday">Birthday</option>
                  <option value="Other">Other</option>
                </select>
                <input
                  required
                  value={form.eventDate}
                  onChange={(event) =>
                    setForm({ ...form, eventDate: event.target.value })
                  }
                  type="date"
                  aria-label="Event date"
                />
                <input
                  required
                  value={form.venue}
                  onChange={(event) => setForm({ ...form, venue: event.target.value })}
                  placeholder="Venue or city"
                  aria-label="Event location"
                  maxLength={200}
                />
                <select
                  value={form.packageName}
                  onChange={(event) =>
                    setForm({ ...form, packageName: event.target.value })
                  }
                >
                  <option value="">Preferred collection</option>
                  {packages.map((item) => (
                    <option key={item.id} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <textarea
                  required
                  value={form.photographyRequirements}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      photographyRequirements: event.target.value,
                    })
                  }
                  placeholder="Photography requirements"
                  aria-label="Photography requirements"
                  maxLength={1000}
                  rows={3}
                />
                <textarea
                  value={form.additionalMessage}
                  onChange={(event) =>
                    setForm({ ...form, additionalMessage: event.target.value })
                  }
                  placeholder="Tell us about the celebration"
                  aria-label="Additional message"
                  maxLength={2000}
                  rows={4}
                />
                <input
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.company}
                  onChange={(event) =>
                    setForm({ ...form, company: event.target.value })
                  }
                  className="hidden"
                  aria-hidden="true"
                />

                {formError && (
                  <p className="vk-form-note error" role="alert">
                    {formError}
                  </p>
                )}
                {formMessage && (
                  <p className="vk-form-note ok" role="status">
                    {formMessage}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={sending}
                  className="vk-submit inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {sending ? (
                    <>
                      <LoaderCircle size={16} className="animate-spin" />
                      Sending...
                    </>
                  ) : (
                    defaultPublicSettings.closing.inquiryText
                  )}
                </button>
              </form>
            </Reveal>
          </div>
        </section>

        <PublicFooter />
      </PublicLayout>
    </>
  )
}
