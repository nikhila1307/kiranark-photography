import { useEffect } from 'react'

import CustomCursor from './CustomCursor'
import PublicNav from './PublicNav'
import WhatsAppChat from './WhatsAppChat'
import '../styles/public.css'

export default function PublicLayout({
  settings,
  inverted = false,
  children,
}) {
  useEffect(() => {
    document.body.classList.add('vk-public-body')
    return () => {
      document.body.classList.remove('vk-public-body', 'vk-cursor-on', 'vk-cursor-hover')
    }
  }, [])

  return (
    <div className="vk-site">
      <div className="vk-grain" />
      <CustomCursor />
      <PublicNav settings={settings} inverted={inverted} />
      {children}
      <WhatsAppChat />
    </div>
  )
}
