import './vite-compat.mjs'
import { before, test } from 'node:test'
import assert from 'node:assert/strict'
const { loadSim, memberToPokemonSet, BattleSession } =
  await import('../src/services/battleEngine.js')

let dex
before(async () => {
  dex = (await loadSim()).Dex
})

test('converts a team member into a simulator set', () => {
  const set = memberToPokemonSet(dex, {
    slug: 'pikachu',
    speciesId: 25,
    nickname: 'Sparky',
    abilitySlug: 'static',
    item: 'Light Ball',
    level: 50,
    nature: 'Jolly',
    shiny: true,
    moves: ['volt-tackle', 'thunderbolt', 'surf', 'quick-attack'],
    evs: { hp: 4, atk: 252, def: 0, spa: 0, spd: 0, spe: 252 },
    ivs: { hp: 31, atk: 0, def: 31, spa: 31, spd: 31, spe: 31 },
  })
  assert.equal(set.name, 'Sparky')
  assert.equal(set.species, 'Pikachu')
  assert.equal(set.item, 'Light Ball')
  assert.equal(set.ability, 'Static')
  assert.deepEqual(set.moves, [
    'Volt Tackle',
    'Thunderbolt',
    'Surf',
    'Quick Attack',
  ])
  assert.equal(set.nature, 'Jolly')
  assert.equal(set.shiny, true)
  assert.equal(set.evs.atk, 252)
  assert.equal(set.ivs.atk, 0)
})

test('fills safe defaults for empty moves, bad levels and unknown items', () => {
  const set = memberToPokemonSet(dex, {
    slug: 'pikachu',
    speciesId: 25,
    moves: [],
    level: 999,
    item: 'Not An Item',
  })
  assert.equal(set.level, 100)
  assert.equal(set.item, '')
  assert.ok(set.moves.length >= 1 && set.moves.length <= 4)
  assert.equal(set.nature, 'Serious')
  assert.deepEqual(set.evs, {
    hp: 85,
    atk: 85,
    def: 85,
    spa: 85,
    spd: 85,
    spe: 85,
  })
  assert.equal(memberToPokemonSet(dex, { slug: 'pikachu', level: -5 }).level, 1)
  assert.equal(memberToPokemonSet(dex, { slug: 'pikachu' }).level, 50)
})

test('starters stay hidden until their own send-out beat', async () => {
  const sim = await loadSim()
  const team = (slugs) => ({
    members: slugs.map((slug) => ({ slug, moves: ['tackle'] })),
  })
  const snapshots = []
  let session
  const done = new Promise((resolve) => {
    session = new BattleSession({
      sim,
      p1Team: team(['pikachu', 'bulbasaur']),
      p2Team: team(['charmander', 'squirtle']),
      speed: '2x',
      onStateChange: (s) => {
        snapshots.push(s)
        if (s.waitingForPlayer) resolve()
      },
    })
  })
  session.start()
  await done
  session.destroy()

  const active = (s, side) => s.sides[side].pokemon[s.sides[side].activeIndex]
  const sentOut = { p1: false, p2: false }
  for (const s of snapshots) {
    const beat = s.activeBeat
    if (beat?.type === 'switch') sentOut[beat.side] = true
    for (const side of ['p1', 'p2']) {
      if (!sentOut[side]) assert.equal(active(s, side).recalled, true)
    }
  }
  assert.deepEqual(sentOut, { p1: true, p2: true })
  const last = snapshots.at(-1)
  assert.equal(active(last, 'p1').recalled, false)
  assert.equal(active(last, 'p2').recalled, false)
})
