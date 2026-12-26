import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { loadSim, BattleSession, highestTeamLevel } =
  await import('../src/services/battleEngine.js')

// Builds a session and returns the opponent levels shown in the battle state (HUD source)
async function opponentLevels(p1Levels, p2Levels, format = '6v6') {
  const sim = await loadSim()
  const team = (levels, slug) => ({
    members: levels.map((level) => ({ slug, level, moves: ['tackle'] })),
  })
  const session = new BattleSession({
    sim,
    p1Team: team(p1Levels, 'pikachu'),
    p2Team: team(p2Levels, 'charmander'),
    format,
    speed: 'instant',
    onStateChange: () => {},
  })
  const levels = session.state.sides.p2.pokemon.map((m) => m.level)
  const player = session.state.sides.p1.pokemon.map((m) => m.level)
  session.destroy()
  return { levels, player }
}

test('opponent team scales to the player team highest level', async () => {
  assert.deepEqual(
    (await opponentLevels([100, 100], [50, 50])).levels,
    [100, 100],
  )
  assert.deepEqual(
    (await opponentLevels([50, 100], [50, 50, 50])).levels,
    [100, 100, 100],
  )
  assert.deepEqual((await opponentLevels([50], [50, 50])).levels, [50, 50])
  // Player levels stay untouched, and 1v1 still uses the whole player team
  const mixed = await opponentLevels([50, 100], [50], '1v1')
  assert.deepEqual(mixed.levels, [100])
  assert.deepEqual(mixed.player, [50])
})

test('highest team level defaults to 50 and clamps to 1-100', () => {
  assert.equal(highestTeamLevel([]), 50)
  assert.equal(highestTeamLevel([{}]), 50)
  assert.equal(highestTeamLevel([{ level: 999 }, { level: 3 }]), 100)
  assert.equal(highestTeamLevel([{ level: -4 }]), 1)
})
