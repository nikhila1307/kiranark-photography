import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import PublicFooter from '../components/PublicFooter'
import PublicLayout from '../components/PublicLayout'
import Reveal from '../components/Reveal'
import { useSeoMetadata } from '../components/seoMetadata'
import { resolveImage } from '../data/fallbackMedia'
import {
  defaultPublicSettings,
  loadPublicHomeContent,
  loadPublicStory,
} from '../services/publicContentService'

const PAGE_TURN_DURATION = 850

function StoryAlbum({ images, title, location }) {
  const [pageIndex, setPageIndex] = useState(0)
  const [turn, setTurn] = useState(null)
  const [isTurning, setIsTurning] = useState(false)
  const pointerStart = useRef(null)
  const lastSpreadIndex = Math.floor((images.length - 1) / 2) * 2
  const leftPageIndex = turn?.direction === 'previous' ? turn.pageIndex : pageIndex
  const rightPageIndex =
    turn?.direction === 'next' ? turn.pageIndex + 1 : pageIndex + 1

  useEffect(() => {
    if (!turn) return undefined

    const frame = window.requestAnimationFrame(() => {
      setIsTurning(true)
    })

    return () => window.cancelAnimationFrame(frame)
  }, [turn])

  useEffect(() => {
    if (!turn || !isTurning) return undefined

    const timeout = window.setTimeout(() => {
      setPageIndex(turn.pageIndex)
      setTurn(null)
      setIsTurning(false)
    }, PAGE_TURN_DURATION + 150)

    return () => window.clearTimeout(timeout)
  }, [isTurning, turn])

  useEffect(() => {
    const adjacentIndices = [
      pageIndex - 2,
      pageIndex - 1,
      pageIndex + 2,
      pageIndex + 3,
    ].filter((index) => index >= 0 && index < images.length)

    adjacentIndices.forEach((index) => {
      const image = new window.Image()
      image.src = resolveImage(images[index])
    })
  }, [images, pageIndex])

  function turnPage(direction) {
    if (turn) return

    const nextIndex = pageIndex + direction * 2
    if (nextIndex < 0 || nextIndex > lastSpreadIndex) return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPageIndex(nextIndex)
      return
    }

    setTurn({
      direction: direction > 0 ? 'next' : 'previous',
      from: direction > 0 ? pageIndex + 1 : pageIndex,
      to: direction > 0 ? pageIndex + 2 : pageIndex - 1,
      pageIndex: nextIndex,
    })
  }

  function handlePointerDown(event) {
    if (event.isPrimary) {
      pointerStart.current = event.clientX
      event.currentTarget.setPointerCapture(event.pointerId)
    }
  }

  function handlePointerUp(event) {
    if (pointerStart.current === null) return

    const distance = event.clientX - pointerStart.current
    pointerStart.current = null

    if (Math.abs(distance) < 48) return
    turnPage(distance < 0 ? 1 : -1)
  }

  function finishPageTurn(event) {
    if (
      event.target !== event.currentTarget ||
      event.propertyName !== 'transform' ||
      !turn
    ) {
      return
    }

    setPageIndex(turn.pageIndex)
    setTurn(null)
    setIsTurning(false)
  }

  return (
    <div
      className="vk-story-album"
      role="region"
      aria-label={`${title} wedding photo album`}
    >
      <div
        className="vk-album-spread"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          pointerStart.current = null
        }}
      >
        <div
          className={`vk-album-left-page${turn?.direction === 'previous' ? ' is-turning-page' : ''}`}
        >
          {images.length > 1 ? (
            <>
              <div className="vk-album-photo">
                <img
                  src={resolveImage(images[leftPageIndex])}
                  alt={`${title}, album page ${leftPageIndex + 1}`}
                  draggable="false"
                />
              </div>
              <p className="vk-album-page-caption">
                {location || 'THE WEDDING DAY'}
                <span>{String(leftPageIndex + 1).padStart(2, '0')}</span>
              </p>
            </>
          ) : (
            <AlbumInsideCover location={location} />
          )}
          {turn?.direction === 'previous' && (
            <AlbumTurningPage
              turn={turn}
              isTurning={isTurning}
              images={images}
              onTransitionEnd={finishPageTurn}
            />
          )}
        </div>

        <div
          className={`vk-album-right-page${turn?.direction === 'next' ? ' is-turning-page' : ''}`}
        >
          {images.length === 1 ||
          rightPageIndex < images.length ||
          turn?.direction === 'next' ? (
            <>
              <div className="vk-album-photo">
                {rightPageIndex < images.length && (
                  <img
                    src={resolveImage(images[rightPageIndex])}
                    alt={`${title}, album page ${rightPageIndex + 1}`}
                    draggable="false"
                  />
                )}
              </div>
              {rightPageIndex < images.length && (
                <p className="vk-album-page-caption">
                  {location || 'THE WEDDING DAY'}
                  <span>{String(rightPageIndex + 1).padStart(2, '0')}</span>
                </p>
              )}
            </>
          ) : (
            <AlbumInsideCover location={location} />
          )}
          {turn?.direction === 'next' && (
            <AlbumTurningPage
              turn={turn}
              isTurning={isTurning}
              images={images}
              onTransitionEnd={finishPageTurn}
            />
          )}
        </div>
      </div>

      <div className="vk-album-controls">
        <button
          type="button"
          onClick={() => turnPage(-1)}
          disabled={pageIndex === 0 || Boolean(turn)}
          aria-label="Turn to previous album page"
        >
          <ChevronLeft size={20} strokeWidth={1.4} />
        </button>
        <p aria-live="polite">
          PAGE{' '}
          <span>
            {String(pageIndex + 1).padStart(2, '0')}–
            {String(Math.min(pageIndex + 2, images.length)).padStart(2, '0')}
          </span>{' '}
          OF{' '}
          {String(images.length).padStart(2, '0')}
        </p>
        <button
          type="button"
          onClick={() => turnPage(1)}
          disabled={pageIndex >= lastSpreadIndex || Boolean(turn)}
          aria-label="Turn to next album page"
        >
          <ChevronRight size={20} strokeWidth={1.4} />
        </button>
      </div>
      <p className="vk-album-hint">SWIPE OR USE THE ARROWS TO TURN THE PAGE</p>
    </div>
  )
}

