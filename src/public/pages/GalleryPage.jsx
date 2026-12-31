import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import PublicFooter from '../components/PublicFooter'
import PublicLayout from '../components/PublicLayout'
import PublicPagination from '../components/PublicPagination'
import Reveal from '../components/Reveal'
import { useSeoMetadata } from '../components/seoMetadata'
import { resolveImage } from '../data/fallbackMedia'
import {
  defaultPublicSettings,
  loadPublicGallery,
  loadPublicGalleryPage,
  loadPublicHomeContent,
  PUBLIC_GALLERY_PAGE_SIZE,
} from '../services/publicContentService'

function GalleryPhoto({ src, alt, photoNumber, onOpen }) {
  const photoRef = useRef(null)
  const [rowSpan, setRowSpan] = useState(1)

  useLayoutEffect(() => {
    const photo = photoRef.current
    const image = photo?.querySelector('img')
    if (!photo || !image) return undefined

    function updateRowSpan() {
      if (!image.naturalWidth || !image.naturalHeight) return

      const imageWidth = photo.clientWidth - 18
      const imageHeight = (imageWidth * image.naturalHeight) / image.naturalWidth
      const cardHeight = imageHeight + 18
      const rowSize = 8
      const rowGap = 14
      setRowSpan(Math.ceil((cardHeight + rowGap) / (rowSize + rowGap)))
    }

    const observer = new ResizeObserver(updateRowSpan)
    observer.observe(photo)
    image.addEventListener('load', updateRowSpan)
    updateRowSpan()

    return () => {
      observer.disconnect()
      image.removeEventListener('load', updateRowSpan)
    }
  }, [src])

  return (
    <div
      className="vk-masonry-item"
      style={{ gridRowEnd: `span ${rowSpan}` }}
    >
      <Reveal>
        <button
          ref={photoRef}
          type="button"
          onClick={onOpen}
          className="vk-gallery-photo"
          aria-label={`Open photo ${photoNumber} in full view`}
          style={{
            '--vk-photo-tilt-x': `${photoNumber % 2 === 1 ? 3 : -3}deg`,
            '--vk-photo-tilt-y': `${photoNumber % 2 === 1 ? -3 : 3}deg`,
          }}
        >
          <img className="vk-gallery-photo-image" src={src} alt={alt} />
          <span className="vk-gallery-photo-index" aria-hidden="true">
            {String(photoNumber).padStart(2, '0')}
          </span>
        </button>
      </Reveal>
    </div>
  )
}

