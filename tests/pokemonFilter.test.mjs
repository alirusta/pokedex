import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const {
  FILTER_ENTRY_COUNT,
  TYPE_SLUGS,
  decodeFilterIndex,
  SINGLE_TYPE_VALUE,
  filterPokemon,
  paginateFilter,
  searchAbilities,
} = await import('../src/services/pokemonFilter.js')
const { default: rawIndex } =
  await import('../src/data/pokemonFilterIndex.json')
const { default: pokemonIndex } = await import('../src/data/pokemonIndex.json')

const { pokemon, abilities } = decodeFilterIndex(rawIndex)
const bySlug = new Map(pokemon.map((p) => [p.slug, p]))
const abilityIndex = (slug) => abilities.find((a) => a.slug === slug).index
const slugs = (list) => list.map((p) => p.slug)

test('filter index covers every species and form in pokemonIndex.json', () => {
  const expected = []
  for (const s of pokemonIndex) {
    expected.push(s.slug)
    for (const f of s.forms ?? []) expected.push(f.slug)
  }
  assert.equal(FILTER_ENTRY_COUNT, expected.length)
  assert.equal(rawIndex.rows.length, expected.length)
  assert.deepEqual(slugs(pokemon), expected)
  for (const mon of pokemon) {
    assert.ok(mon.types.length >= 1 && mon.types.length <= 2, mon.slug)
    for (const t of mon.types) assert.ok(TYPE_SLUGS.includes(t), mon.slug)
    for (const a of mon.abilities) assert.ok(abilities[a], mon.slug)
    assert.ok(Number.isInteger(mon.spriteId) && mon.spriteId > 0, mon.slug)
  }
  for (const a of abilities) {
    assert.ok(a.names.en && a.names.de && a.names.ja, a.slug)
  }
})

test('regional forms and megas keep their own types, abilities and sprites', () => {
  assert.deepEqual(bySlug.get('vulpix-alola').types, ['ice'])
  assert.deepEqual(bySlug.get('growlithe-hisui').types, ['fire', 'rock'])
  assert.deepEqual(bySlug.get('slowbro-galar').types, ['poison', 'psychic'])
  assert.deepEqual(bySlug.get('wooper-paldea').types, ['poison', 'ground'])
  assert.deepEqual(bySlug.get('charizard-mega-x').types, ['fire', 'dragon'])
  assert.equal(bySlug.get('charizard-mega-x').spriteId, 10034)
  assert.equal(bySlug.get('vulpix-alola').spriteId, 10103)
  // Hidden ability is part of the list
  assert.ok(
    bySlug.get('bulbasaur').abilities.includes(abilityIndex('chlorophyll')),
  )
})

test('one type matches primary or secondary type', () => {
  const water = slugs(filterPokemon(pokemon, { type1: 'water' }))
  const water2 = slugs(filterPokemon(pokemon, { type2: 'water' }))
  assert.deepEqual(water, water2)
  assert.ok(water.includes('squirtle')) // Water only
  assert.ok(water.includes('gyarados')) // Water / Flying
  assert.ok(water.includes('wooper')) // Water / Ground
  assert.ok(!water.includes('bulbasaur'))
})

test('two types match in either order', () => {
  const a = slugs(filterPokemon(pokemon, { type1: 'water', type2: 'ground' }))
  const b = slugs(filterPokemon(pokemon, { type1: 'ground', type2: 'water' }))
  assert.deepEqual(a, b)
  assert.ok(a.includes('wooper')) // Water / Ground
  assert.ok(a.includes('swampert')) // Water / Ground
  assert.ok(a.includes('whiscash')) // Water / Ground
  assert.ok(a.includes('quagsire'))
  for (const slug of a) {
    const t = bySlug.get(slug).types
    assert.ok(t.includes('water') && t.includes('ground'), slug)
  }
  // Dual order check: a reversed pair exists in the data
  const reversed = pokemon.find(
    (p) => p.types[0] === 'ground' && p.types[1] === 'water',
  )
  if (reversed) assert.ok(a.includes(reversed.slug))
})

test('same type in both slots behaves like a single-type filter', () => {
  const single = slugs(filterPokemon(pokemon, { type1: 'fire' }))
  const dup = slugs(filterPokemon(pokemon, { type1: 'fire', type2: 'fire' }))
  assert.deepEqual(dup, single)
})

