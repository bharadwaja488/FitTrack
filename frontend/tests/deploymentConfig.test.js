import test from 'node:test'
import assert from 'node:assert/strict'
import { createVercelConfig } from '../vercelConfig.js'

test('Vercel proxies the API before applying the SPA fallback', () => {
  const config = createVercelConfig('https://fittrack-api.example.com/')
  assert.deepEqual(config.headers[0], {
    source: '/(.*)',
    headers: [
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
    ],
  })
  assert.deepEqual(config.rewrites, [
    {
      source: '/api/:path*',
      destination: 'https://fittrack-api.example.com/api/:path*',
    },
    {
      source: '/((?!assets/).*)',
      destination: '/index.html',
    },
  ])
})

test('long-lived caching is limited to Vite assets and never serves the SPA for missing chunks', () => {
  const { headers, rewrites } = createVercelConfig('https://fittrack-api.example.com')
  const rules = headers.filter(rule => rule.headers.some(h => h.key === 'Cache-Control'))
  assert.deepEqual(rules.map(rule => rule.source), ['/assets/:path*', '/favicon.svg', '/trail.webp'])
  assert.equal(rules[0].headers[0].value, 'public, max-age=31536000, immutable')
  const spa = new RegExp('^' + rewrites.at(-1).source + '$')
  assert.equal(spa.test('/assets/old-chunk.js'), false)
  assert.equal(spa.test('/app/activity'), true)
  assert.equal(spa.test('/'), true)
})

test('Vercel configuration requires a public HTTPS origin without a path', () => {
  for (const invalid of [
    undefined,
    'http://fittrack-api.example.com',
    'https://fittrack-api.example.com/api',
    'https://user:password@fittrack-api.example.com',
    'https://localhost:5000',
    'not a URL',
  ]) {
    assert.throws(() => createVercelConfig(invalid))
  }
})
