import './vite-compat.mjs'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'

const { canHoldItem, getItemSuggestions } =
  await import('../src/services/battleForms.js')
const { createMember } = await import('../src/services/teams.js')
const { loadSim, BattleSession } =
  await import('../src/services/battleEngine.js')
const { recordBattleResult } = await import('../src/services/trainerCard.js')

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}

describe('species-locked held items', () => {
  test('locked items are only allowed on the Pokémon that can use them', () => {
    assert.equal(canHoldItem('arceus', 'Ultranecrozium Z'), false)
    assert.equal(canHoldItem('necrozma', 'Ultranecrozium Z'), false)
    assert.equal(canHoldItem('necrozma-dusk', 'Ultranecrozium Z'), true)
    assert.equal(canHoldItem('necrozma-dawn', 'Ultranecrozium Z'), true)
    assert.equal(canHoldItem('charizard', 'Charizardite X'), true)
    assert.equal(canHoldItem('pikachu', 'Charizardite X'), false)
    assert.equal(canHoldItem('groudon', 'Red Orb'), true)
    assert.equal(canHoldItem('groudon', 'Blue Orb'), false)
    assert.equal(canHoldItem('kyogre', 'Blue Orb'), true)
    // Generic items, including Light Ball, can be held by anyone
    assert.equal(canHoldItem('arceus', 'Leftovers'), true)
    assert.equal(canHoldItem('arceus', 'Light Ball'), true)
  })

  test('item picker hides locked items the Pokémon cannot use', () => {
    const arceus = getItemSuggestions('arceus')
    assert.ok(!arceus.includes('Ultranecrozium Z'))
    assert.ok(!arceus.includes('Red Orb'))
    assert.ok(!arceus.includes('Blue Orb'))
    assert.ok(arceus.includes('Leftovers'))
    assert.ok(getItemSuggestions('necrozma-dusk').includes('Ultranecrozium Z'))
    assert.ok(getItemSuggestions('charizard').includes('Charizardite X'))
  })

  test('saved or imported members drop locked items they cannot use', () => {
    assert.equal(createMember('arceus', { item: 'Ultranecrozium Z' }).item, '')
    assert.equal(
      createMember('necrozma-dusk', { item: 'Ultranecrozium Z' }).item,
      'Ultranecrozium Z',
    )
    // Picking a Mega form still equips its own stone
    assert.equal(createMember('charizard-mega-x').item, 'Charizardite X')
  })
})

describe('Ultra Necrozma in battle', () => {
  async function burst(formSlug) {
    const sim = await loadSim()
    const member = createMember(formSlug, {
      item: 'Ultranecrozium Z',
      moves: ['photon-geyser'],
    })
    const foe = createMember('magikarp', { moves: ['splash'], level: 5 })
    let last = null
    const session = new BattleSession({
      sim,
      p1Team: { name: 'a', members: [member] },
      p2Team: { name: 'b', members: [foe] },
      format: '1v1',
      speed: 'instant',
      onStateChange: (st) => {
        last = st
      },
    })
    session.setSpeed('instant')
    session.start()
    const wait = async (pred) => {
      for (let i = 0; i < 200; i++) {
        if (last && pred(last)) return
        await new Promise((r) => setTimeout(r, 25))
      }
    }
    await wait((st) => st.waitingForPlayer && st.request?.active)
    const can = Boolean(last?.request?.active?.[0]?.canUltraBurst)
    session.chooseP1('move 1 ultra')
    await wait((st) => st.waitingForPlayer || st.status === 'ended')
    await new Promise((r) => setTimeout(r, 200))
    const species = last.sides.p1.pokemon[0].speciesName
    session.destroy()
    return { can, species }
  }

  test('Dusk Mane and Dawn Wings Necrozma burst into Ultra Necrozma', async () => {
    assert.deepEqual(await burst('necrozma-dusk'), {
      can: true,
      species: 'Necrozma-Ultra',
    })
    assert.deepEqual(await burst('necrozma-dawn'), {
      can: true,
      species: 'Necrozma-Ultra',
    })
  })
})

describe('preset teams and badges', () => {
  const empty = {
    trainerName: '',
    wins: 0,
    losses: 0,
    draws: 0,
    currentStreak: 0,
    bestStreak: 0,
    defeated: {},
  }

  test('a win without badge rights counts the win but awards no badge', () => {
    const { card, event } = recordBattleResult(empty, {
      winner: 'p1',
      opponentTrainerId: 'brock',
      format: '6v6',
      awardBadge: false,
    })
    assert.equal(card.wins, 1)
    assert.equal(card.currentStreak, 1)
    assert.deepEqual(card.defeated, {})
    assert.equal(event, null)
  })

  test('a win with an own Team Lab team awards the badge', () => {
    const { card, event } = recordBattleResult(empty, {
      winner: 'p1',
      opponentTrainerId: 'brock',
      format: '6v6',
    })
    assert.equal(card.wins, 1)
    assert.equal(card.defeated.brock.wins, 1)
    assert.equal(event.isNew, true)
  })
})
