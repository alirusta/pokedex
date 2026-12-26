import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { ICONIC_TRAINERS } = await import('../src/services/battleTrainers.js')
const { BATTLE_ARENAS, resolveBattleArena } =
  await import('../src/utils/battleArenas.js')

const arenaIds = new Set(BATTLE_ARENAS.map((a) => a.id))

test('there are 15 arenas with unique ids', () => {
  assert.equal(BATTLE_ARENAS.length, 15)
  assert.equal(arenaIds.size, 15)
})

test('all 30 preset trainers map to a valid arena', () => {
  assert.equal(ICONIC_TRAINERS.length, 30)
  for (const tr of ICONIC_TRAINERS) {
    const arena = resolveBattleArena('auto', tr.id)
    assert.ok(arenaIds.has(arena), tr.id + ' -> ' + arena)
    // Bare trainer ids resolve the same way
    assert.equal(
      resolveBattleArena('auto', tr.id.replace('trainer:', '')),
      arena,
    )
  }
  // Spot-check the lore mapping
  assert.equal(resolveBattleArena('auto', 'trainer:red'), 'mt-silver')
  assert.equal(resolveBattleArena('auto', 'trainer:giovanni'), 'rocket-hq')
  assert.equal(resolveBattleArena('auto', 'trainer:misty'), 'water-pool')
  assert.equal(resolveBattleArena('auto', 'trainer:raihan'), 'stadium')
})

test('every arena has EN, DE and JA names', () => {
  for (const arena of BATTLE_ARENAS) {
    for (const lang of ['en', 'de', 'ja']) {
      assert.equal(typeof arena.names[lang], 'string', arena.id + ' ' + lang)
      assert.ok(arena.names[lang].trim().length > 0, arena.id + ' ' + lang)
    }
  }
})

test('resolveBattleArena handles auto, overrides and fallbacks', () => {
  // Auto follows the opponent
  assert.equal(resolveBattleArena('auto', 'trainer:lance'), 'dragon-shrine')
  // Non-trainer and random opponents get the meadow
  assert.equal(resolveBattleArena('auto', 'starter-1'), 'meadow')
  assert.equal(resolveBattleArena('auto', 'random:p2'), 'meadow')
  assert.equal(resolveBattleArena('auto', null), 'meadow')
  assert.equal(resolveBattleArena('auto', undefined), 'meadow')
  assert.equal(resolveBattleArena('auto', 'trainer:nobody'), 'meadow')
  // Explicit arena overrides the trainer
  assert.equal(resolveBattleArena('meadow', 'trainer:red'), 'meadow')
  assert.equal(resolveBattleArena('water-pool', 'trainer:red'), 'water-pool')
  assert.equal(resolveBattleArena('rocket-hq', null), 'rocket-hq')
  // Unknown or invalid selections behave like auto
  assert.equal(resolveBattleArena('nope', 'trainer:brock'), 'rock-cavern')
  assert.equal(resolveBattleArena(undefined, 'trainer:n'), 'plasma-castle')
  assert.equal(resolveBattleArena('', 'saved-team'), 'meadow')
})