function AlbumTurningPage({ turn, isTurning, images, onTransitionEnd }) {
  return (
    <div
      key={`${turn.from}-${turn.to}`}
      className={`vk-album-turn${isTurning ? ` is-turning-${turn.direction}` : ''}`}
      aria-hidden="true"
      onTransitionEnd={onTransitionEnd}
    >
      <div className="vk-album-page-face is-front">
        <img src={resolveImage(images[turn.from])} alt="" />
      </div>
      <div className="vk-album-page-face is-back">
        <img src={resolveImage(images[turn.to])} alt="" />
      </div>
    </div>
  )
}

function AlbumInsideCover({ location }) {
  return (
    <div className="vk-album-inside-cover" aria-hidden="true">
      <span className="vk-album-edition">A STORY TO KEEP</span>
      <span className="vk-album-monogram">K</span>
      <span className="vk-album-rule" />
      <span className="vk-album-location">{location || 'A WEDDING STORY'}</span>
      <span className="vk-album-left-note">
        Captured with love, remembered forever.
      </span>
    </div>
  )
}

export default function StoryPage() {
  const { storyId } = useParams()
  const [story, setStory] = useState(null)
  const [settings, setSettings] = useState(defaultPublicSettings)
  const [loading, setLoading] = useState(true)
  const images = story?.images || []
  const featuredImage = images[0]
  useSeoMetadata({
    title: story
      ? `${story.title} | Wedding Story | KIRANARK Photography`
      : 'Wedding Story | KIRANARK Photography',
    description:
      story?.description ||
      `${story?.title || 'A wedding story'}${story?.location ? ` in ${story.location}` : ''}, captured by KIRANARK Photography.`,
    image: featuredImage ? resolveImage(featuredImage) : undefined,
    type: 'article',
    noIndex: loading || !story,
  })

  useEffect(() => {
    Promise.all([loadPublicStory(storyId), loadPublicHomeContent()])
      .then(([nextStory, home]) => {
        setStory(nextStory)
        setSettings(home.settings || defaultPublicSettings)
      })
      .finally(() => setLoading(false))
  }, [storyId])

  if (loading) {
    return (
      <PublicLayout settings={settings}>
        <div className="vk-empty">Opening the story...</div>
      </PublicLayout>
    )
  }

  if (!story) {
    return (
      <PublicLayout settings={settings}>
        <div className="vk-empty">
          <div>
            <p>This story is not available.</p>
            <Link to="/" className="vk-back">
              Back to the archive
            </Link>
          </div>
        </div>
      </PublicLayout>
    )
  }

  return (
    <PublicLayout settings={settings}>
      <article className="vk-inner vk-story-detail">
        <div className="vk-story-back-row">
          <Link to="/#stories" className="vk-back">
            <span aria-hidden="true">←</span> Back to stories
          </Link>
          <p>WEDDINGS, HONESTLY REMEMBERED</p>
        </div>

        <Reveal className={`vk-story-hero${featuredImage ? '' : ' is-text-only'}`}>
          {featuredImage && (
            <img
              src={resolveImage(featuredImage)}
              alt={`${story.title} featured photograph`}
              loading="eager"
            />
          )}
          <div className="vk-story-hero-shade" />
          <div className="vk-story-hero-copy">
            <p className="vk-eyebrow">
              {story.location
                ? `A WEDDING STORY · ${story.location}`
                : 'A WEDDING STORY'}
            </p>
            <h1>{story.title}</h1>
            <p className="vk-story-hero-description">
              {story.description ||
                'A collection of moments, kept just as they happened.'}
            </p>
            {images.length > 1 && (
              <a className="vk-story-explore" href="#story-gallery">
                Explore the photographs <span aria-hidden="true">↓</span>
              </a>
            )}
          </div>
          {images.length > 0 && (
            <p className="vk-story-hero-count">
              FRAME 01 <span>/</span> {String(images.length).padStart(2, '0')}
            </p>
          )}
        </Reveal>

        {images.length > 0 && (
          <section className="vk-story-gallery" id="story-gallery">
            <Reveal className="vk-story-gallery-heading">
              <div>
                <p className="vk-eyebrow">THE STORY IN FRAMES</p>
                <h2>
                  A wedding, <em>in pages.</em>
                </h2>
              </div>
              <p>
                Turn through the photographs and revisit the moments that made
                this day theirs.
              </p>
            </Reveal>

            <StoryAlbum
              key={story.id}
              images={images}
              title={story.title}
              location={story.location}
            />
          </section>
        )}
      </article>
      <PublicFooter />
    </PublicLayout>
  )
}
