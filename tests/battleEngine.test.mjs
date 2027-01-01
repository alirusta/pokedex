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

// Runs a battle at instant speed and returns the session snapshots per P1 choice
async function playBattle(p1, p2, p1Choices) {
  const sim = await loadSim()
  const snaps = []
  let waiting
  const next = () => new Promise((resolve) => (waiting = resolve))
  let ready = next()
  const session = new BattleSession({
    sim,
    p1Team: { members: p1 },
    p2Team: { members: p2 },
    speed: 'instant',
    onStateChange: (s) => {
      snaps.push(s)
      if (s.waitingForPlayer || s.status === 'ended') waiting(s)
    },
  })
  session.start()
  let s = await ready
  for (const choice of p1Choices) {
    if (s.status === 'ended') break
    ready = next()
    session.chooseP1(choice)
    s = await ready
  }
  session.destroy()
  return snaps
}

const blissey = [{ slug: 'blissey', moves: ['protect'], level: 100 }]
const activeOf = (s, side) => s.sides[side].pokemon[s.sides[side].activeIndex]
test('G-Max Charizard can Dynamax in Gen 9, doubles HP and reverts after 3 turns', async () => {
  const snaps = await playBattle(
    [
      {
        slug: 'charizard',
        gmax: true,
        moves: ['flamethrower'],
        level: 100,
      },
    ],
    blissey,
    ['move 1 dynamax', 'move 1', 'move 1', 'move 1'],
  )
  // Turn 1 request offers Dynamax
  const first = snaps.find((s) => s.waitingForPlayer)
  assert.equal(first.request.active[0].canDynamax, true)

  const gmaxStates = snaps.filter(
    (s) => activeOf(s, 'p1').speciesName === 'Charizard-Gmax',
  )
  assert.ok(gmaxStates.length > 0, 'Gmax form shown')
  assert.equal(activeOf(gmaxStates[0], 'p1').spriteSlug, 'charizard-gmax')
  const base = activeOf(first, 'p1')
  // HP doubles once the silent Dynamax heal lands
  assert.equal(
    Math.max(...gmaxStates.map((s) => activeOf(s, 'p1').maxHp)),
    base.maxHp * 2,
  )

  // Turns 1-3 use G-Max Wildfire, turn 4 is back to Flamethrower and base form
  const p1Moves = snaps
    .at(-1)
    .log.filter((e) => e.kind === 'move' && e.side === 'p1')
    .map((e) => e.move)
  assert.deepEqual(p1Moves, [
    'G-Max Wildfire',
    'G-Max Wildfire',
    'G-Max Wildfire',
    'Flamethrower',
  ])
  const last = snaps.at(-1)
  assert.equal(activeOf(last, 'p1').speciesName, 'Charizard')
  assert.equal(activeOf(last, 'p1').maxHp, base.maxHp)
  assert.equal(last.request.active[0].canDynamax, undefined)
})

test('a Water move under Dynamax becomes Max Geyser and starts rain', async () => {
  const snaps = await playBattle(
    [{ slug: 'blastoise', moves: ['surf'], level: 100 }],
    // Blissey attacks instead of Protect, which would block Max Geyser's rain
    [{ slug: 'blissey', moves: ['tackle'], level: 100 }],
    ['move 1 dynamax'],
  )
  const log = snaps.at(-1).log
  assert.ok(log.some((e) => e.kind === 'move' && /Max Geyser/.test(e.move)))
  assert.equal(snaps.at(-1).weather, 'rain')
})

test('Mega Stone holders still Mega Evolve and cannot Dynamax', async () => {
  const snaps = await playBattle(
    [
      {
        slug: 'charizard',
        item: 'Charizardite X',
        moves: ['flare-blitz'],
        level: 100,
      },
    ],
    blissey,
    ['move 1 mega'],
  )
  const first = snaps.find((s) => s.waitingForPlayer)
  assert.equal(first.request.active[0].canMegaEvo, true)
  assert.equal(first.request.active[0].canDynamax, undefined)
  assert.equal(snaps.at(-1).sides.p1.pokemon[0].speciesName, 'Charizard-Mega-X')
  assert.equal(snaps.at(-1).p1UsedMega, true)
})

