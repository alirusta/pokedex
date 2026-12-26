import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { clampQuantity, expectedKnownMoves, stepLearnedMove } =
  await import('../src/services/trainingPlan.js')
const { normalizeTrainingPlan } = await import('../src/services/teams.js')

const start = ['tackle', 'growl', 'quick-attack', 'thunder-shock']

test('known moves follow earlier level-up learn and forget steps', () => {
  const steps = [
    // Learns discharge and forgets quick-attack
    {
      id: '1',
      kind: 'levelMove',
      label: 'Learn Discharge',
      move: 'discharge',
      forgetMove: 'quick-attack',
    },
    { id: '2', kind: 'item', label: 'Protein', quantity: 26 },
    // TM teaches thunderbolt into the freed... set is full again, no forget: stays out
    {
      id: '3',
      kind: 'tm',
      label: 'Teach Thunderbolt (TM/HM)',
      move: 'thunderbolt',
    },
    { id: '4', kind: 'levelMove', label: 'Learn Thunder', move: 'thunder' },
  ]
  assert.deepEqual(expectedKnownMoves(start, steps, 0), start)
  assert.deepEqual(expectedKnownMoves(start, steps, 1), [
    'tackle',
    'growl',
    'thunder-shock',
    'discharge',
  ])
  // Full set without a forgotten move does not learn the TM
  assert.deepEqual(expectedKnownMoves(start, steps), [
    'tackle',
    'growl',
    'thunder-shock',
    'discharge',
  ])
  assert.ok(!expectedKnownMoves(start, steps).includes('quick-attack'))
})

test('a free slot learns the new move, and duplicates are ignored', () => {
  const steps = [
    {
      id: '1',
      kind: 'tm',
      label: 'Teach Thunderbolt (TM/HM)',
      move: 'thunderbolt',
    },
    {
      id: '2',
      kind: 'levelMove',
      label: 'Learn Thunderbolt',
      move: 'thunderbolt',
    },
    {
      id: '3',
      kind: 'levelMove',
      label: 'Learn Thunder',
      move: 'thunder',
      forgetMove: 'growl',
    },
  ]
  assert.deepEqual(expectedKnownMoves(['tackle', 'growl'], steps, 1), [
    'tackle',
    'growl',
    'thunderbolt',
  ])
  assert.deepEqual(expectedKnownMoves(['tackle', 'growl'], steps), [
    'tackle',
    'thunderbolt',
    'thunder',
  ])
})

test('older steps without move slugs are recovered from EN / DE / JA labels', () => {
  assert.equal(
    stepLearnedMove({
      kind: 'levelMove',
      label: 'Learn Discharge (forget Quick Attack)',
    }),
    'discharge',
  )
  assert.equal(
    stepLearnedMove({ kind: 'levelMove', label: 'Spukball lernen' }),
    'shadow-ball',
  )
  assert.equal(
    stepLearnedMove({
      kind: 'tm',
      label: 'シャドーボールを覚えさせる（わざマシン）',
    }),
    'shadow-ball',
  )
  const steps = [
    {
      id: '1',
      kind: 'levelMove',
      label: 'Learn Discharge (forget Quick Attack)',
    },
  ]
  assert.deepEqual(expectedKnownMoves(start, steps), [
    'tackle',
    'growl',
    'thunder-shock',
    'discharge',
  ])
})

test('quantity clamps to 1–99 and defaults to 1', () => {
  assert.equal(clampQuantity(undefined), 1)
  assert.equal(clampQuantity(''), 1)
  assert.equal(clampQuantity('abc'), 1)
  assert.equal(clampQuantity(12), 12)
  assert.equal(clampQuantity('26'), 26)
  assert.equal(clampQuantity(0), 1)
  assert.equal(clampQuantity(-4), 1)
  assert.equal(clampQuantity(150), 99)
  assert.equal(clampQuantity(2.6), 3)
})

test('training plan normalization keeps new fields and accepts old steps', () => {
  const plan = normalizeTrainingPlan([
    { id: 'a', kind: 'item', label: 'Exp. Candy XL', quantity: 12 },
    { id: 'b', kind: 'item', label: 'Protein', quantity: 500 },
    { id: 'c', kind: 'item', label: 'Rare Candy' },
    { id: 'd', kind: 'item', label: 'Iron', quantity: 1 },
    {
      id: 'e',
      kind: 'levelMove',
      label: 'Learn Discharge',
      level: 30,
      move: 'discharge',
      forgetMove: 'quick-attack',
    },
    { id: 'f', kind: 'levelMove', label: 'Learn Thunder', level: 40 },
    {
      id: 'g',
      kind: 'custom',
      label: 'EV train',
      quantity: 5,
      forgetMove: 'tackle',
    },
  ])
  assert.equal(plan[0].quantity, 12)
  assert.equal(plan[1].quantity, 99)
  assert.equal('quantity' in plan[2], false)
  assert.equal('quantity' in plan[3], false)
  assert.equal(plan[4].move, 'discharge')
  assert.equal(plan[4].forgetMove, 'quick-attack')
  assert.deepEqual(plan[5], {
    id: 'f',
    kind: 'levelMove',
    label: 'Learn Thunder',
    level: 40,
    done: false,
  })
  assert.equal('quantity' in plan[6], false)
  assert.equal('forgetMove' in plan[6], false)
})
