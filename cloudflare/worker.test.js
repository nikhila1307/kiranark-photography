import assert from 'node:assert/strict'
import test from 'node:test'

import {
  EnquiryRateLimiter,
  isAllowedOrigin,
  validateEnquiry,
} from './worker.js'

test('validates and normalizes public enquiry data', () => {
  const result = validateEnquiry({
    name: '  A Wedding Couple  ',
    email: ' couple@example.com ',
    phone: '',
    captchaToken: 'verified-later',
  })

  assert.equal(result.captchaToken, 'verified-later')
  assert.deepEqual(result.enquiry, {
    name: 'A Wedding Couple',
    email: 'couple@example.com',
    phone: '',
    eventType: 'Wedding',
    eventDate: '',
    venue: '',
    packageName: '',
    notes: '',
  })
})

test('rejects invalid dates, missing contact details, and unknown fields', () => {
  assert.throws(
    () =>
      validateEnquiry({
        name: 'A Wedding Couple',
        email: '',
        phone: '',
        captchaToken: 'verified-later',
      }),
    /check the enquiry details/,
  )

  assert.throws(
    () =>
      validateEnquiry({
        name: 'A Wedding Couple',
        email: 'couple@example.com',
        eventDate: '2026-02-30',
        captchaToken: 'verified-later',
      }),
    /check the enquiry details/,
  )

  assert.throws(
    () =>
      validateEnquiry({
        name: 'A Wedding Couple',
        email: 'couple@example.com',
        captchaToken: 'verified-later',
        isAdmin: true,
      }),
    /check the enquiry details/,
  )
})

test('ignores submissions caught by the honeypot', () => {
  assert.deepEqual(validateEnquiry({ company: 'spam' }), { ignored: true })
})

test('allows only exact configured website origins', () => {
  assert.equal(
    isAllowedOrigin(
      'https://kiranark.example',
      'https://kiranark.example, https://www.kiranark.example',
    ),
    true,
  )
  assert.equal(
    isAllowedOrigin('https://attacker.example', 'https://kiranark.example'),
    false,
  )
  assert.equal(
    isAllowedOrigin('https://kiranark.example.evil', 'https://kiranark.example'),
    false,
  )
})

test('limits each rate-limiter identity to three requests per hour', async () => {
  const values = new Map()
  let transactionQueue = Promise.resolve()
  const storage = {
    async transaction(callback) {
      const result = transactionQueue.then(() =>
        callback({
          get: async (key) => values.get(key),
          put: async (key, value) => values.set(key, value),
        }),
      )
      transactionQueue = result.then(
        () => undefined,
        () => undefined,
      )
      return result
    },
    async setAlarm() {},
  }
  const limiter = new EnquiryRateLimiter({ storage })
  const request = new Request('https://rate-limiter/check', { method: 'POST' })

  const results = await Promise.all(
    Array.from({ length: 4 }, () => limiter.fetch(request.clone())),
  )

  assert.deepEqual(
    results.map((result) => result.status).sort(),
    [200, 200, 200, 429],
  )
})
