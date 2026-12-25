import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const {
  BACKUP_FORMAT,
  decodeTeamParam,
  encodeTeamParam,
  exportAllTeamsBackup,
  exportAllTeamsToShowdown,
  exportTeamToShowdown,
  parseShowdownMultiTeam,
  parseShowdownTeam,
  parseTeamsBackupJson,
  teamsMatch,
} = await import('../src/services/teamShare.js')
const { createMember } = await import('../src/services/teams.js')

const team = {
  id: 'team-1',
  name: 'Test Team',
  edition: 'national',
  members: [
    createMember('pikachu', {
      nickname: 'Sparky',
      item: 'Light Ball',
      abilitySlug: 'static',
      level: 50,
      shiny: true,
      nature: 'Jolly',
      evs: { hp: 4, atk: 252, def: 0, spa: 0, spd: 0, spe: 252 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 0, spd: 31, spe: 31 },
      moves: ['volt-tackle', 'thunderbolt', 'surf', 'quick-attack'],
    }),
    createMember('rotom-wash', {
      item: 'Leftovers',
      abilitySlug: 'levitate',
      nature: 'Bold',
      teraType: 'water',
      evs: { hp: 252, atk: 0, def: 252, spa: 0, spd: 4, spe: 0 },
      moves: ['hydro-pump', 'volt-switch'],
    }),
    createMember('ninetales-alola', {
      gender: 'F',
      moves: ['moonblast'],
    }),
  ],
}

test('Showdown export/import round-trip keeps set details', () => {
  const text = exportTeamToShowdown(team)
  assert.match(text, /Sparky \(Pikachu\) @ Light Ball/)
  assert.match(text, /Shiny: Yes/)
  const { members, skipped } = parseShowdownTeam(text)
  assert.equal(skipped, 0)
  assert.equal(members.length, 3)
  assert.ok(teamsMatch(team, { ...team, members }))

  const [pikachu, rotom] = members
  assert.equal(pikachu.shiny, true)
  assert.equal(pikachu.nickname, 'Sparky')
  assert.equal(pikachu.item, 'Light Ball')
  assert.equal(pikachu.nature, 'Jolly')
  assert.deepEqual(pikachu.evs, team.members[0].evs)
  assert.deepEqual(pikachu.ivs, team.members[0].ivs)
  assert.deepEqual(pikachu.moves, team.members[0].moves)
  assert.equal(rotom.formSlug, 'rotom-wash')
  assert.equal(rotom.teraType, 'water')
  assert.equal(members[2].formSlug, 'ninetales-alola')
  assert.equal(members[2].gender, 'F')
})

test('multi-team Showdown backup keeps team names', () => {
  const other = { ...team, name: 'Second' }
  const text = exportAllTeamsToShowdown([team, other])
  const result = parseShowdownMultiTeam(text)
  assert.equal(result.isMulti, true)
  assert.deepEqual(
    result.teams.map((t) => t.name),
    ['Test Team', 'Second'],
  )
  assert.ok(teamsMatch(team, { ...team, members: result.teams[1].members }))
})

test('empty or invalid Showdown input is handled safely', () => {
  assert.deepEqual(parseShowdownTeam(''), { members: [], skipped: 0 })
  assert.deepEqual(parseShowdownTeam(null), { members: [], skipped: 0 })
  assert.deepEqual(parseShowdownTeam('Not A Pokemon\n- Tackle'), {
    members: [],
    skipped: 1,
  })
  assert.equal(exportTeamToShowdown(null), '')
  assert.equal(exportTeamToShowdown({ members: [] }), '')
})

test('JSON backup round-trip restores teams and the active team', () => {
  const second = { ...team, id: 'team-2', name: 'Second' }
  const json = exportAllTeamsBackup({
    activeId: 'team-2',
    teams: [team, second],
  })
  assert.equal(JSON.parse(json).format, BACKUP_FORMAT)
  const result = parseTeamsBackupJson(json)
  assert.equal(result.teams.length, 2)
  assert.equal(result.skipped, 0)
  assert.equal(result.activeIndex, 1)
  assert.ok(teamsMatch(team, result.teams[0]))
  assert.notEqual(result.teams[0].id, team.id)
})

test('invalid JSON backups report an error instead of throwing', () => {
  assert.deepEqual(parseTeamsBackupJson('not json'), { error: 'invalid' })
  assert.deepEqual(parseTeamsBackupJson('{"teams":[]}'), { error: 'format' })
  assert.deepEqual(
    parseTeamsBackupJson(JSON.stringify({ format: BACKUP_FORMAT, teams: [] })),
    { error: 'empty' },
  )
})

test('share link parameter round-trip and invalid input', () => {
  const decoded = decodeTeamParam(encodeTeamParam(team))
  assert.ok(teamsMatch(team, decoded))
  assert.equal(decodeTeamParam('!!!not-base64'), null)
  assert.equal(decodeTeamParam(''), null)
})
