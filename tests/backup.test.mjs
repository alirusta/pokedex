import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const {
  BACKUP_FORMAT,
  MAX_BACKUP_BYTES,
  exportAllTeamsBackup,
  parseTeamsBackupJson,
} = await import('../src/services/teamShare.js')
const { createMember, createTeam } = await import('../src/services/teams.js')

const teams = [
  createTeam('One', [createMember('pikachu', { notes: 'keep me' })]),
  createTeam('Two', [createMember('snorlax')]),
]
const extras = {
  favorites: [{ slug: 'rotom-wash', id: 479, spriteId: 10009 }],
  trainerCard: {
    trainerName: 'Ash',
    wins: 3,
    losses: 1,
    draws: 0,
    currentStreak: 2,
    bestStreak: 2,
    defeated: {
      brock: {
        wins: 1,
        firstBeatAt: '2026-01-01T00:00:00.000Z',
        formats: { '6v6': 1 },
      },
    },
  },
  avatars: { p1: 'female', p2: 'male' },
}

const backup = (fields) =>
  JSON.stringify({ format: BACKUP_FORMAT, teams, ...fields })

test('a full backup round-trips every section', () => {
  const json = exportAllTeamsBackup({ teams, activeId: teams[1].id }, extras)
  const raw = JSON.parse(json)
  assert.equal(raw.version, 2)
  assert.equal(raw.activeIndex, 1)

  const result = parseTeamsBackupJson(json)
  assert.equal(result.activeIndex, 1)
  assert.equal(result.teams[0].members[0].notes, 'keep me')
  assert.deepEqual(result.favorites, extras.favorites)
  assert.deepEqual(result.trainerCard, extras.trainerCard)
  assert.deepEqual(result.avatars, extras.avatars)
  assert.deepEqual(result.damaged, [])
})

test('a v1 teams-only backup reports no other sections', () => {
  const result = parseTeamsBackupJson(backup({ version: 1 }))
  assert.equal(result.teams.length, 2)
  for (const key of ['favorites', 'trainerCard', 'avatars']) {
    assert.equal(Object.hasOwn(result, key), false, key)
  }
})

test('unusable sections are left out instead of wiping local data', () => {
  const result = parseTeamsBackupJson(
    backup({
      favorites: [null, { slug: 'missingno' }],
      trainerCard: { wins: -1, losses: 0, draws: 0 },
      avatars: { p1: 'toString', p2: 7 },
    }),
  )
  assert.deepEqual(result.damaged, ['favorites', 'trainerCard', 'avatars'])
  assert.equal(result.favorites, undefined)
  assert.equal(result.trainerCard, undefined)
  assert.equal(result.avatars, undefined)
})

test('invalid entries and unknown fields are stripped', () => {
  const result = parseTeamsBackupJson(
    backup({
      favorites: [{ slug: 'pikachu', extra: 1 }, { slug: 'nope' }],
      trainerCard: {
        wins: 1,
        losses: 0,
        draws: 0,
        currentStreak: -4,
        admin: true,
        defeated: { bogus: { wins: 9 }, brock: { wins: -1 } },
      },
      avatars: { p1: 'male', p2: 'nobody', p3: 'female' },
    }),
  )
  assert.deepEqual(result.favorites, [
    { slug: 'pikachu', id: 25, spriteId: 25 },
  ])
  assert.equal(result.trainerCard.currentStreak, 0)
  assert.equal(result.trainerCard.admin, undefined)
  assert.deepEqual(result.trainerCard.defeated, {})
  assert.deepEqual(result.avatars, { p1: 'male' })
})

test('malformed and oversized payloads are rejected without throwing', () => {
  const error = (text) => parseTeamsBackupJson(text).error
  assert.equal(error(backup().slice(0, 40)), 'invalid')
  assert.equal(error('[]'), 'format')
  assert.equal(error('null'), 'format')
  assert.equal(error(backup({ teams: 'x' })), 'empty')
  assert.equal(error(backup({ teams: [1, null] })), 'empty')
  assert.equal(error(' '.repeat(MAX_BACKUP_BYTES + 1)), 'tooLarge')
  assert.equal(error(backup({ teams: Array(501).fill({}) })), 'tooLarge')
  // Values whose string/number coercion throws
  const hostile = { toString: 1, valueOf: 1 }
  assert.equal(
    error(backup({ teams: [{ name: hostile, members: [] }] })),
    'empty',
  )
  const result = parseTeamsBackupJson(
    backup({ favorites: [{ slug: 'pikachu', spriteId: hostile }] }),
  )
  assert.deepEqual(result.damaged, ['favorites'])
})
