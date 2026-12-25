import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { loadSim, BattleSession } =
  await import('../src/services/battleEngine.js')
const { createMember } = await import('../src/services/teams.js')
const { STARTER_TEAMS } = await import('../src/services/battlePresets.js')

const sim = await loadSim()

function until(check) {
  return new Promise((resolve, reject) => {
    const started = Date.now()
    const poll = () => {
      const value = check()
      if (value) resolve(value)
      else if (Date.now() - started > 5000) reject(new Error('timed out'))
      else setTimeout(poll, 5)
    }
    poll()
  })
}

// Runs a real battle; next() resolves with the state at the next player decision
async function battle(t, p1, p2) {
  let state = null
  let seen = 0
  const session = new BattleSession({
    sim,
    p1Team: { name: 'A', members: p1 },
    p2Team: { name: 'B', members: p2 },
    speed: 'instant',
    onStateChange: (next) => (state = next),
  })
  t.after(() => session.destroy())
  session.start()
  const next = async () => {
    const snapshot = await until(
      () => state?.waitingForPlayer && state.requestId > seen && state,
    )
    seen = snapshot.requestId
    return snapshot
  }
  return { session, next }
}

const speedOf = (state, side) =>
  state.sides[side].pokemon.find((m) => m.active).speed

const mon = (slug, moves, extra) => createMember(slug, { moves, ...extra })
const EVS0 = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }

test('default matchup shows Charizard 131 vs Swampert 91', async (t) => {
  const { next } = await battle(
    t,
    STARTER_TEAMS[0].members,
    STARTER_TEAMS[1].members,
  )
  const state = await next()
  assert.equal(speedOf(state, 'p1'), 131)
  assert.equal(speedOf(state, 'p2'), 91)
})

test('slow Brave Snorlax reads 45 and Jolteon 200', async (t) => {
  const { next } = await battle(
    t,
    [mon('snorlax', ['splash'], { nature: 'Brave', evs: EVS0 })],
    [mon('jolteon', ['splash'], { nature: 'Timid', evs: { spe: 252 } })],
  )
  const state = await next()
  assert.equal(speedOf(state, 'p1'), 45)
  assert.equal(speedOf(state, 'p2'), 200)
})

test('stat stages and paralysis apply on the next turn', async (t) => {
  // Splash keeps p2 passive; Glare never misses a non-immune target in practice
  const { session, next } = await battle(
    t,
    [mon('arbok', ['agility', 'glare'])],
    [mon('swampert', ['splash'])],
  )
  const first = await next()
  const [p1, p2] = [speedOf(first, 'p1'), speedOf(first, 'p2')]
  session.chooseP1('move 1')
  const boosted = await next()
  assert.equal(speedOf(boosted, 'p1'), p1 * 2)
  session.chooseP1('move 2')
  const slowed = await next()
  assert.equal(slowed.sides.p2.pokemon[0].status, 'par')
  assert.equal(speedOf(slowed, 'p2'), Math.floor(p2 / 2))
})

test('item, Tailwind and Trick Room are reflected', async (t) => {
  const { session, next } = await battle(
    t,
    [mon('jolteon', ['tailwind', 'trick-room'], { item: 'Choice Scarf' })],
    [mon('snorlax', ['splash'])],
  )
  const first = await next()
  assert.equal(speedOf(first, 'p1'), 241) // 161 x1.5 (Choice Scarf)
  assert.equal(first.trickRoom, false)
  session.chooseP1('move 1')
  assert.equal(speedOf(await next(), 'p1'), 483) // Tailwind x2
})

test('Trick Room is flagged without changing the Speed number', async (t) => {
  const { session, next } = await battle(
    t,
    [mon('bronzong', ['trick-room'])],
    [mon('snorlax', ['splash'])],
  )
  const first = await next()
  const speed = speedOf(first, 'p1')
  session.chooseP1('move 1')
  const state = await next()
  assert.equal(state.trickRoom, true)
  assert.equal(speedOf(state, 'p1'), speed)
})

test('a fainted active Pokémon has no Speed and does not throw', async (t) => {
  const { session, next } = await battle(
    t,
    [mon('pikachu', ['splash'], { level: 1 }), mon('snorlax', ['splash'])],
    [mon('jolteon', ['thunderbolt'])],
  )
  await next()
  session.chooseP1('move 1')
  const forced = await next()
  assert.equal(forced.request.forceSwitch?.[0], true)
  assert.equal(forced.sides.p1.pokemon[0].fainted, true)
  assert.ok(forced.sides.p1.pokemon[0].speed == null)
  session.chooseP1('switch 2')
  assert.ok(speedOf(await next(), 'p1') > 0)
})
