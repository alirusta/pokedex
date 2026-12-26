import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const {
  findHeldItem,
  getHeldItemDesc,
  getHeldItemName,
  getMoveNames,
  heldItemMatchesQuery,
  moveMatchesQuery,
} = await import('../src/services/nameSearch.js')
const { getItemSuggestions } = await import('../src/services/battleForms.js')
const { default: heldItems } = await import('../src/data/heldItems.json')
const { default: moveNames } = await import('../src/data/moveNames.json')
const { default: pokemonIndex } = await import('../src/data/pokemonIndex.json')

const shadowBall = { slug: 'shadow-ball', label: 'Shadow Ball' }

test('Spukball finds Shadow Ball regardless of UI language', () => {
  assert.deepEqual(getMoveNames('shadow-ball'), {
    en: 'Shadow Ball',
    de: 'Spukball',
    ja: 'シャドーボール',
  })
  for (const q of [
    'Spukball',
    'spukball',
    'Shadow Ball',
    'shadow-ball',
    'シャドーボール',
    'shadowball',
  ]) {
    assert.equal(moveMatchesQuery(shadowBall, q), true, q)
  }
  assert.equal(moveMatchesQuery(shadowBall, 'Donnerblitz'), false)
  assert.equal(
    moveMatchesQuery(
      { slug: 'thunderbolt', label: 'Thunderbolt' },
      'Donnerblitz',
    ),
    true,
  )
})

test('every move has EN, DE and JA names', () => {
  const entries = Object.entries(moveNames)
  assert.ok(entries.length > 900)
  for (const [slug, names] of entries) {
    assert.equal(names.length, 3, slug)
    for (const n of names) assert.ok(n && n.trim(), slug)
  }
})

test('held item search matches EN, DE and JA names', () => {
  for (const q of [
    'Leftovers',
    'Überreste',
    'uberreste',
    'たべのこし',
    'leftover',
  ]) {
    assert.equal(heldItemMatchesQuery('Leftovers', q), true, q)
  }
  assert.equal(heldItemMatchesQuery('Leftovers', 'Wahlschal'), false)
  assert.equal(heldItemMatchesQuery('Heavy-Duty Boots', 'heavy duty'), true)
  assert.equal(heldItemMatchesQuery("King's Rock", 'kings rock'), true)
  assert.equal(getHeldItemName('Leftovers', 'de'), 'Überreste')
  assert.equal(getHeldItemName('Überreste', 'ja'), 'たべのこし')
  assert.equal(getHeldItemName('My custom item', 'de'), 'My custom item')
})

test('every held item offered in Team Lab has EN/DE/JA name and description', () => {
  const slugs = pokemonIndex.flatMap((s) => [
    s.slug,
    ...(s.forms ?? []).map((f) => f.slug),
  ])
  const offered = new Set(slugs.flatMap((slug) => getItemSuggestions(slug)))
  assert.ok(offered.size > 100)
  for (const name of offered) {
    const item = heldItems[name]
    assert.ok(item, `missing ${name}`)
    for (const lang of ['en', 'de', 'ja']) {
      assert.ok(item.names[lang]?.trim(), `${name} name ${lang}`)
      assert.ok(item.desc[lang]?.trim(), `${name} desc ${lang}`)
    }
    assert.ok(findHeldItem(name))
    assert.ok(getHeldItemDesc(name, 'ja'))
  }
})
