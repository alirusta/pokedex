import './vite-compat.mjs'
import { beforeEach, describe, test } from 'node:test'
import assert from 'node:assert/strict'
const {
  BADGE_GROUP_ORDER,
  BADGE_META,
  countBadges,
  getRankKey,
  loadTrainerCard,
  recordBattleResult,
  resetTrainerCard,
  saveTrainerName,
} = await import('../src/services/trainerCard.js')
const { ICONIC_TRAINERS, TRAINER_GROUPS } =
  await import('../src/services/battleTrainers.js')

const { STORAGE_KEYS } = await import('../src/services/storageKeys.js')

const store = new Map()
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}

const EMPTY = {
  trainerName: '',
  wins: 0,
  losses: 0,
  draws: 0,
  currentStreak: 0,
  bestStreak: 0,
  defeated: {},
}

function saveRaw(value) {
  store.set(
    STORAGE_KEYS.trainerCard,
    typeof value === 'string' ? value : JSON.stringify(value),
  )
}

beforeEach(() => store.clear())

describe('trainerCard loading', () => {
  test('starts with an empty card', () => {
    assert.deepEqual(loadTrainerCard(), EMPTY)
  })

  test('falls back to defaults for corrupt JSON', () => {
    saveRaw('{not json')
    assert.deepEqual(loadTrainerCard(), EMPTY)
    saveRaw([1, 2])
    assert.deepEqual(loadTrainerCard(), EMPTY)
  })

  test('drops invalid fields but keeps valid ones', () => {
    saveRaw({
      trainerName: 'Ash',
      wins: -3,
      losses: 2.5,
      draws: '4',
      currentStreak: 2,
      bestStreak: 1,
    })
    assert.deepEqual(loadTrainerCard(), {
      ...EMPTY,
      trainerName: 'Ash',
      currentStreak: 2,
      bestStreak: 2,
    })
  })

  test('rejects defeated entries with wins: 0, unknown ids, or bad shapes', () => {
    saveRaw({
      defeated: {
        brock: { wins: 0, firstBeatAt: '2026-01-01T00:00:00.000Z' },
        nobody: { wins: 3 },
        misty: null,
        erika: { wins: 2, firstBeatAt: 'not a date', formats: { '6v6': 2 } },
      },
    })
    const card = loadTrainerCard()
    assert.deepEqual(Object.keys(card.defeated), ['erika'])
    assert.equal(card.defeated.erika.firstBeatAt, new Date(0).toISOString())
    assert.equal(countBadges(card), 1)
  })
})

describe('trainer name', () => {
  test('trims and caps the name at 20 characters', () => {
    const card = saveTrainerName(loadTrainerCard(), '   Misty Fan   ')
    assert.equal(card.trainerName, 'Misty Fan')
    const long = saveTrainerName(card, 'x'.repeat(30))
    assert.equal(long.trainerName.length, 20)
    saveRaw({ trainerName: '  ' + 'y'.repeat(25) })
    assert.equal(loadTrainerCard().trainerName, 'y'.repeat(20))
  })

  test('persists the name', () => {
    saveTrainerName(loadTrainerCard(), 'Red')
    assert.equal(loadTrainerCard().trainerName, 'Red')
  })
})

describe('battle record', () => {
  test('tracks wins, losses, draws, streaks and best streak', () => {
    let card = loadTrainerCard()
    const play = (winner, opponentTrainerId = null, format = '6v6') => {
      card = recordBattleResult(card, {
        winner,
        opponentTrainerId,
        format,
      }).card
    }
    play('p1')
    play('p1')
    play('p1')
    play('p2')
    play('p1')
    play('draw')
    assert.equal(card.wins, 4)
    assert.equal(card.losses, 1)
    assert.equal(card.draws, 1)
    assert.equal(card.currentStreak, 0)
    assert.equal(card.bestStreak, 3)
    assert.deepEqual(loadTrainerCard(), card)
  })

  test('awards a badge on a trainer win and counts rematches per format', () => {
    let card = loadTrainerCard()
    let res = recordBattleResult(card, {
      winner: 'p1',
      opponentTrainerId: 'brock',
      format: '1v1',
    })
    assert.deepEqual(res.event, { trainerId: 'brock', isNew: true, wins: 1 })
    res = recordBattleResult(res.card, {
      winner: 'p1',
      opponentTrainerId: 'brock',
      format: '6v6',
    })
    assert.deepEqual(res.event, { trainerId: 'brock', isNew: false, wins: 2 })
    card = res.card
    assert.equal(card.defeated.brock.wins, 2)
    assert.deepEqual(card.defeated.brock.formats, { '1v1': 1, '6v6': 1 })
    assert.ok(!Number.isNaN(Date.parse(card.defeated.brock.firstBeatAt)))
    assert.equal(countBadges(card), 1)
  })

  test('a loss to a trainer does not award a badge', () => {
    const { card, event } = recordBattleResult(loadTrainerCard(), {
      winner: 'p2',
      opponentTrainerId: 'brock',
      format: '6v6',
    })
    assert.equal(event, null)
    assert.deepEqual(card.defeated, {})
  })

  test('wins against non-trainer opponents count but earn no badge', () => {
    for (const opponentTrainerId of [null, 'random-team', 'trainer:brock']) {
      const { card, event } = recordBattleResult(EMPTY, {
        winner: 'p1',
        opponentTrainerId,
        format: '6v6',
      })
      assert.equal(card.wins, 1)
      assert.equal(event, null)
      assert.deepEqual(card.defeated, {})
    }
  })

  test('reset clears stats and badges but keeps the name', () => {
    saveTrainerName(EMPTY, 'Cynthia')
    const { card } = recordBattleResult(loadTrainerCard(), {
      winner: 'p1',
      opponentTrainerId: 'red',
      format: '6v6',
    })
    const reset = resetTrainerCard(card)
    assert.deepEqual(reset, { ...EMPTY, trainerName: 'Cynthia' })
    assert.deepEqual(loadTrainerCard(), reset)
  })
})

describe('ranks and badges', () => {
  test('rank boundaries', () => {
    const expected = {
      0: 'rookie',
      1: 'challenger',
      7: 'challenger',
      8: 'ace',
      15: 'ace',
      16: 'veteran',
      23: 'veteran',
      24: 'master',
      29: 'master',
      30: 'grandChampion',
    }
    for (const [count, rank] of Object.entries(expected)) {
      assert.equal(getRankKey(Number(count)), rank, `${count} badges`)
    }
  })

  test('BADGE_META matches all 30 trainers and their groups', () => {
    const trainerIds = ICONIC_TRAINERS.map((t) => t.id.replace('trainer:', ''))
    assert.equal(trainerIds.length, 30)
    assert.deepEqual(Object.keys(BADGE_META).sort(), [...trainerIds].sort())

    const groupOf = {}
    for (const group of TRAINER_GROUPS) {
      for (const t of group.trainers) {
        groupOf[t.id.replace('trainer:', '')] = group.id
      }
    }
    for (const [id, meta] of Object.entries(BADGE_META)) {
      assert.equal(meta.group, groupOf[id], id)
      assert.ok(BADGE_GROUP_ORDER.includes(meta.group), id)
    }
    assert.equal(
      Object.values(BADGE_META).filter((m) => m.kind === 'official').length,
      9,
    )
  })
})
