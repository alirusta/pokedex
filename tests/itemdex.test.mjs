import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const {
  LOCAL_ITEM_CATALOG,
  buildItemCatalog,
  searchItems,
  resolveItemSlug,
  normalizeItemData,
  getItemName,
} = await import('../src/services/itemdex.js')
const { buildDocumentTitle } = await import('../src/utils/documentTitle.js')
const { TRANSLATIONS } = await import('../src/i18n/translations.js')

const slugs = (list) => list.map((i) => i.slug)

test('local catalog covers held items and curated items without duplicates', () => {
  const all = slugs(LOCAL_ITEM_CATALOG)
  assert.equal(new Set(all).size, all.length)
  assert.ok(all.length >= 125 + 28)
  for (const slug of [
    'leftovers',
    'master-ball',
    'oran-berry',
    'sitrus-berry',
  ]) {
    assert.ok(all.includes(slug), slug)
  }
})

test('item search matches EN, DE and JA names, case-insensitive', () => {
  assert.equal(searchItems('Leftovers', 'en')[0].slug, 'leftovers')
  assert.equal(searchItems('LEFTO', 'en')[0].slug, 'leftovers')
  assert.equal(searchItems('überreste', 'de')[0].slug, 'leftovers')
  assert.equal(searchItems('Über', 'de')[0].slug, 'leftovers')
  assert.equal(searchItems('たべのこ', 'ja')[0].slug, 'leftovers')
  // Curated non-held item, also from another UI language
  assert.equal(searchItems('meisterball', 'en')[0].slug, 'master-ball')
  assert.equal(searchItems('マスターボール', 'ja')[0].slug, 'master-ball')
  // Spaces are ignored
  assert.equal(searchItems('masterball', 'en')[0].slug, 'master-ball')
})

test('exact and prefix matches rank before substring matches', () => {
  const balls = searchItems('ball', 'en', { limit: 20 })
  const prefixCount = balls.filter((i) => /^ball/i.test(i.names.en)).length
  const firstSubstring = balls.findIndex(
    (i) => !/^ball/i.test(i.names.en) && !/^ball/.test(i.slug),
  )
  if (prefixCount && firstSubstring !== -1) {
    assert.ok(prefixCount <= firstSubstring)
  }
  const exact = searchItems('poke ball', 'en')
  assert.equal(exact[0].slug, 'poke-ball')
  assert.deepEqual(searchItems('   ', 'en'), [])
  assert.deepEqual(searchItems('qqqqzz', 'en'), [])
})

test('lazy PokéAPI list merges by slug and adds remote-only items', () => {
  const catalog = buildItemCatalog([
    'leftovers',
    'master-ball',
    'nugget',
    'nugget',
    null,
  ])
  assert.equal(catalog.length, LOCAL_ITEM_CATALOG.length + 1)
  const nugget = searchItems('nugget', 'de', { catalog })
  assert.deepEqual(slugs(nugget), ['nugget'])
  assert.equal(nugget[0].names.en, 'Nugget')
  // Without the remote list, nugget is unknown
  assert.deepEqual(searchItems('nugget', 'en'), [])
})

test('resolveItemSlug maps localized names and falls back to a slug', () => {
  assert.equal(resolveItemSlug('Überreste'), 'leftovers')
  assert.equal(resolveItemSlug('マスターボール'), 'master-ball')
  assert.equal(resolveItemSlug('Big Nugget'), 'big-nugget')
  assert.equal(resolveItemSlug('  '), null)
})

const leftoversPayload = {
  name: 'leftovers',
  fling_power: 10,
  category: { name: 'held-items' },
  attributes: [{ name: 'holdable' }, { name: 'holdable-active' }],
  sprites: { default: 'https://example.test/leftovers.png' },
  names: [
    { name: 'Leftovers', language: { name: 'en' } },
    { name: 'Überreste', language: { name: 'de' } },
    { name: 'たべのこし', language: { name: 'ja' } },
  ],
  flavor_text_entries: [
    { text: 'Old English text.', language: { name: 'en' } },
    {
      text: 'An item to be held.\nIt restores HP\fslowly.',
      language: { name: 'en' },
    },
    { text: 'Ein Item zum Tragen.', language: { name: 'de' } },
  ],
  effect_entries: [
    { short_effect: 'Held: Restores HP.', language: { name: 'en' } },
  ],
  held_by_pokemon: [
    {
      pokemon: {
        name: 'snorlax',
        url: 'https://pokeapi.co/api/v2/pokemon/143/',
      },
    },
    {
      pokemon: {
        name: 'snorlax',
        url: 'https://pokeapi.co/api/v2/pokemon/143/',
      },
    },
    {
      pokemon: {
        name: 'munchlax',
        url: 'https://pokeapi.co/api/v2/pokemon/446/',
      },
    },
  ],
  prices: [],
}

