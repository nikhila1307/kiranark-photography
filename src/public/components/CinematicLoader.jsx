import { useEffect, useMemo, useRef, useState } from 'react'
import { resolveImage } from '../data/fallbackMedia'

export default function CinematicLoader({ settings, settingsReady = true, onEnter }) {
  const configuredImages = settings?.images
  const images = useMemo(() => {
    const list = Array.isArray(configuredImages)
      ? [...new Set(configuredImages.map((image) => String(image || '').trim()).filter(Boolean))]
          .map((image) => resolveImage(image))
      : []

    return list.length > 0
      ? list
      : [
          'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2400&q=90',
        ]
  }, [configuredImages])

  const brandName = 'KIRANARK PHOTOGRAPHY'
  const [sceneIndex, setSceneIndex] = useState(0)
  const [ready, setReady] = useState(false)
  const [exiting, setExiting] = useState(false)
  const exitTimerRef = useRef(null)
  const exitStartedRef = useRef(false)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    const sceneTimer = window.setInterval(() => {
      setSceneIndex((current) => (current + 1) % images.length)
    }, 2800)

    const readyTimer = window.setTimeout(() => setReady(true), 2200)

    images.forEach((image) => {
      const preload = new Image()
      preload.src = image
    })

    return () => {
      window.clearInterval(sceneTimer)
      window.clearTimeout(readyTimer)
    }
  }, [images])

  useEffect(() => () => {
    if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current)
  }, [])

  function handleEnter() {
    if (exitStartedRef.current) return

    exitStartedRef.current = true
    setExiting(true)
    exitTimerRef.current = window.setTimeout(() => onEnter?.(), 900)
  }

  return (
    <div className={`atelier-intro ${exiting ? 'intro-exit' : ''}`}>
      <div className="atelier-scenes">
        {images.map((image, index) => (
          <div
            key={`${image}-${index}`}
            className={`atelier-scene ${index === sceneIndex ? 'scene-active' : ''}`}
            style={{ backgroundImage: `url("${image}")` }}
          />
        ))}
      </div>

      <div className="atelier-shadow" />
      <div className="atelier-texture" />

      <div className="atelier-identity">
        <div className="atelier-mark">
          <img src="/icons/admin-512.png" alt="" />
        </div>

        <h1
          className="atelier-word"
          style={{
            '--brand-size': `clamp(1rem, ${85 / Math.max(brandName.length, 1)}vw, 6.5rem)`,
          }}
        >
          {brandName.split('').map((letter, index) => (
            <span key={`${letter}-${index}`} style={{ '--letter-index': index }}>
              {letter}
            </span>
          ))}
        </h1>

        <p className="atelier-descriptor">
          WEDDING PHOTOGRAPHY &amp; FILMS
        </p>
      </div>

      <div
        className={`atelier-enter ${ready && settingsReady ? 'enter-visible' : ''}`}
      >
        <button type="button" onClick={handleEnter}>
          Discover the Moments
          <span className="enter-arrow">↗</span>
        </button>
      </div>

      <div className="atelier-line">
        <div className="atelier-line-fill" />
      </div>
    </div>
  )
}