export default function GalleryPage() {
  const { galleryId } = useParams()
  const [galleryState, setGalleryState] = useState({
    galleryId: null,
    loading: true,
    data: null,
    settings: defaultPublicSettings,
    pageCursors: [null],
    pageLoading: false,
    error: '',
    pageError: '',
  })
  const currentState =
    galleryState.galleryId === galleryId ? galleryState : null
  const data = currentState?.data
  const settings = currentState?.settings || defaultPublicSettings
  const loading = !currentState || currentState.loading
  const pageLoading = currentState?.pageLoading || false
  const pageCursors = currentState?.pageCursors || [null]
  const error = currentState?.error || ''
  const pageError = currentState?.pageError || ''
  const [activePhotoSelection, setActivePhotoSelection] = useState(null)
  const activePhotoIndex =
    activePhotoSelection?.galleryId === galleryId
      ? activePhotoSelection.index
      : null
  const page = data?.page || 1
  const totalPhotos = data?.totalPhotos || 0
  const totalPages = Math.ceil(totalPhotos / PUBLIC_GALLERY_PAGE_SIZE)
  const start = totalPhotos ? (page - 1) * PUBLIC_GALLERY_PAGE_SIZE + 1 : 0
  const end = Math.min(page * PUBLIC_GALLERY_PAGE_SIZE, totalPhotos)
  const gallery = data?.gallery
  const activePhoto =
    activePhotoIndex === null ? null : data?.photos?.[activePhotoIndex] || null
  useSeoMetadata({
    title: gallery
      ? `${gallery.title} | Wedding Photography Gallery | KIRANARK`
      : 'Wedding Photography Gallery | KIRANARK',
    description:
      gallery?.description ||
      `${gallery?.title || 'Wedding photography'}${gallery?.categoryName ? ` · ${gallery.categoryName}` : ''} photographs by KIRANARK Photography in India.`,
    image: data?.photos?.[0]
      ? resolveImage(
          data.photos[0].imageUrl || data.photos[0].url || data.photos[0].src,
        )
      : undefined,
    noIndex: loading || !gallery,
  })

  useEffect(() => {
    let activeRequest = true

    Promise.all([loadPublicGallery(galleryId), loadPublicHomeContent()])
      .then(([nextData, home]) => {
        if (!activeRequest) return
        setGalleryState({
          galleryId,
          loading: false,
          data: nextData ? { ...nextData, page: 1 } : null,
          settings: home.settings || defaultPublicSettings,
          pageCursors: [null],
          pageLoading: false,
          error: '',
          pageError: '',
        })
      })
      .catch((loadError) => {
        console.error('Gallery page load failed:', loadError)
        if (!activeRequest) return
        setGalleryState({
          galleryId,
          loading: false,
          data: null,
          settings: defaultPublicSettings,
          pageCursors: [null],
          pageLoading: false,
          error: 'Unable to load this gallery. Please try again.',
          pageError: '',
        })
      })

    return () => {
      activeRequest = false
    }
  }, [galleryId])

  async function handlePageChange(nextPage, focusPhotoIndex = null) {
    if (
      !data ||
      pageLoading ||
      nextPage < 1 ||
      nextPage > totalPages ||
      Math.abs(nextPage - page) !== 1
    ) {
      return
    }

    let cursor
    if (nextPage > page) {
      if (!data.hasNextPage || !data.lastVisible) return
      cursor = data.lastVisible
    } else {
      cursor = pageCursors[nextPage - 1]
    }

    setGalleryState((current) => ({
      ...current,
      pageLoading: true,
      pageError: '',
    }))

    try {
      const nextData = await loadPublicGalleryPage(galleryId, cursor)
      setGalleryState((current) => {
        if (current.galleryId !== galleryId || !current.data) return current

        return {
          ...current,
          pageLoading: false,
          pageCursors:
            nextPage > page
              ? [...current.pageCursors, cursor]
              : current.pageCursors.slice(0, -1),
          data: { ...current.data, ...nextData, page: nextPage },
        }
      })
      if (focusPhotoIndex !== null) {
        setActivePhotoSelection((current) =>
          current?.galleryId === galleryId
            ? {
                ...current,
                index:
                  focusPhotoIndex === 'last'
                    ? nextData.photos.length - 1
                    : focusPhotoIndex,
              }
            : current,
        )
      }
    } catch (loadError) {
      console.error('Gallery page navigation failed:', loadError)
      setGalleryState((current) =>
        current.galleryId === galleryId
          ? {
              ...current,
              pageLoading: false,
              pageError:
                'Unable to load this page of photographs. Please try again.',
            }
          : current,
      )
    }
  }

  function navigateLightbox(direction) {
    if (!data || activePhotoIndex === null || pageLoading) return

    const nextPhotoIndex = activePhotoIndex + direction
    if (nextPhotoIndex >= 0 && nextPhotoIndex < data.photos.length) {
      setActivePhotoSelection((current) =>
        current?.galleryId === galleryId
          ? { ...current, index: nextPhotoIndex }
          : current,
      )
      return
    }

    if (direction > 0 && data.hasNextPage) {
      handlePageChange(page + 1, 0)
    } else if (direction < 0 && page > 1) {
      handlePageChange(page - 1, 'last')
    }
  }

  if (loading) {
    return (
      <PublicLayout settings={settings}>
        <div className="vk-empty">Opening the gallery...</div>
      </PublicLayout>
    )
  }

  if (!data?.gallery) {
    return (
      <PublicLayout settings={settings}>
        <div className="vk-empty">
          <div>
            <p>{error || 'This gallery is not available.'}</p>
            <Link to="/" className="vk-back">
              Back home
            </Link>
          </div>
        </div>
      </PublicLayout>
    )
  }

  return (
    <PublicLayout settings={settings}>
      <article className="vk-inner">
        <Link to="/#journal" className="vk-back">
          Back to selected work
        </Link>
        <p className="vk-eyebrow" style={{ marginTop: 28 }}>
          {data.gallery.categoryName}
        </p>
        <h1>{data.gallery.title}</h1>
        {data.gallery.description && (
          <p className="vk-lede">{data.gallery.description}</p>
        )}
        <div className="vk-masonry">
          {data.photos.map((photo, index) => {
            const src = resolveImage(photo.imageUrl || photo.url || photo.src)
            const photoNumber =
              (page - 1) * PUBLIC_GALLERY_PAGE_SIZE + index + 1

            return (
              <GalleryPhoto
                key={photo.id}
                src={src}
                alt={photo.altText || photo.caption || data.gallery.title}
                photoNumber={photoNumber}
                onOpen={() => setActivePhotoSelection({ galleryId, index })}
              />
            )
          })}
        </div>
        {pageError && <p className="vk-form-note error">{pageError}</p>}
        <PublicPagination
          page={page}
          totalPages={totalPages}
          total={totalPhotos}
          start={start}
          end={end}
          onPageChange={handlePageChange}
          label="photographs"
          loading={pageLoading}
        />
      </article>
      <PublicFooter />

      {activePhoto && (
        <div
          className="vk-gallery-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${data.gallery.title} photograph viewer`}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setActivePhotoSelection(null)
            }
          }}
        >
          <button
            type="button"
            className="vk-gallery-lightbox-close"
            onClick={() => setActivePhotoSelection(null)}
            aria-label="Close photograph viewer"
            autoFocus
          >
            <X size={24} />
          </button>
          <button
            type="button"
            className="vk-gallery-lightbox-control is-previous"
            onClick={() => navigateLightbox(-1)}
            disabled={
              pageLoading || (activePhotoIndex === 0 && page === 1)
            }
            aria-label="View previous photograph"
          >
            <ChevronLeft size={32} strokeWidth={1.4} />
          </button>
          <figure className="vk-gallery-lightbox-figure">
            <img
              src={resolveImage(
                activePhoto.imageUrl || activePhoto.url || activePhoto.src,
              )}
              alt={
                activePhoto.altText ||
                activePhoto.caption ||
                data.gallery.title
              }
            />
            {activePhoto.caption && (
              <figcaption>{activePhoto.caption}</figcaption>
            )}
          </figure>
          <button
            type="button"
            className="vk-gallery-lightbox-control is-next"
            onClick={() => navigateLightbox(1)}
            disabled={
              pageLoading ||
              (activePhotoIndex === data.photos.length - 1 &&
                !data.hasNextPage)
            }
            aria-label="View next photograph"
          >
            <ChevronRight size={32} strokeWidth={1.4} />
          </button>
          <p className="vk-gallery-lightbox-count" aria-live="polite">
            {(page - 1) * PUBLIC_GALLERY_PAGE_SIZE + activePhotoIndex + 1}
            {' / '}
            {totalPhotos}
          </p>
        </div>
      )}
    </PublicLayout>
  )
}
