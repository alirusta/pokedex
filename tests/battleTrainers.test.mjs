import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { AVATAR_SPRITES, ICONIC_TRAINERS, TRAINER_GROUPS, trainerSpriteUrl } =
  await import('../src/services/battleTrainers.js')

test('has 30 trainers with unique ids across the expected groups', () => {
  assert.deepEqual(
    TRAINER_GROUPS.map((g) => [g.id, g.trainers.length]),
    [
      ['champions', 8],
      ['worldChampions', 6],
      ['rivals', 4],
      ['elite', 4],
      ['gym', 8],
    ],
  )
  assert.equal(ICONIC_TRAINERS.length, 30)
  const ids = ICONIC_TRAINERS.map((t) => t.id)
  assert.equal(new Set(ids).size, 30)
  for (const id of ids) assert.match(id, /^trainer:[a-z0-9-]+$/)
})

test('every trainer has localized names, a title, a sprite and a valid team', () => {
  for (const t of ICONIC_TRAINERS) {
    assert.equal(t.trainer, true, t.id)
    for (const lang of ['en', 'de', 'ja']) {
      assert.ok(t.names[lang], `${t.id} name ${lang}`)
      assert.ok(t.title[lang], `${t.id} title ${lang}`)
    }
    assert.match(trainerSpriteUrl(t.spriteSlug), /\/trainers\/[a-z0-9-]+\.png$/)
    assert.ok(t.members.length >= 1 && t.members.length <= 6, t.id)
    const uids = t.members.map((m) => m.uid)
    assert.equal(new Set(uids).size, uids.length, t.id)
    for (const m of t.members) {
      assert.ok(m.slug && Number.isInteger(m.speciesId), `${t.id} ${m.slug}`)
      assert.equal(m.level, 50)
      assert.ok(m.moves.length >= 1 && m.moves.length <= 4, `${t.id} ${m.slug}`)
      const evTotal = Object.values(m.evs).reduce((a, b) => a + b, 0)
      assert.ok(evTotal <= 508, `${t.id} ${m.slug} EVs ${evTotal}`)
    }
  }
})

test('player avatars ethan and lyra are available', () => {
  assert.deepEqual(AVATAR_SPRITES, { male: 'ethan', female: 'lyra' })
})
