import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export default function CustomCursor() {
  const dotRef = useRef(null)
  const ringRef = useRef(null)

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (!finePointer || reduceMotion) return undefined

    document.body.classList.add('vk-cursor-on')

    const dot = dotRef.current
    const ring = ringRef.current
    let mouseX = window.innerWidth / 2
    let mouseY = window.innerHeight / 2
    let ringX = mouseX
    let ringY = mouseY
    let frame = 0

    function onMove(event) {
      mouseX = event.clientX
      mouseY = event.clientY
      if (dot) {
        dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`
      }
    }

    function onOver(event) {
      const interactive = event.target.closest('a, button, input, textarea, select')
      document.body.classList.toggle('vk-cursor-hover', Boolean(interactive))
    }

    function tick() {
      ringX += (mouseX - ringX) * 0.16
      ringY += (mouseY - ringY) * 0.16
      if (ring) {
        ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`
      }
      frame = window.requestAnimationFrame(tick)
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseover', onOver)
    frame = window.requestAnimationFrame(tick)

    return () => {
      document.body.classList.remove('vk-cursor-on', 'vk-cursor-hover')
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseover', onOver)
      window.cancelAnimationFrame(frame)
    }
  }, [])

  return createPortal(
    <>
      <div ref={dotRef} className="vk-cursor-dot" />
      <div ref={ringRef} className="vk-cursor-ring" />
    </>,
    document.body,
  )
}
