const MAX_ENQUIRIES_PER_HOUR = 3
const RATE_WINDOW_MS = 60 * 60 * 1000
const MAX_REQUEST_BYTES = 16 * 1024
const ALLOWED_FIELDS = new Set([
  'name',
  'email',
  'phone',
  'eventType',
  'eventDate',
  'venue',
  'packageName',
  'notes',
  'company',
  'captchaToken',
])

let accessTokenCache

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
  })
}

export function isAllowedOrigin(origin, configuredOrigins) {
  if (!origin) return false

  try {
    const parsedOrigin = new URL(origin)
    return (
      parsedOrigin.origin === origin &&
      configuredOrigins
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .includes(origin)
    )
  } catch {
    return false
  }
}

function readString(data, field, maxLength) {
  const value = data[field] ?? ''

  if (typeof value !== 'string' || value.length > maxLength) {
    throw new HttpError(400, 'Please check the enquiry details and try again.')
  }

  return value.trim()
}

export function validateEnquiry(data) {
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    Object.keys(data).some((field) => !ALLOWED_FIELDS.has(field))
  ) {
    throw new HttpError(400, 'Please check the enquiry details and try again.')
  }

  const company = readString(data, 'company', 120)
  if (company) return { ignored: true }

  const captchaToken = readString(data, 'captchaToken', 2048)
  const enquiry = {
    name: readString(data, 'name', 120),
    email: readString(data, 'email', 254),
    phone: readString(data, 'phone', 40),
    eventType: readString(data, 'eventType', 80) || 'Wedding',
    eventDate: readString(data, 'eventDate', 10),
    venue: readString(data, 'venue', 200),
    packageName: readString(data, 'packageName', 120),
    notes: readString(data, 'notes', 2000),
  }

  if (!captchaToken || !enquiry.name || (!enquiry.email && !enquiry.phone)) {
    throw new HttpError(400, 'Please check the enquiry details and try again.')
  }

  if (
    enquiry.email &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enquiry.email)
  ) {
    throw new HttpError(400, 'Please check the enquiry details and try again.')
  }

  if (
    enquiry.phone &&
    !/^[+()\d\s.-]{7,40}$/.test(enquiry.phone)
  ) {
    throw new HttpError(400, 'Please check the enquiry details and try again.')
  }

  if (enquiry.eventDate) {
    const parsedDate = new Date(`${enquiry.eventDate}T00:00:00.000Z`)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(enquiry.eventDate) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== enquiry.eventDate
    ) {
      throw new HttpError(400, 'Please check the enquiry details and try again.')
    }
  }

  return { captchaToken, enquiry }
}

function base64UrlEncode(value) {
  const bytes =
    typeof value === 'string' ? new TextEncoder().encode(value) : value
  let binary = ''

  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }

  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

function decodePrivateKey(pem) {
  const encoded = pem
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----/g, '')
    .replace(/\s/g, '')
  const binary = atob(encoded)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

async function getFirestoreAccessToken(env) {
  const clientEmail = env.FIREBASE_CLIENT_EMAIL
  const privateKeyPem = env.FIREBASE_PRIVATE_KEY
  const projectId = env.FIREBASE_PROJECT_ID
  const now = Math.floor(Date.now() / 1000)

  if (!clientEmail || !privateKeyPem || !projectId) {
    throw new HttpError(503, 'Online enquiries are not configured.')
  }

  if (
    accessTokenCache?.clientEmail === clientEmail &&
    accessTokenCache.expiresAt > now + 60
  ) {
    return accessTokenCache.value
  }

  const signingKey = await crypto.subtle.importKey(
    'pkcs8',
    decodePrivateKey(privateKeyPem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const unsignedToken = [
    base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' })),
    base64UrlEncode(
      JSON.stringify({
        iss: clientEmail,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      }),
    ),
  ].join('.')
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    signingKey,
    new TextEncoder().encode(unsignedToken),
  )
  const assertion = `${unsignedToken}.${base64UrlEncode(new Uint8Array(signature))}`
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })

  if (!tokenResponse.ok) {
    throw new HttpError(503, 'Online enquiries are temporarily unavailable.')
  }

  const tokenData = await tokenResponse.json()
  if (!tokenData.access_token) {
    throw new HttpError(503, 'Online enquiries are temporarily unavailable.')
  }

  accessTokenCache = {
    clientEmail,
    value: tokenData.access_token,
    expiresAt: now + Number(tokenData.expires_in || 3600),
  }

  return accessTokenCache.value
}