test('alternate forms keep their own Gigantamax form beside a related Pokemon', async () => {
  for (const [slug, other, expected, types] of [
    [
      'urshifu-rapid-strike',
      'urshifu',
      'Urshifu-Rapid-Strike',
      ['fighting', 'water'],
    ],
    [
      'toxtricity-low-key',
      'toxtricity',
      'Toxtricity-Low-Key',
      ['electric', 'poison'],
    ],
  ]) {
    const snaps = await playBattle(
      [
        { slug, gmax: true, moves: ['tackle'], level: 100 },
        { slug: other, moves: ['tackle'], level: 100 },
      ],
      blissey,
      ['move 1 dynamax', 'move 1', 'move 1'],
    )
    const active = snaps.filter((s) => s.waitingForPlayer).slice(1)
    assert.equal(activeOf(active[0], 'p1').speciesName, expected + '-Gmax')
    assert.deepEqual(activeOf(active[0], 'p1').types, types)
    assert.equal(active[0].sides.p1.pokemon[1].gmaxFrom || null, null)
    assert.equal(activeOf(snaps.at(-1), 'p1').speciesName, expected)
    assert.ok(snaps.at(-1).sides.p1.pokemon.every((m) => !m.gmaxFrom))
  }
})

// Snapshots where the given side's active mon is Dynamaxed, with its turns left
const dynamaxTurnsOf = (snaps, side) =>
  snaps
    .filter((s) => activeOf(s, side).dynamax)
    .map((s) => activeOf(s, side).dynamaxTurns)
const logKinds = (s) => s.log.map((e) => e.kind)

test('plain Dynamax marks the mon, counts down turns and ends after 3 turns', async () => {
  const snaps = await playBattle(
    [{ slug: 'blissey', moves: ['soft-boiled'], level: 100 }],
    [{ slug: 'chansey', moves: ['soft-boiled'], level: 100 }],
    ['move 1 dynamax', 'move 1', 'move 1', 'move 1'],
  )
  const turns = dynamaxTurnsOf(snaps, 'p1')
  assert.ok(turns.length > 0, 'plain Dynamax is tracked')
  assert.deepEqual([...new Set(turns)], [3, 2, 1])
  // The request while Dynamaxed carries the Max Move data for the buttons
  const during = snaps.find(
    (s) => s.waitingForPlayer && activeOf(s, 'p1').dynamax,
  )
  assert.deepEqual(during.request.active[0].maxMoves.maxMoves[0], {
    move: 'maxguard',
    target: 'self',
    id: 'maxguard',
    name: 'Max Guard',
    type: 'normal',
    category: 'Status',
    basePower: 0,
    accuracy: true,
    priority: 0,
    shortDesc: during.request.active[0].maxMoves.maxMoves[0].shortDesc,
  })
  const last = snaps.at(-1)
  assert.equal(activeOf(last, 'p1').dynamax, false)
  assert.ok(logKinds(last).includes('dynamax'))
  assert.ok(logKinds(last).includes('dynamaxEnd'))
})

test('Max Moves take type and power from the base move', async () => {
  const snaps = await playBattle(
    [
      {
        slug: 'cinderace',
        moves: ['flare-blitz', 'temper-flare', 'protect'],
        level: 100,
      },
    ],
    [{ slug: 'blissey', moves: ['soft-boiled'], level: 100 }],
    ['move 1 dynamax'],
  )
  const during = snaps.find(
    (s) => s.waitingForPlayer && activeOf(s, 'p1').dynamax,
  )
  const max = during.request.active[0].maxMoves.maxMoves
  assert.deepEqual(
    max.map((m) => [m.name, m.type, m.basePower]),
    [
      ['Max Flare', 'fire', 140],
      ['Max Flare', 'fire', 130],
      ['Max Guard', 'normal', 0],
    ],
  )
})

