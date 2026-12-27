import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker.js'

const NOT_FOUND_PAGE = '<!doctype html><title>Page not found</title>'

// Fake static asset store: known files answer 200, everything else 404
function fakeAssets() {
  const files = {
    '/': [
      '<!doctype html><title>Grand Pokédex</title>',
      'text/html; charset=utf-8',
    ],
    '/index.html': [
      '<!doctype html><title>Grand Pokédex</title>',
      'text/html; charset=utf-8',
    ],
    '/404.html': [NOT_FOUND_PAGE, 'text/html; charset=utf-8'],
    '/assets/index-abc123.js': ['console.log(1)', 'text/javascript'],
  }
  return {
    ASSETS: {
      async fetch(input) {
        const { pathname } = new URL(
          input instanceof Request ? input.url : String(input),
        )
        const file = files[pathname]
        if (!file) return new Response('not found', { status: 404 })
        return new Response(file[0], { headers: { 'Content-Type': file[1] } })
      },
    },
  }
}

const get = (path) => worker.fetch(new Request(path), fakeAssets())

function assertSecurityHeaders(res) {
  assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff')
  assert.equal(
    res.headers.get('Referrer-Policy'),
    'strict-origin-when-cross-origin',
  )
  assert.equal(res.headers.get('X-Frame-Options'), 'DENY')
  assert.equal(
    res.headers.get('Strict-Transport-Security'),
    'max-age=31536000; includeSubDomains',
  )
}

test('http requests redirect to https with path and query', async () => {
  const res = await get('http://pokedex.alirusta.workers.dev/?pokemon=pikachu')
  assert.equal(res.status, 301)
  assert.equal(
    res.headers.get('Location'),
    'https://pokedex.alirusta.workers.dev/?pokemon=pikachu',
  )
  assertSecurityHeaders(res)
})

test('local http requests are not redirected', async () => {
  const res = await get('http://localhost:8787/')
  assert.equal(res.status, 200)
})

test('home and ?pokemon= links answer 200 with revalidating HTML', async () => {
  for (const path of ['/', '/?pokemon=pikachu']) {
    const res = await get('https://pokedex.alirusta.workers.dev' + path)
    assert.equal(res.status, 200)
    assert.match(await res.text(), /Grand Pokédex/)
    assert.equal(
      res.headers.get('Cache-Control'),
      'public, max-age=0, must-revalidate',
    )
    assertSecurityHeaders(res)
  }
})

test('hashed assets are cached for a year', async () => {
  const res = await get(
    'https://pokedex.alirusta.workers.dev/assets/index-abc123.js',
  )
  assert.equal(res.status, 200)
  assert.equal(
    res.headers.get('Cache-Control'),
    'public, max-age=31536000, immutable',
  )
  assertSecurityHeaders(res)
})

test('unknown paths answer 404 with the 404 page', async () => {
  const res = await get('https://pokedex.alirusta.workers.dev/missing-page')
  assert.equal(res.status, 404)
  assert.equal(res.headers.get('Content-Type'), 'text/html; charset=utf-8')
  assert.equal(await res.text(), NOT_FOUND_PAGE)
  assert.equal(
    res.headers.get('Cache-Control'),
    'public, max-age=0, must-revalidate',
  )
  assertSecurityHeaders(res)
})