async function verifyTurnstile(token, ipAddress, origin, env) {
  if (!env.TURNSTILE_SECRET_KEY) {
    throw new HttpError(503, 'Online enquiry verification is not configured.')
  }

  const response = await fetch(
    'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET_KEY,
        response: token,
        remoteip: ipAddress,
      }),
    },
  )

  if (!response.ok) {
    throw new HttpError(503, 'Online verification is temporarily unavailable.')
  }

  const result = await response.json()
  const expectedHostname = new URL(origin).hostname.toLowerCase()
  if (
    result.success !== true ||
    result.action !== 'public_enquiry' ||
    result.hostname?.toLowerCase() !== expectedHostname
  ) {
    throw new HttpError(400, 'Please complete verification and try again.')
  }
}

async function createHmacHex(secret, value) {
  if (!secret || secret.length < 32) {
    throw new HttpError(503, 'Online enquiry protection is not configured.')
  }

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(value),
  )

  return [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function firestoreDocumentUrl(projectId, path) {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${path}`
}

async function isPublicEnquiryEnabled(projectId, accessToken) {
  const response = await fetch(
    firestoreDocumentUrl(projectId, 'websiteContent/publicSettings'),
    { headers: { Authorization: `Bearer ${accessToken}` } },
  )

  if (response.status === 404) return false
  if (!response.ok) {
    throw new HttpError(503, 'Online enquiries are temporarily unavailable.')
  }

  const document = await response.json()
  return document.fields?.publicEnquiryEnabled?.booleanValue === true
}

async function writeEnquiry(projectId, accessToken, enquiry) {
  const now = new Date().toISOString()
  const fields = Object.fromEntries(
    Object.entries({
      ...enquiry,
      status: 'New',
      source: 'website',
      followUpDate: '',
    }).map(([key, value]) => [key, { stringValue: value }]),
  )
  fields.createdAt = { timestampValue: now }
  fields.updatedAt = { timestampValue: now }

  const response = await fetch(
    firestoreDocumentUrl(projectId, 'enquiries'),
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fields }),
    },
  )

  if (!response.ok) {
    console.error('Firestore enquiry creation failed:', response.status)
    throw new HttpError(503, 'Unable to send your enquiry. Please try again.')
  }
}

async function applyRateLimit(ipAddress, env) {
  if (!env.ENQUIRY_RATE_LIMITER) {
    throw new HttpError(503, 'Online enquiry protection is not configured.')
  }

  const rateLimitId = await createHmacHex(env.ENQUIRY_RATE_LIMIT_SALT, ipAddress)
  const durableObjectId = env.ENQUIRY_RATE_LIMITER.idFromName(rateLimitId)
  const limiter = env.ENQUIRY_RATE_LIMITER.get(durableObjectId)
  const response = await limiter.fetch('https://rate-limiter/check', {
    method: 'POST',
  })

  if (response.status === 429) {
    throw new HttpError(429, 'Please wait before sending another enquiry.')
  }
  if (!response.ok) {
    throw new HttpError(503, 'Online enquiry protection is temporarily unavailable.')
  }
}

async function readLimitedBody(request) {
  const reader = request.body?.getReader()
  if (!reader) return ''

  const chunks = []
  let totalBytes = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    totalBytes += value.byteLength
    if (totalBytes > MAX_REQUEST_BYTES) {
      throw new HttpError(413, 'The enquiry is too large.')
    }
    chunks.push(value)
  }

  const bytes = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }

  return new TextDecoder().decode(bytes)
}

async function submitEnquiry(request, origin, env) {
  const contentLength = Number(request.headers.get('Content-Length') || 0)
  if (contentLength > MAX_REQUEST_BYTES) {
    throw new HttpError(413, 'The enquiry is too large.')
  }

  if (
    request.headers
      .get('Content-Type')
      ?.split(';', 1)[0]
      .trim()
      .toLowerCase() !== 'application/json'
  ) {
    throw new HttpError(415, 'Please submit the enquiry using the website form.')
  }

  const rawBody = await readLimitedBody(request)

  let input
  try {
    input = JSON.parse(rawBody)
  } catch {
    throw new HttpError(400, 'Please check the enquiry details and try again.')
  }

  const validated = validateEnquiry(input)
  if (validated.ignored) return { status: 200, body: { ignored: true } }

  const ipAddress = request.headers.get('CF-Connecting-IP')
  if (!ipAddress) {
    throw new HttpError(503, 'Unable to verify the enquiry source.')
  }

  await verifyTurnstile(validated.captchaToken, ipAddress, origin, env)

  const accessToken = await getFirestoreAccessToken(env)
  const projectId = env.FIREBASE_PROJECT_ID
  if (!(await isPublicEnquiryEnabled(projectId, accessToken))) {
    throw new HttpError(
      409,
      'Online enquiries are currently closed. Please email the studio.',
    )
  }

  await applyRateLimit(ipAddress, env)
  await writeEnquiry(projectId, accessToken, validated.enquiry)

  return { status: 201, body: { success: true } }
}

export class EnquiryRateLimiter {
  constructor(state) {
    this.state = state
  }

  async fetch(request) {
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 })
    }

    const now = Date.now()
    const allowed = await this.state.storage.transaction(async (transaction) => {
      const saved = await transaction.get('timestamps')
      const cutoff = now - RATE_WINDOW_MS
      const recent = Array.isArray(saved)
        ? saved.filter((timestamp) => Number.isSafeInteger(timestamp) && timestamp > cutoff)
        : []

      if (recent.length >= MAX_ENQUIRIES_PER_HOUR) return false

      recent.push(now)
      await transaction.put('timestamps', recent)
      return true
    })

    if (allowed) {
      await this.state.storage.setAlarm(now + RATE_WINDOW_MS)
    }

    return jsonResponse({ allowed }, allowed ? 200 : 429)
  }

  async alarm() {
    const now = Date.now()
    const saved = await this.state.storage.get('timestamps')
    const cutoff = now - RATE_WINDOW_MS
    const recent = Array.isArray(saved)
      ? saved.filter((timestamp) => Number.isSafeInteger(timestamp) && timestamp > cutoff)
      : []

    if (recent.length === 0) {
      await this.state.storage.delete('timestamps')
      return
    }

    await this.state.storage.put('timestamps', recent)
    await this.state.storage.setAlarm(Math.min(...recent) + RATE_WINDOW_MS)
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin')
    if (!isAllowedOrigin(origin, env.ALLOWED_ORIGINS || '')) {
      return jsonResponse({ error: 'Origin is not allowed.' }, 403)
    }

    const corsHeaders = {
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders })
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed.' }, 405, corsHeaders)
    }

    try {
      const result = await submitEnquiry(request, origin, env)
      return jsonResponse(result.body, result.status, corsHeaders)
    } catch (error) {
      if (error instanceof HttpError) {
        return jsonResponse({ error: error.message }, error.status, corsHeaders)
      }

      console.error('Public enquiry request failed:', error)
      return jsonResponse(
        { error: 'Unable to send your enquiry. Please try again.' },
        502,
        corsHeaders,
      )
    }
  },
}
