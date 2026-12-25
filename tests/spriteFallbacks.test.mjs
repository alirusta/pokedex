import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

const { ICONIC_TRAINERS, AVATAR_SPRITES } =
  await import('../src/services/battleTrainers.js')
const { BADGE_META } = await import('../src/services/trainerCard.js')

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function assertPng(path) {
  const bytes = readFileSync(new URL(path, import.meta.url))
  assert.ok(bytes.length > PNG_MAGIC.length, `${path} is empty`)
  assert.ok(bytes.subarray(0, 8).equals(PNG_MAGIC), `${path} is not a PNG`)
}

test('every trainer and avatar sprite has a local PNG', () => {
  const slugs = new Set(ICONIC_TRAINERS.map((t) => t.spriteSlug))
  for (const slug of Object.values(AVATAR_SPRITES)) slugs.add(slug)
  assert.equal(ICONIC_TRAINERS.length, 30)
  for (const slug of slugs) {
    assertPng(`../public/sprites/trainers/${slug}.png`)
  }
  const files = readdirSync(
    new URL('../public/sprites/trainers/', import.meta.url),
  )
  assert.equal(files.length, slugs.size)
})

test('every official Gym badge has a local PNG', () => {
  const urls = Object.values(BADGE_META)
    .map((m) => m.imageUrl)
    .filter(Boolean)
  assert.equal(urls.length, 9)
  for (const url of urls) {
    const file = url.slice(url.lastIndexOf('/') + 1)
    assertPng(`../public/sprites/badges/${file}`)
  }
  const files = readdirSync(
    new URL('../public/sprites/badges/', import.meta.url),
  )
  assert.equal(files.length, urls.length)
})
