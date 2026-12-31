import { useEffect, useRef, useState } from 'react'

let turnstileScriptPromise

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile)

  if (!turnstileScriptPromise) {
    turnstileScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src =
        'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.onload = () => {
        if (window.turnstile) {
          resolve(window.turnstile)
        } else {
          reject(new Error('Turnstile did not initialize.'))
        }
      }
      script.onerror = () => reject(new Error('Turnstile could not load.'))
      document.head.appendChild(script)
    }).catch((error) => {
      turnstileScriptPromise = undefined
      throw error
    })
  }

  return turnstileScriptPromise
}

export default function TurnstileWidget({ onToken, resetKey }) {
  const containerRef = useRef(null)
  const widgetIdRef = useRef(null)
  const onTokenRef = useRef(onToken)
  const [loadError, setLoadError] = useState('')
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || ''
  const error = siteKey
    ? loadError
    : 'Enquiry verification is not configured.'

  useEffect(() => {
    onTokenRef.current = onToken
  }, [onToken])

  useEffect(() => {
    let cancelled = false
    widgetIdRef.current = null
    onTokenRef.current('')

    if (!siteKey) return undefined

    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !containerRef.current) return

        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action: 'public_enquiry',
          callback: (token) => {
            setLoadError('')
            onTokenRef.current(token)
          },
          'expired-callback': () => onTokenRef.current(''),
          'error-callback': () => {
            onTokenRef.current('')
            setLoadError('Verification could not load. Please refresh and try again.')
          },
        })
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Verification could not load. Please refresh and try again.')
        }
      })

    return () => {
      cancelled = true
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current)
        widgetIdRef.current = null
      }
    }
  }, [siteKey])

  useEffect(() => {
    if (widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current)
    }
  }, [resetKey])

  return (
    <div>
      <div ref={containerRef} />
      {error && (
        <p className="vk-form-note error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
