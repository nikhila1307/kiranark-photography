import { useEffect, useState } from 'react'
import { Send, X } from 'lucide-react'

import { defaultPublicSettings } from '../services/publicContentService'

function getWhatsAppHref(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  if (/^https?:\/\/(?:www\.)?wa\.me\//i.test(raw)) return raw

  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''

  const phone = digits.length === 10 ? `91${digits}` : digits
  const message = encodeURIComponent(
    "Hi Kiran, I'd like to know more about your photography services.",
  )

  return `https://wa.me/${phone}?text=${message}`
}

function WhatsAppMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.96.52 3.86 1.5 5.54L2 22l4.78-1.55a10 10 0 0 0 5.26 1.45h.01c5.46 0 9.89-4.4 9.89-9.84C21.94 6.4 17.5 2 12.04 2Zm5.75 13.99c-.24.68-1.4 1.3-1.94 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.93-4.36-.14-.19-1.15-1.53-1.15-2.92 0-1.39.73-2.07.99-2.35.26-.28.57-.35.76-.35h.55c.17 0 .41-.07.64.49.24.58.82 2 .89 2.15.07.15.12.32.02.51-.1.19-.15.31-.3.48-.15.17-.31.37-.44.5-.15.15-.3.31-.13.6.17.28.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.36 1.46.29.15.46.12.63-.07.17-.19.73-.85.93-1.14.2-.29.39-.24.66-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z"
      />
    </svg>
  )
}

export default function WhatsAppChat() {
  const [open, setOpen] = useState(false)
  const footer = defaultPublicSettings.footer
  const href = getWhatsAppHref(footer.whatsapp || footer.phone)

  useEffect(() => {
    if (!open) return undefined

    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open])

  if (!href) return null

  return (
    <div className="vk-chat-widget">
      {open && (
        <section
          id="whatsapp-chat-panel"
          className="vk-chat-panel"
          role="dialog"
          aria-label="Chat with Kiran on WhatsApp"
        >
          <header className="vk-chat-header">
            <div className="vk-chat-avatar" aria-hidden="true">
              K
            </div>
            <div className="vk-chat-presence">
              <strong>{footer.brandName === 'KIRANARK' ? 'Kiran' : footer.brandName}</strong>
              <span><i /> Online</span>
            </div>
            <button
              type="button"
              className="vk-chat-close"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp chat preview"
            >
              <X size={19} />
            </button>
          </header>

          <div className="vk-chat-body">
            <span className="vk-chat-date">Today</span>
            <div className="vk-chat-message">
              <strong>Let&apos;s Capture Your Story!</strong>
              <p>
                Have a special occasion coming up? Connect with us to discuss
                your photography requirements. We&apos;d be delighted to be part
                of your beautiful journey.
              </p>
              <time>Now</time>
              <a href={href} target="_blank" rel="noreferrer">
                Chat With Us
              </a>
            </div>
          </div>

          <div className="vk-chat-compose" aria-hidden="true">
            <span>Message</span>
            <span className="vk-chat-send"><Send size={17} fill="currentColor" /></span>
          </div>
        </section>
      )}

      <button
        type="button"
        className="vk-chat-launcher"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? 'Close WhatsApp chat preview' : 'Open WhatsApp chat preview'}
        aria-expanded={open}
        aria-controls="whatsapp-chat-panel"
      >
        {open ? <X size={24} /> : <WhatsAppMark />}
      </button>
    </div>
  )
}
