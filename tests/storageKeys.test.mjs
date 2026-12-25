import './vite-compat.mjs'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
const { LEGACY_KEYS, STORAGE_KEYS, readStorage } =
  await import('../src/services/storageKeys.js')

function fakeStorage(entries = {}) {
  const map = new Map(Object.entries(entries))
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  }
}

describe('storage keys', () => {
  test('every key uses the grand-pokedex- prefix and is unique', () => {
    const keys = Object.values(STORAGE_KEYS)
    assert.ok(keys.every((k) => k.startsWith('grand-pokedex-')))
    assert.equal(new Set(keys).size, keys.length)
  })

  test('migrates every legacy value unchanged and removes the old key', () => {
    for (const [name, legacy] of Object.entries(LEGACY_KEYS)) {
      const value = JSON.stringify({ name, text: 'Ash ✨' })
      const storage = fakeStorage({ [legacy[0]]: value })
      assert.equal(readStorage(STORAGE_KEYS[name], legacy, storage), value)
      assert.deepEqual([...storage.map], [[STORAGE_KEYS[name], value]])
    }
  })

  test('takes the first legacy key that exists', () => {
    const storage = fakeStorage({ second: 'b', third: 'c' })
    const value = readStorage('new', ['first', 'second', 'third'], storage)
    assert.equal(value, 'b')
    assert.deepEqual(
      [...storage.map],
      [
        ['third', 'c'],
        ['new', 'b'],
      ],
    )
  })

  test('the new key wins over a legacy key, even when empty', () => {
    const storage = fakeStorage({ new: '', old: 'stale' })
    assert.equal(readStorage('new', ['old'], storage), '')
    assert.equal(storage.map.get('old'), 'stale')
  })

  test('keeps the legacy entry when writing the new key fails', () => {
    const storage = fakeStorage({ old: 'keep me' })
    storage.setItem = () => {
      throw new Error('QuotaExceededError')
    }
    assert.equal(readStorage('new', ['old'], storage), 'keep me')
    assert.deepEqual([...storage.map], [['old', 'keep me']])
  })

  test('returns null for missing or blocked storage', () => {
    assert.equal(readStorage('new', ['old'], null), null)
    assert.equal(readStorage('new', ['old'], {}), null)
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError')
      },
    }
    assert.equal(readStorage('new', ['old'], blocked), null)
    assert.equal(readStorage('new', ['old'], fakeStorage()), null)
  })
})
