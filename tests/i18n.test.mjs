import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { LANGUAGES, TRANSLATIONS } = await import('../src/i18n/translations.js')

// Sorted dotted paths of every leaf, so a missing or extra string shows up by name
function keyPaths(value, prefix = '') {
  if (value === null || typeof value !== 'object') return [prefix]
  return Object.entries(value)
    .flatMap(([k, v]) => keyPaths(v, prefix ? `${prefix}.${k}` : k))
    .sort()
}

test('every language has the same nested keys as English', () => {
  assert.deepEqual(
    Object.keys(TRANSLATIONS),
    LANGUAGES.map((l) => l.code),
  )
  const expected = keyPaths(TRANSLATIONS.en)
  for (const [code, strings] of Object.entries(TRANSLATIONS)) {
    assert.deepEqual(keyPaths(strings), expected, code)
  }
})
