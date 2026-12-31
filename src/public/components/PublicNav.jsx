import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

const DESKTOP_QUERY = '(min-width: 860px)'

const publicLinks = [
  { label: 'About', href: '#about', detail: 'Behind the lens' },
  { label: 'Stories', href: '#stories', detail: 'Wedding stories' },
  { label: 'Films', href: '#films', detail: 'Films in motion' },
  { label: 'Journal', href: '#journal', detail: 'Selected galleries' },
  { label: 'Our Services', href: '#services', detail: 'Collections and coverage' },
  { label: 'Testimonials', href: '#testimonials', detail: 'Kind words' },
  { label: 'FAQs', href: '#faqs', detail: 'Common questions' },
  { label: 'Contact', href: '#contact', detail: 'Begin a conversation' },
]

function resolveHref(href, pathname) {
  if (!href) return '/'
  if (href.startsWith('#')) {
    return pathname === '/' ? href : `/${href}`
  }
  return href
}

export default function PublicNav({ settings, inverted = false }) {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 40)
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY)

    function onChange() {
      if (media.matches) setOpen(false)
    }

    onChange()
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <header
        className={`vk-nav ${scrolled ? 'is-scrolled' : ''} ${inverted ? 'is-inverted' : ''} ${open ? 'is-open' : ''}`}
      >
        <Link to="/" className="vk-logo" onClick={() => setOpen(false)}>
          <img
            className="vk-logo-mark"
            src="/icons/admin-192.png"
            alt=""
          />
          <span className="vk-logo-lockup">
            <strong>{settings?.navigation?.brandName || 'KIRANARK'}</strong>
            <span>Wedding Photography &amp; Films</span>
          </span>
        </Link>

        <nav className="vk-nav-links" aria-label="Primary">
          {publicLinks.map((link) => (
            <a key={link.href} href={resolveHref(link.href, location.pathname)}>
              {link.label}
            </a>
          ))}
        </nav>

        <div className="vk-nav-actions">
          <a
            href={resolveHref('#contact', location.pathname)}
            className="vk-nav-inquire"
          >
            {settings?.navigation?.inquiryText || 'INQUIRE'}
          </a>
          <button
            type="button"
            className={`vk-burger ${open ? 'is-open' : ''}`}
            onClick={() => setOpen((value) => !value)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      <div className={`vk-overlay ${open ? 'is-open' : ''}`}>
        <div className="vk-overlay-inner">
          {publicLinks.map((link) => (
            <a
              key={link.href}
              href={resolveHref(link.href, location.pathname)}
              onClick={() => setOpen(false)}
            >
              <strong>{link.label}</strong>
              <em>{link.detail}</em>
            </a>
          ))}
          <a
            href={resolveHref('#contact', location.pathname)}
            className="vk-overlay-cta"
            onClick={() => setOpen(false)}
          >
            {settings?.navigation?.mobileCta || 'BEGIN YOUR INQUIRY'}
          </a>
        </div>
      </div>
    </>
  )
}
