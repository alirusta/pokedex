import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { ARCHETYPES, generateRandomTeam } =
  await import('../src/services/battleRandomizer.js')

const evTotal = (evs) => Object.values(evs).reduce((a, b) => a + b, 0)

test('optimized archetypes are localized and hold six sets each', () => {
  assert.ok(ARCHETYPES.length > 0)
  const ids = ARCHETYPES.map((a) => a.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const a of ARCHETYPES) {
    for (const lang of ['en', 'de', 'ja']) assert.ok(a.names[lang], a.id)
    assert.equal(a.sets.length, 6, a.id)
  }
})

for (const mode of ['mayhem', 'optimized', 'legendaries']) {
  test(`${mode} generates six distinct, legal level-50 members`, async () => {
    for (let run = 0; run < 5; run += 1) {
      const team = await generateRandomTeam(mode)
      assert.equal(team.mode, mode)
      assert.equal(team.members.length, 6)
      const species = team.members.map((m) => m.speciesId)
      assert.equal(new Set(species).size, 6, 'duplicate species')
      for (const m of team.members) {
        assert.ok(m.slug)
        assert.equal(m.level, 50)
        assert.ok(m.moves.length >= 1 && m.moves.length <= 4, m.slug)
        assert.equal(new Set(m.moves).size, m.moves.length, m.slug)
        assert.ok(evTotal(m.evs) <= 508, m.slug)
        for (const v of Object.values(m.evs)) assert.ok(v >= 0 && v <= 252)
        assert.equal(typeof m.shiny, 'boolean')
      }
      if (mode === 'optimized') {
        assert.ok(ARCHETYPES.some((a) => a.id === team.archetype))
      }
    }
  })
}

test('an unknown mode falls back to mayhem', async () => {
  const team = await generateRandomTeam('unknown')
  assert.equal(team.mode, 'mayhem')
  assert.equal(team.members.length, 6)
})
