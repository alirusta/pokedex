import { test } from 'node:test'
import assert from 'node:assert/strict'
const { getPokemonMatchups, getTeamStabCoverage } =
  await import('../src/utils/typeChart.js')

test('Charizard (Fire/Flying) matchups list weaknesses, immunities and STAB targets', () => {
  const m = getPokemonMatchups(['fire', 'flying'])
  assert.deepEqual(m.weak4, ['rock'])
  assert.deepEqual(m.weak2, ['water', 'electric'])
  assert.deepEqual(m.immune, ['ground'])
  assert.deepEqual(m.resistQuarter, ['grass', 'bug'])
  for (const type of ['grass', 'bug', 'ice', 'steel', 'fighting']) {
    assert.ok(m.stab.includes(type), type)
  }
})

test('ability immunities count as 0x and team STAB coverage counts members', () => {
  assert.ok(
    getPokemonMatchups(['electric'], 'levitate').immune.includes('ground'),
  )
  const coverage = getTeamStabCoverage([['fire', 'flying'], ['water']])
  const byType = Object.fromEntries(coverage.map((r) => [r.type, r.count]))
  assert.equal(byType.grass, 1)
  assert.equal(byType.fire, 1)
  assert.equal(byType.rock, 1)
  assert.equal(coverage.length, 18)
})
