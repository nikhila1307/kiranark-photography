import { Mail, Phone } from 'lucide-react'

import { defaultPublicSettings } from '../services/publicContentService'

function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '')
}

function whatsappHref(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw)) return raw

  const digits = digitsOnly(raw)
  if (!digits) return ''
  const phone = digits.length === 10 ? `91${digits}` : digits
  return `https://wa.me/${phone}`
}

function phoneHref(value) {
  const digits = digitsOnly(value)
  if (!digits) return ''
  const phone = digits.length === 10 ? `91${digits}` : digits
  return `tel:+${phone}`
}

function externalHref(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw) || raw.startsWith('mailto:') || raw.startsWith('tel:')) {
    return raw
  }
  return `https://${raw}`
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.96.52 3.86 1.5 5.54L2 22l4.78-1.55a10 10 0 0 0 5.26 1.45h.01c5.46 0 9.89-4.4 9.89-9.84C21.94 6.4 17.5 2 12.04 2Zm5.75 13.99c-.24.68-1.4 1.3-1.94 1.38-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.93-4.36-.14-.19-1.15-1.53-1.15-2.92 0-1.39.73-2.07.99-2.35.26-.28.57-.35.76-.35h.55c.17 0 .41-.07.64.49.24.58.82 2 .89 2.15.07.15.12.32.02.51-.1.19-.15.31-.3.48-.15.17-.31.37-.44.5-.15.15-.3.31-.13.6.17.28.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.36 1.46.29.15.46.12.63-.07.17-.19.73-.85.93-1.14.2-.29.39-.24.66-.14.26.1 1.68.79 1.97.94.29.14.48.22.55.34.07.12.07.7-.17 1.38Z"
      />
    </svg>
  )
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3Zm0 1.7A2.8 2.8 0 0 0 4.7 7.5v9a2.8 2.8 0 0 0 2.8 2.8h9a2.8 2.8 0 0 0 2.8-2.8v-9a2.8 2.8 0 0 0-2.8-2.8h-9Zm9.55 1.35a1.05 1.05 0 1 1 0 2.1 1.05 1.05 0 0 1 0-2.1ZM12 8.2A3.8 3.8 0 1 1 8.2 12 3.8 3.8 0 0 1 12 8.2Zm0 1.7A2.1 2.1 0 1 0 14.1 12 2.1 2.1 0 0 0 12 9.9Z"
      />
    </svg>
  )
}

function YoutubeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M22.54 7.2a2.74 2.74 0 0 0-1.93-1.94C18.9 4.8 12 4.8 12 4.8s-6.9 0-8.61.46A2.74 2.74 0 0 0 1.46 7.2 28.6 28.6 0 0 0 1 12a28.6 28.6 0 0 0 .46 4.8 2.74 2.74 0 0 0 1.93 1.94c1.71.46 8.61.46 8.61.46s6.9 0 8.61-.46a2.74 2.74 0 0 0 1.93-1.94A28.6 28.6 0 0 0 23 12a28.6 28.6 0 0 0-.46-4.8ZM9.8 15.02V8.98L15.5 12 9.8 15.02Z"
      />
    </svg>
  )
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M14.5 8.5V6.8c0-.7.5-1.3 1.3-1.3H17V3h-2.1C12.5 3 11 4.6 11 6.9v1.6H9v2.6h2V21h3.1v-9.9h2.3l.4-2.6h-2.7Z"
      />
    </svg>
  )
}

export default function PublicFooter() {
  const footer = defaultPublicSettings.footer

  const links = [
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: whatsappHref(footer.whatsapp || footer.phone),
      icon: <WhatsAppIcon />,
    },
    {
      id: 'instagram',
      label: 'Instagram',
      href: externalHref(footer.instagram),
      icon: <InstagramIcon />,
    },
    {
      id: 'youtube',
      label: 'YouTube',
      href: externalHref(footer.youtube),
      icon: <YoutubeIcon />,
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: externalHref(footer.facebook),
      icon: <FacebookIcon />,
    },
    {
      id: 'email',
      label: footer.email || 'Email',
      href: footer.email ? `mailto:${footer.email}` : '',
      icon: <Mail size={18} />,
    },
    {
      id: 'phone',
      label: footer.phone || 'Phone',
      href: phoneHref(footer.phone),
      icon: <Phone size={18} />,
    },
  ].filter((item) => item.href)

  return (
    <footer className="vk-footer">
      <div className="vk-footer-brand">
        <img
          className="vk-footer-brand-mark"
          src="/icons/admin-192.png"
          alt=""
        />
        <div>
          {footer.brandName && <h2>{footer.brandName}</h2>}
          {footer.descriptor && (
            <p className="vk-footer-descriptor">{footer.descriptor}</p>
          )}
        </div>
      </div>
      {footer.location && <p>{footer.location}</p>}

      {links.length > 0 && (
        <div className="vk-footer-contacts">
          {links.map((item) => (
            <a
              key={item.id}
              href={item.href}
              target={item.href.startsWith('http') ? '_blank' : undefined}
              rel={item.href.startsWith('http') ? 'noreferrer' : undefined}
              aria-label={item.label}
              title={item.label}
            >
              {item.icon}
            </a>
          ))}
        </div>
      )}

      {(footer.email || footer.phone) && (
        <p className="vk-footer-meta">
          {[footer.email, footer.phone].filter(Boolean).join('  ·  ')}
        </p>
      )}
      {footer.copyright && (
        <p className="vk-footer-copyright">{footer.copyright}</p>
      )}
    </footer>
  )
}