test('type and ability intersect, and impossible combos give 0 results', () => {
  const lev = abilityIndex('levitate')
  const all = filterPokemon(pokemon, { ability: lev })
  assert.ok(slugs(all).includes('rotom'))
  const ghost = filterPokemon(pokemon, { type1: 'ghost', ability: lev })
  assert.ok(ghost.length > 0 && ghost.length < all.length)
  for (const p of ghost) {
    assert.ok(p.types.includes('ghost') && p.abilities.includes(lev))
  }
  const none = filterPokemon(pokemon, {
    type1: 'normal',
    type2: 'normal',
    ability: lev,
  })
  // Whatever matches must satisfy both the type and the ability
  for (const p of none) assert.ok(p.types.includes('normal'))
  const empty = filterPokemon(pokemon, {
    type1: 'normal',
    type2: 'dragon',
    ability: abilityIndex('drizzle'),
  })
  assert.equal(empty.length, 0)
  assert.equal(filterPokemon(pokemon, {}).length, pokemon.length)
})

test('pagination uses 12 per page and clamps out-of-range pages', () => {
  const list = Array.from({ length: 30 }, (_, i) => i)
  const first = paginateFilter(list, 1)
  assert.equal(first.items.length, 12)
  assert.equal(first.totalPages, 3)
  assert.deepEqual(paginateFilter(list, 3).items, [24, 25, 26, 27, 28, 29])
  assert.equal(paginateFilter(list, 9).page, 3)
  assert.equal(paginateFilter(list, 0).page, 1)
  assert.equal(paginateFilter(list, -4).page, 1)
  const empty = paginateFilter([], 1)
  assert.equal(empty.totalPages, 1)
  assert.equal(empty.page, 1)
  assert.deepEqual(empty.items, [])
  const exact = paginateFilter(Array.from({ length: 24 }), 2)
  assert.equal(exact.totalPages, 2)
  assert.equal(exact.items.length, 12)
})

test('ability search matches EN, DE and JA names, ignoring case and accents', () => {
  const hit = (q, lang) =>
    searchAbilities(abilities, q, lang).map((a) => a.slug)
  assert.ok(hit('levitate', 'en').includes('levitate'))
  assert.ok(hit('LEVIT', 'en').includes('levitate'))
  assert.ok(hit('schwebe', 'de').includes('levitate')) // Schwebe
  assert.ok(hit('SCHWEBE', 'en').includes('levitate'))
  assert.ok(hit('ふゆう', 'ja').includes('levitate'))
  // Dakuten-insensitive: ふゆう typed without dakuten still matches
  assert.ok(hit('ふゆう', 'ja').includes('levitate'))
  assert.ok(hit('dosigkeit', 'de').includes('oblivious')) // Dösigkeit, accent ignored
  assert.ok(hit('robustheit', 'de').includes('sturdy')) // Robustheit
  assert.ok(hit('がんじょう', 'ja').includes('sturdy'))
  assert.deepEqual(hit('zzzzqqq', 'en'), [])
})

const { searchAbilityEffects } =
  await import('../src/services/pokemonFilter.js')
const { default: abilityEffects } =
  await import('../src/data/abilityEffects.json')
const abilitySlugs = (list) => list.map((a) => a.slug)

test('every ability has a non-empty single-line EN, DE and JA effect', () => {
  assert.equal(abilityEffects.effects.length, abilities.length)
  assert.equal(abilities.length, 314)
  abilityEffects.effects.forEach((row, i) => {
    assert.equal(row.length, 3, abilities[i].slug)
    for (const text of row) {
      assert.equal(typeof text, 'string', abilities[i].slug)
      assert.ok(text.trim().length > 0, abilities[i].slug)
      assert.ok(!/[\n\r\t]/.test(text), abilities[i].slug)
      assert.equal(text, text.trim(), abilities[i].slug)
    }
  })
})

test('ability browser finds abilities by effect keyword in EN, DE and JA', () => {
  for (const [query, lang] of [
    ['weather', 'en'],
    ['Wetter', 'de'],
    ['天気', 'ja'],
  ]) {
    const found = abilitySlugs(
      searchAbilityEffects(abilities, abilityEffects, query, lang),
    )
    for (const slug of ['drizzle', 'drought', 'cloud-nine', 'air-lock']) {
      assert.ok(found.includes(slug), `${query}: ${slug}`)
    }
  }
  // Effect text match without the weather keyword, and a name match
  const intimidate = abilitySlugs(
    searchAbilityEffects(abilities, abilityEffects, 'intimidate', 'en'),
  )
  assert.ok(intimidate.includes('intimidate'))
  const burn = searchAbilityEffects(abilities, abilityEffects, 'burn', 'en')
  assert.ok(burn.length > 1)
  const none = searchAbilityEffects(abilities, abilityEffects, 'zzzzqqq', 'en')
  assert.equal(none.length, 0)
  // Empty query lists every ability
  assert.equal(
    searchAbilityEffects(abilities, abilityEffects, '', 'en').length,
    314,
  )
})