test('switching out clears plain Dynamax', async () => {
  const snaps = await playBattle(
    [
      { slug: 'blissey', moves: ['soft-boiled'], level: 100 },
      { slug: 'pikachu', moves: ['tackle'], level: 100 },
    ],
    [{ slug: 'chansey', moves: ['soft-boiled'], level: 100 }],
    ['move 1 dynamax', 'switch 2'],
  )
  assert.ok(dynamaxTurnsOf(snaps, 'p1').length > 0)
  const last = snaps.at(-1)
  assert.equal(activeOf(last, 'p1').speciesName, 'Pikachu')
  assert.ok(last.sides.p1.pokemon.every((m) => !m.dynamax))
})

test('fainting clears plain Dynamax', async () => {
  const snaps = await playBattle(
    [
      { slug: 'magikarp', moves: ['tackle'], level: 1 },
      { slug: 'pikachu', moves: ['tackle'], level: 100 },
    ],
    [{ slug: 'machamp', moves: ['dynamic-punch'], level: 100 }],
    ['move 1 dynamax', 'switch 2'],
  )
  assert.ok(
    snaps.some((s) =>
      s.sides.p1.pokemon.some((m) => m.speciesName === 'Magikarp' && m.dynamax),
    ),
  )
  const karp = snaps
    .at(-1)
    .sides.p1.pokemon.find((m) => m.speciesName === 'Magikarp')
  assert.equal(karp.fainted, true)
  assert.equal(karp.dynamax, false)
})

test('Gigantamax still swaps the sprite and is tracked as Dynamax', async () => {
  const snaps = await playBattle(
    [{ slug: 'charizard', gmax: true, moves: ['flamethrower'], level: 100 }],
    [{ slug: 'chansey', moves: ['soft-boiled'], level: 100 }],
    ['move 1 dynamax', 'move 1', 'move 1', 'move 1'],
  )
  const gmax = snaps.filter(
    (s) => activeOf(s, 'p1').speciesName === 'Charizard-Gmax',
  )
  assert.ok(gmax.length > 0)
  assert.ok(gmax.every((s) => activeOf(s, 'p1').dynamax))
  assert.equal(
    gmax.find((s) => s.waitingForPlayer).request.active[0].maxMoves.maxMoves[0]
      .name,
    'G-Max Wildfire',
  )
  const last = snaps.at(-1)
  assert.equal(activeOf(last, 'p1').speciesName, 'Charizard')
  assert.equal(activeOf(last, 'p1').dynamax, false)
})

test('silent heals update HP without a log line or heal beat; normal heals still log', async () => {
  const sim = await loadSim()
  let ready
  const started = new Promise((resolve) => (ready = resolve))
  const session = new BattleSession({
    sim,
    p1Team: {
      members: [{ slug: 'blissey', moves: ['soft-boiled'], level: 100 }],
    },
    p2Team: {
      members: [{ slug: 'chansey', moves: ['soft-boiled'], level: 100 }],
    },
    speed: 'instant',
    onStateChange: (s) => {
      if (s.waitingForPlayer) ready()
    },
  })
  session.start()
  await started

  // Collect beats without playing them back
  const beats = []
  session._enqueueBeat = (beat) => {
    beats.push({
      beat,
      mon: {
        ...session.state.sides.p1.pokemon[session.state.sides.p1.activeIndex],
      },
    })
  }
  session.state.log = []
  const mon = session.state.sides.p1.pokemon[session.state.sides.p1.activeIndex]
  mon.hp = 100
  mon.hpPct = 25

  session._handleProtocolLine('|-heal|p1a: Blissey|644/644|[silent]')
  assert.equal(mon.hp, 644)
  assert.equal(mon.maxHp, 644)
  assert.equal(mon.hpPct, 100)
  assert.deepEqual(session.state.log, [])
  assert.ok(beats.every((b) => b.beat?.type !== 'heal'))
  assert.ok(
    beats.some((b) => b.mon.hp === 644),
    'updated HP is shown',
  )

  session._handleProtocolLine('|-heal|p1a: Blissey|644/672')
  assert.equal(session.state.log.length, 1)
  assert.equal(session.state.log[0].kind, 'heal')
  assert.equal(beats.at(-1).beat.type, 'heal')
  session.destroy()
})
