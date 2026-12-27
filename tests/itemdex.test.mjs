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

test('reads the buy price from PokéAPI prices and keeps all wild holders', () => {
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
  assert.equal(item.heldBy.length, 11)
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

const {
  getCuratedCatalog,
  getRandomQuickPicks,
  getAdjacentItemSlug,
  getRandomItemSlug,
  cleanItemText,
  resolveMachineMove,
  getLocalItem,
} = await import('../src/services/itemdex.js')
const { ITEM_EVOLUTIONS } = await import('../src/data/itemEvolutions.js')
const { getEntryBySlug } = await import('../src/services/pokemonSearch.js')
const heldItemsData = (
  await import('../src/data/heldItems.json', { with: { type: 'json' } })
).default

test('curated catalog has ~200-250 items with EN/DE/JA names', () => {
  const all = getCuratedCatalog()
  assert.ok(all.length >= 200 && all.length <= 250, String(all.length))
  assert.equal(new Set(all).size, all.length)
  const held = new Set(Object.values(heldItemsData).map((i) => i.slug))
  for (const slug of held) assert.ok(all.includes(slug), slug)
  for (const slug of [
    'beast-ball',
    'quick-ball',
    'linking-cord',
    'peat-block',
    'antidote',
    'gold-bottle-cap',
    'exp-candy-xl',
    'helix-fossil',
    'armor-fossil',
  ]) {
    assert.ok(all.includes(slug), slug)
  }
  for (const slug of all) {
    const local = getLocalItem(slug)
    for (const lang of ['en', 'de', 'ja'])
      assert.ok(local.names[lang], `${slug} ${lang}`)
  }
})

test('prev / next / random walk the full curated catalog', () => {
  const all = getCuratedCatalog()
  assert.equal(getAdjacentItemSlug(all[0], -1), all[all.length - 1])
  assert.equal(getAdjacentItemSlug(all[all.length - 1], 1), all[0])
  assert.equal(getAdjacentItemSlug(all[3], 1), all[4])
  assert.equal(getAdjacentItemSlug(all[3], -1), all[2])
  // Items outside the curated list start at an end
  assert.equal(getAdjacentItemSlug('tm01', 1), all[0])
  assert.equal(getAdjacentItemSlug(null, -1), all[all.length - 1])

  for (let i = 0; i < 20; i++) {
    const pick = getRandomItemSlug('oran-berry', () => i / 20)
    assert.ok(all.includes(pick))
    assert.notEqual(pick, 'oran-berry')
  }
  assert.ok(all.includes(getRandomItemSlug(null)))
})

test('placeholder texts are dropped and missing descriptions stay empty', () => {
  for (const s of ['N/A', ' n/a ', '---', '--', 'None']) {
    assert.equal(cleanItemText(s), '', s)
  }
  assert.equal(cleanItemText('A tasty\nberry.'), 'A tasty berry.')
  const item = normalizeItemData({
    name: 'tm147',
    cost: 0,
    flavor_text_entries: [
      { text: 'Old real text.', language: { name: 'en' } },
      { text: 'N/A', language: { name: 'en' } },
    ],
    effect_entries: [
      { short_effect: '---', effect: 'N/A', language: { name: 'en' } },
    ],
  })
  // Latest entry is a placeholder, so the older real text wins
  assert.equal(item.flavor.en, 'Old real text.')
  assert.equal(item.effect.en, '')
  assert.equal(item.cost, null)

  const empty = normalizeItemData({
    name: 'tm999',
    flavor_text_entries: [{ text: 'N/A', language: { name: 'en' } }],
  })
  assert.equal(empty.flavor.en, '')
  assert.equal(empty.flavor.de, '')
})

test('TM machines resolve the latest taught move with localized text', async () => {
  const calls = []
  const realFetch = globalThis.fetch
  globalThis.fetch = async (url) => {
    calls.push(String(url))
    if (String(url).endsWith('/machine/9001/')) {
      return Response.json({
        move: {
          name: 'flamethrower',
          url: 'https://pokeapi.co/api/v2/move/9002/',
        },
      })
    }
    if (String(url).endsWith('/move/9002/')) {
      return Response.json({
        name: 'flamethrower',
        type: { name: 'fire' },
        names: [{ name: 'Flamethrower', language: { name: 'en' } }],
        flavor_text_entries: [
          { flavor_text: 'The target is scorched.', language: { name: 'en' } },
          { flavor_text: 'Das Ziel wird versengt.', language: { name: 'de' } },
        ],
        effect_entries: [],
      })
    }
    return new Response('', { status: 404 })
  }
  try {
    assert.equal(await resolveMachineMove([]), null)
    const move = await resolveMachineMove([
      { machine: { url: 'https://pokeapi.co/api/v2/machine/1/' } },
      { machine: { url: 'https://pokeapi.co/api/v2/machine/9001/' } },
    ])
    assert.equal(move.slug, 'flamethrower')
    assert.equal(move.type, 'fire')
    assert.equal(move.names.de, 'Flammenwurf')
    assert.ok(move.names.ja)
    assert.equal(move.desc.de, 'Das Ziel wird versengt.')
    assert.equal(move.desc.ja, 'The target is scorched.')
    assert.ok(!calls.some((u) => u.endsWith('/machine/1/')))
  } finally {
    globalThis.fetch = realFetch
  }
})

test('item evolutions only reference Pokémon in pokemonIndex.json', () => {
  const items = Object.keys(ITEM_EVOLUTIONS)
  assert.ok(items.length >= 35)
  for (const item of items) {
    assert.ok(getLocalItem(item), item)
    for (const [from, to] of ITEM_EVOLUTIONS[item]) {
      assert.ok(getEntryBySlug(from), `${item}: ${from}`)
      assert.ok(getEntryBySlug(to), `${item}: ${to}`)
    }
  }
  assert.deepEqual(ITEM_EVOLUTIONS['fire-stone'][0], ['vulpix', 'ninetales'])
})

const { ITEM_FORM_CHANGES, getItemEvolutions, getPokemonSpriteId } =
  await import('../src/data/itemEvolutions.js')

const hasPair = (slug, from, to) =>
  getItemEvolutions(slug).some(([a, b]) => a === from && b === to)

test('quick picks are 6 distinct curated slugs with sprites', () => {
  const all = getCuratedCatalog()
  const noSprite = ['damprock', 'heatrock', 'smoothrock', 'icyrock']
  for (const slug of noSprite) assert.ok(all.includes(slug), slug)
  const seen = new Set()
  for (let run = 0; run < 30; run++) {
    const picks = getRandomQuickPicks()
    assert.equal(picks.length, 6)
    assert.equal(new Set(picks).size, 6)
    for (const slug of picks) {
      assert.ok(all.includes(slug), slug)
      assert.ok(!noSprite.includes(slug), slug)
    }
    seen.add(picks.join(','))
  }
  // Different draws should not always return the same set
  assert.ok(seen.size > 1)
})

test('evolution stones list all standard evolutions with known slugs', () => {
  assert.ok(hasPair('moon-stone', 'munna', 'musharna'))
  assert.ok(hasPair('fire-stone', 'pansear', 'simisear'))
  assert.ok(hasPair('fire-stone', 'capsakid', 'scovillain'))
  assert.ok(hasPair('water-stone', 'panpour', 'simipour'))
  assert.ok(hasPair('leaf-stone', 'pansage', 'simisage'))
  assert.ok(hasPair('sun-stone', 'helioptile', 'heliolisk'))
  assert.ok(hasPair('ice-stone', 'vulpix-alola', 'ninetales-alola'))
  for (const stone of [
    'fire-stone',
    'water-stone',
    'leaf-stone',
    'moon-stone',
    'sun-stone',
    'thunder-stone',
    'shiny-stone',
    'dusk-stone',
    'ice-stone',
  ]) {
    assert.ok(getItemEvolutions(stone).length >= 3, stone)
  }
})

test('mid-battle form items map to valid base and transformed forms', () => {
  const held = Object.values(heldItemsData).map((i) => i.slug)
  const stones = held.filter(
    (slug) =>
      (/ite(-[xyz])?$/.test(slug) && slug !== 'eviolite') ||
      ['red-orb', 'blue-orb', 'ultranecrozium-z'].includes(slug),
  )
  assert.ok(stones.length >= 90, String(stones.length))
  for (const slug of stones) {
    assert.ok(ITEM_FORM_CHANGES[slug], `missing form change for ${slug}`)
  }
  for (const [item, pairs] of Object.entries(ITEM_FORM_CHANGES)) {
    assert.ok(getLocalItem(item), item)
    assert.ok(pairs.length > 0, item)
    for (const [from, to] of pairs) {
      assert.ok(getEntryBySlug(from), `${item}: ${from}`)
      assert.ok(getEntryBySlug(to), `${item}: ${to}`)
      // Transformed forms use their own PokéAPI sprite id, not the species id
      const spriteId = getPokemonSpriteId(getEntryBySlug(to))
      assert.ok(spriteId > 10000, `${item}: ${to} sprite ${spriteId}`)
    }
  }
  assert.deepEqual(getItemEvolutions('charizardite-x'), [
    ['charizard', 'charizard-mega-x'],
  ])
  assert.equal(getPokemonSpriteId(getEntryBySlug('charizard-mega-x')), 10034)
  assert.equal(getPokemonSpriteId(getEntryBySlug('groudon-primal')), 10078)
  assert.equal(getPokemonSpriteId(getEntryBySlug('charizard')), 6)
})

const { fetchItemDetail } = await import('../src/services/itemdex.js')
const pokemonIndexData = (
  await import('../src/data/pokemonIndex.json', { with: { type: 'json' } })
).default

test('evolution audit fixes wrong and missing item evolutions', () => {
  // Syrupy Apple evolves Applin into Dipplin (Hydrapple evolves from Dipplin by move)
  assert.deepEqual(getItemEvolutions('syrupy-apple'), [['applin', 'dipplin']])
  assert.deepEqual(getItemEvolutions('sweet-apple'), [['applin', 'appletun']])
  assert.deepEqual(getItemEvolutions('tart-apple'), [['applin', 'flapple']])
  for (const [item, from, to] of [
    ['leaf-stone', 'eevee', 'leafeon'],
    ['leaf-stone', 'voltorb-hisui', 'electrode-hisui'],
    ['leaf-stone', 'exeggcute', 'exeggutor-alola'],
    ['thunder-stone', 'magneton', 'magnezone'],
    ['thunder-stone', 'nosepass', 'probopass'],
    ['thunder-stone', 'charjabug', 'vikavolt'],
    ['thunder-stone', 'tadbulb', 'bellibolt'],
    ['thunder-stone', 'pikachu', 'raichu-alola'],
    ['ice-stone', 'cetoddle', 'cetitan'],
    ['ice-stone', 'vulpix-alola', 'ninetales-alola'],
    ['ice-stone', 'sandshrew-alola', 'sandslash-alola'],
    ['ice-stone', 'darumaka-galar', 'darmanitan-galar-standard'],
    ['fire-stone', 'growlithe-hisui', 'arcanine-hisui'],
    ['sun-stone', 'petilil', 'lilligant-hisui'],
    ['razor-claw', 'sneasel', 'weavile'],
    ['razor-claw', 'sneasel-hisui', 'sneasler'],
    ['galarica-cuff', 'slowpoke-galar', 'slowbro-galar'],
    ['galarica-wreath', 'slowpoke-galar', 'slowking-galar'],
    ['unremarkable-teacup', 'poltchageist', 'sinistcha'],
    ['masterpiece-teacup', 'poltchageist', 'sinistcha'],
    ['scroll-of-darkness', 'kubfu', 'urshifu-single-strike'],
    ['scroll-of-waters', 'kubfu', 'urshifu-rapid-strike'],
    ['leaders-crest', 'bisharp', 'kingambit'],
  ]) {
    assert.ok(hasPair(item, from, to), `${item}: ${from} -> ${to}`)
  }
  // New Gen 8/9 evolution items are curated with EN/DE/JA names
  const catalog = getCuratedCatalog()
  for (const slug of [
    'galarica-cuff',
    'galarica-wreath',
    'unremarkable-teacup',
    'masterpiece-teacup',
    'scroll-of-darkness',
    'scroll-of-waters',
    'leaders-crest',
  ]) {
    assert.ok(catalog.includes(slug), slug)
    assert.ok(getItemEvolutions(slug).length > 0, slug)
  }
})

test('regional and form slugs in item evolutions use their own sprite and entry', () => {
  // Species id behind each form slug, to prove the form sprite differs from the base
  const speciesId = new Map()
  for (const species of pokemonIndexData) {
    speciesId.set(species.slug, species.id)
    for (const form of species.forms ?? []) speciesId.set(form.slug, species.id)
  }
  const isFormSlug = (slug) =>
    /-(alola|galar|hisui)$|-galar-standard$|^urshifu-rapid-strike$/.test(slug)
  let checked = 0
  const maps = [ITEM_EVOLUTIONS, ITEM_FORM_CHANGES]
  for (const map of maps) {
    for (const [item, pairs] of Object.entries(map)) {
      for (const slug of pairs.flat()) {
        const entry = getEntryBySlug(slug)
        assert.ok(entry, `${item}: ${slug}`)
        assert.equal(entry.slug, slug)
        if (!isFormSlug(slug)) continue
        const spriteId = getPokemonSpriteId(entry)
        assert.ok(spriteId > 10000, `${item}: ${slug} sprite ${spriteId}`)
        assert.notEqual(spriteId, speciesId.get(slug), `${item}: ${slug}`)
        checked++
      }
    }
  }
  assert.ok(checked >= 20, String(checked))
  // Regional forms keep their regional label
  assert.equal(getEntryBySlug('growlithe-hisui').names.en, 'Hisuian Growlithe')
  assert.equal(getEntryBySlug('slowpoke-galar').names.de, 'Galar Flegmon')
  assert.equal(getEntryBySlug('graveler-alola').names.en, 'Alolan Graveler')
  // Default forms keep their species sprite id
  assert.equal(getPokemonSpriteId(getEntryBySlug('urshifu-single-strike')), 892)
  assert.equal(getPokemonSpriteId(getEntryBySlug('pumpkaboo-average')), 710)
})

test('link trade is a local evolution method found by EN/DE/JA aliases', async () => {
  assert.ok(getCuratedCatalog().includes('link-trade'))
  for (const [query, lang] of [
    ['trade', 'en'],
    ['Trade', 'en'],
    ['swap', 'en'],
    ['link cable', 'en'],
    ['Link Trade', 'en'],
    ['tausch', 'de'],
    ['linkkabel', 'de'],
    ['通信交換', 'ja'],
  ]) {
    assert.ok(
      slugs(searchItems(query, lang)).includes('link-trade'),
      `${query} (${lang})`,
    )
  }
  assert.equal(resolveItemSlug('Linkkabel'), 'link-trade')

  const realFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = () => {
    calls++
    throw new Error('network should not be used')
  }
  try {
    const item = await fetchItemDetail('link-trade')
    assert.equal(calls, 0)
    assert.equal(item.isMechanic, true)
    assert.equal(item.sprite, null)
    assert.deepEqual(item.names, {
      en: 'Link Trade',
      de: 'Tausch',
      ja: '通信交換',
    })
    for (const lang of ['en', 'de', 'ja']) assert.ok(item.flavor[lang], lang)
  } finally {
    globalThis.fetch = realFetch
  }

  const trades = getItemEvolutions('link-trade').map((pair) => pair.join('>'))
  assert.deepEqual(trades, [
    'kadabra>alakazam',
    'machoke>machamp',
    'graveler>golem',
    'graveler-alola>golem-alola',
    'haunter>gengar',
    'boldore>gigalith',
    'gurdurr>conkeldurr',
    'phantump>trevenant',
    'pumpkaboo-average>gourgeist-average',
    'karrablast>escavalier',
    'shelmet>accelgor',
  ])
  for (const lang of ['en', 'de', 'ja']) {
    assert.ok(TRANSLATIONS[lang].itemdex.evolutionMethod, lang)
  }
})

test('linking cord explains its solo trade evolutions in EN/DE/JA', async () => {
  const realFetch = globalThis.fetch
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        name: 'linking-cord',
        names: [{ language: { name: 'en' }, name: 'Linking Cord' }],
        flavor_text_entries: [
          { language: { name: 'en' }, text: 'A string exuding energy.' },
        ],
        sprites: { default: 'cord.png' },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )
  try {
    const item = await fetchItemDetail('linking-cord')
    assert.match(item.flavor.en, /without a trade/)
    assert.match(item.flavor.de, /ohne Tausch/)
    assert.match(item.flavor.ja, /通信交換なし/)
    assert.equal(item.isMechanic, undefined)
  } finally {
    globalThis.fetch = realFetch
  }
  assert.equal(getItemEvolutions('linking-cord').length, 4)
})