test('normalizes a held item and prefers localized heldItems.json effect text', () => {
  const item = normalizeItemData(leftoversPayload)
  assert.equal(item.slug, 'leftovers')
  assert.deepEqual(item.names, {
    en: 'Leftovers',
    de: 'Überreste',
    ja: 'たべのこし',
  })
  assert.equal(item.sprite, 'https://example.test/leftovers.png')
  assert.equal(item.category, 'held-items')
  assert.equal(item.cost, null)
  assert.equal(item.flingPower, 10)
  assert.deepEqual(item.attributes, ['holdable', 'holdable-active'])
  // Latest English flavor, line breaks cleaned
  assert.equal(item.flavor.en, 'An item to be held. It restores HP slowly.')
  assert.equal(item.flavor.de, 'Ein Item zum Tragen.')
  // No Japanese flavor: falls back to English
  assert.equal(item.flavor.ja, item.flavor.en)
  // Held item battle text is localized
  assert.match(item.effect.de, /KP/)
  assert.match(item.effect.ja, /HP/)
  assert.notEqual(item.effect.de, item.effect.en)
  // Duplicate holders removed, localized names from the species index
  assert.deepEqual(slugs(item.heldBy), ['snorlax', 'munchlax'])
  assert.equal(item.heldBy[0].names.de, 'Relaxo')
  assert.equal(item.heldBy[0].id, 143)
  assert.equal(item.heldByMore, 0)
})

test('handles missing sprite, cost, flavor text and lists', () => {
  const item = normalizeItemData({ name: 'mystery-item' })
  assert.equal(item.sprite, null)
  assert.equal(item.cost, null)
  assert.equal(item.flingPower, null)
  assert.deepEqual(item.attributes, [])
  assert.deepEqual(item.flavor, { en: '', de: '', ja: '' })
  assert.equal(item.effect.en, '')
  assert.deepEqual(item.heldBy, [])
  assert.equal(item.names.en, 'Mystery Item')
  assert.equal(getItemName(item, 'ja'), 'Mystery Item')

  const free = normalizeItemData({ name: 'x', cost: 0, fling_power: 0 })
  assert.equal(free.cost, null)
  assert.equal(free.flingPower, null)
})

test('reads the buy price from PokéAPI prices and caps wild holders', () => {
  const holders = Array.from({ length: 11 }, (_, i) => ({
    pokemon: {
      name: `mon-${i}`,
      url: `https://pokeapi.co/api/v2/pokemon/${i + 1}/`,
    },
  }))
  const item = normalizeItemData({
    name: 'ultra-ball',
    prices: [
      { purchase_price: 1200 },
      { purchase_price: null },
      { purchase_price: 600 },
    ],
    held_by_pokemon: holders,
    effect_entries: [
      { short_effect: 'Catches Pokémon.', language: { name: 'en' } },
    ],
  })
  assert.equal(item.cost, 600)
  assert.equal(item.heldBy.length, 8)
  assert.equal(item.heldByMore, 3)
  // Curated item without held-item text uses the English PokéAPI effect
  assert.equal(item.effect.de, 'Catches Pokémon.')
  assert.equal(item.names.de, 'Hyperball')
})

test('document title shows the active item in Items mode', () => {
  const item = normalizeItemData(leftoversPayload)
  const base = { mode: 'pokedex', isOpen: false, pokemon: null }
  for (const [lang, name] of [
    ['en', 'Leftovers'],
    ['de', 'Überreste'],
    ['ja', 'たべのこし'],
  ]) {
    assert.equal(
      buildDocumentTitle({
        ...base,
        lang,
        t: TRANSLATIONS[lang],
        dexMode: 'items',
        item,
        isItemOpen: true,
      }),
      `${name} — Grand Pokédex`,
    )
  }
  // Cleared item falls back to the brand
  assert.equal(
    buildDocumentTitle({
      ...base,
      lang: 'en',
      t: TRANSLATIONS.en,
      dexMode: 'items',
      item,
      isItemOpen: false,
    }),
    'Grand Pokédex',
  )
  // Pokémon mode ignores the stored item
  assert.equal(
    buildDocumentTitle({
      mode: 'pokedex',
      isOpen: true,
      pokemon: { id: 25, slug: 'pikachu', names: { en: 'Pikachu' } },
      lang: 'en',
      t: TRANSLATIONS.en,
      dexMode: 'pokemon',
      item,
      isItemOpen: true,
    }),
    'Pikachu (#025) — Grand Pokédex',
  )
})
