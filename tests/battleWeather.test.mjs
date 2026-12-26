import '/workspace/pokedex/tests/vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { loadSim, BattleSession, weatherKeyFromId } =
  await import('../src/services/battleEngine.js')
const { getMegaButtonState } = await import('../src/services/battleForms.js')
const moveNames = (
  await import('../src/data/moveNames.json', { with: { type: 'json' } })
).default
const heldItems = (
  await import('../src/data/heldItems.json', { with: { type: 'json' } })
).default

// Runs a battle at instant speed; p1Choices are sent whenever P1 is asked
async function runBattle(p1, p2, p1Choices = [], maxChoices = 12) {
  const sim = await loadSim()
  const snaps = []
  let session
  let waiting
  const waitForInput = () =>
    new Promise((resolve) => {
      waiting = resolve
    })
  let ready = waitForInput()
  session = new BattleSession({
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
  let i = 0
  while (i < Math.min(p1Choices.length, maxChoices) && s.status !== 'ended') {
    ready = waitForInput()
    const choice = p1Choices[i++]
    session.chooseP1(typeof choice === 'function' ? choice(s) : choice)
    s = await ready
  }
  session.destroy()
  return { last: s, snaps }
}

const weatherLog = (s) =>
  s.log
    .filter((e) => e.kind === 'weather')
    .map((e) => e.weather + ':' + e.phase)

test('maps sim weather ids to weather keys', () => {
  assert.equal(weatherKeyFromId('RainDance'), 'rain')
  assert.equal(weatherKeyFromId('Snowscape'), 'snow')
  assert.equal(weatherKeyFromId('Snow'), 'snow')
  assert.equal(weatherKeyFromId('DesolateLand'), 'harshSun')
  assert.equal(weatherKeyFromId('PrimordialSea'), 'heavyRain')
  assert.equal(weatherKeyFromId('DeltaStream'), 'strongWinds')
  assert.equal(weatherKeyFromId('none'), null)
})

test('weather start, upkeep and end are logged and burst on start and upkeep', async () => {
  // Sand Stream lasts 5 turns: start, 4 upkeeps, then end
  const protect = Array(7).fill('move 2')
  const { last } = await runBattle(
    [{ slug: 'blissey', moves: ['tackle', 'protect'], level: 100 }],
    [{ slug: 'tyranitar', abilitySlug: 'sand-stream', moves: ['protect'] }],
    protect,
  )
  assert.deepEqual(weatherLog(last), [
    'sand:start',
    'sand:upkeep',
    'sand:upkeep',
    'sand:upkeep',
    'sand:upkeep',
    'sand:end',
  ])
  assert.equal(last.weather, null)
  assert.equal(last.weatherBurstId, 5)
  assert.ok(
    last.log.some((e) => e.kind === 'weatherDamage' && e.weather === 'sand'),
  )
})

test('Damp Rock extends rain from 5 to 8 turns', async () => {
  const phases = async (item) => {
    const { snaps } = await runBattle(
      [
        {
          slug: 'pelipper',
          abilitySlug: 'drizzle',
          item,
          moves: ['protect'],
          level: 100,
        },
      ],
      [{ slug: 'blissey', moves: ['protect'] }],
      Array(10).fill('move 1'),
    )
    return weatherLog(snaps.at(-1))
  }
  const plain = await phases(undefined)
  const rock = await phases('Damp Rock')
  assert.equal(plain.filter((p) => p === 'rain:upkeep').length, 4)
  assert.equal(plain.at(-1), 'rain:end')
  assert.equal(rock.filter((p) => p === 'rain:upkeep').length, 7)
  assert.equal(rock.at(-1), 'rain:end')
})

test('a new battle starts with clear weather and no Mega used', async () => {
  const { last } = await runBattle(
    [{ slug: 'pikachu', moves: ['tackle'] }],
    [{ slug: 'charmander', moves: ['tackle'] }],
  )
  assert.equal(last.weather, null)
  assert.equal(last.weatherBurstId, 0)
  assert.equal(last.p1UsedMega, false)
})

test('Mega Evolution is tracked for P1 and the used reminder only fits eligible Pokemon', async () => {
  const { last } = await runBattle(
    [
      { slug: 'mewtwo', item: 'Mewtwonite X', moves: ['psychic'] },
      { slug: 'greninja', item: 'Greninjite', moves: ['surf'] },
    ],
    [{ slug: 'blissey', moves: ['protect'], level: 100 }],
    ['move 1 mega', 'move 1'],
  )
  assert.equal(last.p1UsedMega, true)

  const greninja = {
    slug: 'greninja',
    speciesName: 'Greninja',
    item: { name: 'Greninjite' },
  }
  assert.equal(
    getMegaButtonState({ canMegaEvo: true, p1UsedMega: false, mon: greninja }),
    'ready',
  )
  assert.equal(
    getMegaButtonState({ canMegaEvo: false, p1UsedMega: true, mon: greninja }),
    'used',
  )
  assert.equal(
    getMegaButtonState({ canMegaEvo: false, p1UsedMega: false, mon: greninja }),
    'hidden',
  )
  // Wrong stone, no stone, already Mega Evolved, fainted: no button
  assert.equal(
    getMegaButtonState({
      p1UsedMega: true,
      mon: { ...greninja, item: { name: 'Leftovers' } },
    }),
    'hidden',
  )
  assert.equal(
    getMegaButtonState({ p1UsedMega: true, mon: { ...greninja, item: null } }),
    'hidden',
  )
  assert.equal(
    getMegaButtonState({
      p1UsedMega: true,
      mon: { ...greninja, speciesName: 'Greninja-Mega' },
    }),
    'hidden',
  )
  assert.equal(
    getMegaButtonState({
      p1UsedMega: true,
      mon: { ...greninja, fainted: true },
    }),
    'hidden',
  )
  // Mega Rayquaza needs Dragon Ascent
  const ray = { slug: 'rayquaza', speciesName: 'Rayquaza', item: null }
  assert.equal(
    getMegaButtonState({
      p1UsedMega: true,
      mon: ray,
      moves: [{ id: 'dragonascent' }],
    }),
    'used',
  )
  assert.equal(
    getMegaButtonState({
      p1UsedMega: true,
      mon: ray,
      moves: [{ id: 'outrage' }],
    }),
    'hidden',
  )
})

test('weather moves and weather rocks are in the localized data', () => {
  for (const slug of [
    'rain-dance',
    'sunny-day',
    'sandstorm',
    'snowscape',
    'hail',
    'chilly-reception',
  ]) {
    assert.equal(moveNames[slug]?.length, 3, slug)
  }
  for (const name of [
    'Damp Rock',
    'Heat Rock',
    'Smooth Rock',
    'Icy Rock',
    'Utility Umbrella',
  ]) {
    const item = heldItems[name]
    assert.ok(item, name)
    for (const lang of ['en', 'de', 'ja']) {
      assert.ok(item.names[lang] && item.desc[lang], name + ' ' + lang)
    }
  }
})