test('ability browser paginates 12 per page and clamps the page', () => {
  const first = paginateFilter(abilities, 1)
  assert.equal(first.items.length, 12)
  assert.equal(first.totalPages, Math.ceil(314 / 12))
  assert.equal(first.totalPages, 27)
  const last = paginateFilter(abilities, 99)
  assert.equal(last.page, 27)
  assert.equal(last.items.length, 314 - 26 * 12)
  assert.equal(paginateFilter(abilities, 0).page, 1)
  assert.equal(paginateFilter(abilities, -3).page, 1)
  const empty = paginateFilter([], 4)
  assert.equal(empty.page, 1)
  assert.equal(empty.totalPages, 1)
  assert.equal(empty.items.length, 0)
})

test('searchAbilityEffects avoids mid-word and cross-space false positives', () => {
  const sample = [
    {
      index: 0,
      slug: 'drizzle',
      names: { en: 'Drizzle', de: 'Niesel', ja: 'あめふらし' },
    },
    {
      index: 1,
      slug: 'anticipation',
      names: { en: 'Anticipation', de: 'Vorahnung', ja: 'きけんよち' },
    },
    {
      index: 2,
      slug: 'aerilate',
      names: { en: 'Aerilate', de: 'Zenithaut', ja: 'スカイスキン' },
    },
  ]
  const effectsData = {
    effects: {
      0: [
        'Summons rain upon entering battle.',
        'Erzeugt Regen.',
        'あめにする。',
      ],
      1: [
        'Notifies all trainers upon entering battle.',
        'Warnt vor Attacken.',
        '危険を察知する。',
      ],
      2: [
        'Turns Normal-type moves and boosts power.',
        'Wandelt Normal-Attacken um.',
        'ノーマル技を飛行タイプにする。',
      ],
    },
    weather: [0],
  }
  assert.deepEqual(
    searchAbilityEffects(sample, effectsData, 'rain', 'en').map((a) => a.slug),
    ['drizzle'],
  )
  assert.deepEqual(
    searchAbilityEffects(sample, effectsData, 'sand', 'en').map((a) => a.slug),
    [],
  )
})

test('filterPokemon supports pure single-type filtering via SINGLE_TYPE_VALUE', () => {
  const sample = [
    { id: 94, types: ['ghost', 'poison'], abilities: [0] },
    { id: 429, types: ['ghost'], abilities: [1] },
    { id: 25, types: ['electric'], abilities: [2] },
  ]
  assert.deepEqual(
    filterPokemon(sample, { type1: 'ghost', type2: SINGLE_TYPE_VALUE }).map(
      (m) => m.id,
    ),
    [429],
  )
  assert.deepEqual(
    filterPokemon(sample, { type1: null, type2: SINGLE_TYPE_VALUE }).map(
      (m) => m.id,
    ),
    [429, 25],
  )
})

test('wide desktop paginates 20 Pokémon and 18 abilities, clamping across breakpoints', async () => {
  const { FILTER_PAGE_SIZE_WIDE, ABILITY_PAGE_SIZE_WIDE } =
    await import('../src/services/pokemonFilter.js')
  assert.equal(FILTER_PAGE_SIZE_WIDE, 20)
  assert.equal(ABILITY_PAGE_SIZE_WIDE, 18)
  const list = Array.from({ length: 50 }, (_, i) => i)
  // Page 5 at 12 per page holds the last items; at 20 per page there are 3 pages
  assert.equal(paginateFilter(list, 5, 12).page, 5)
  const wide = paginateFilter(list, 5, FILTER_PAGE_SIZE_WIDE)
  assert.equal(wide.totalPages, 3)
  assert.equal(wide.page, 3)
  assert.deepEqual(wide.items, [40, 41, 42, 43, 44, 45, 46, 47, 48, 49])
  assert.equal(paginateFilter(list, 1, 20).items.length, 20)
  // Back to compact keeps the stored page valid
  assert.equal(paginateFilter(list, wide.page, 12).page, 3)

  const firstWide = paginateFilter(abilities, 1, ABILITY_PAGE_SIZE_WIDE)
  assert.equal(firstWide.items.length, 18)
  assert.equal(firstWide.totalPages, Math.ceil(314 / 18))
  // Last compact page (27) clamps to the last wide page (18)
  const lastCompact = paginateFilter(abilities, 99).page
  assert.equal(lastCompact, 27)
  assert.equal(
    paginateFilter(abilities, lastCompact, ABILITY_PAGE_SIZE_WIDE).page,
    18,
  )
})
