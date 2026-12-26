import heldItems from '../data/heldItems.json'
import { getMoveNames, normalizeName } from './nameSearch'
import { getEntryBySlug } from './pokemonSearch'
import { PokeApiError, formatSlug } from './pokeapi'
import { trackedFetch } from './rotomActivity'

/*
 * Itemdex: item search and details for the Items mode of the Pokédex tab.
 * The local list (all Team Lab held items + a small curated set of iconic items)
 * gives instant EN / DE / JA autocomplete. The full PokéAPI item list is fetched
 * lazily the first time Items mode is used and merged in by slug.
 */

const API_BASE = 'https://pokeapi.co/api/v2'

// PokéAPI stores Z-Crystals with a --held suffix; map our local slug cleanly
const API_SLUG_ALIASES = {
  'ultranecrozium-z': 'ultranecrozium-z--held',
}

// Returns the PokéAPI endpoint & sprite slug for a local item slug
export function getApiItemSlug(slug) {
  return API_SLUG_ALIASES[slug] || slug
}

// Iconic non-held items with official EN / DE / JA names (from PokéAPI)
const CURATED_ITEMS = [
  ['master-ball', 'Master Ball', 'Meisterball', 'マスターボール', 'balls'],
  ['ultra-ball', 'Ultra Ball', 'Hyperball', 'ハイパーボール', 'balls'],
  ['great-ball', 'Great Ball', 'Superball', 'スーパーボール', 'balls'],
  ['poke-ball', 'Poké Ball', 'Pokéball', 'モンスターボール', 'balls'],
  ['rare-candy', 'Rare Candy', 'Sonderbonbon', 'ふしぎなアメ', 'vitamins'],
  ['fire-stone', 'Fire Stone', 'Feuerstein', 'ほのおのいし', 'evolution'],
  ['water-stone', 'Water Stone', 'Wasserstein', 'みずのいし', 'evolution'],
  [
    'thunder-stone',
    'Thunder Stone',
    'Donnerstein',
    'かみなりのいし',
    'evolution',
  ],
  ['leaf-stone', 'Leaf Stone', 'Blattstein', 'リーフのいし', 'evolution'],
  ['moon-stone', 'Moon Stone', 'Mondstein', 'つきのいし', 'evolution'],
  ['sun-stone', 'Sun Stone', 'Sonnenstein', 'たいようのいし', 'evolution'],
  ['dawn-stone', 'Dawn Stone', 'Funkelstein', 'めざめいし', 'evolution'],
  ['dusk-stone', 'Dusk Stone', 'Finsterstein', 'やみのいし', 'evolution'],
  ['shiny-stone', 'Shiny Stone', 'Leuchtstein', 'ひかりのいし', 'evolution'],
  ['ice-stone', 'Ice Stone', 'Eisstein', 'こおりのいし', 'evolution'],
  ['oran-berry', 'Oran Berry', 'Sinelbeere', 'オレンのみ', 'berries'],
  ['sitrus-berry', 'Sitrus Berry', 'Tsitrubeere', 'オボンのみ', 'berries'],
  ['lum-berry', 'Lum Berry', 'Prunusbeere', 'ラムのみ', 'berries'],
  ['potion', 'Potion', 'Trank', 'キズぐすり', 'healing'],
  ['super-potion', 'Super Potion', 'Supertrank', 'いいキズぐすり', 'healing'],
  ['hyper-potion', 'Hyper Potion', 'Hypertrank', 'すごいキズぐすり', 'healing'],
  ['max-potion', 'Max Potion', 'Top-Trank', 'まんたんのくすり', 'healing'],
  [
    'full-restore',
    'Full Restore',
    'Top-Genesung',
    'かいふくのくすり',
    'healing',
  ],
  ['revive', 'Revive', 'Beleber', 'げんきのかけら', 'healing'],
  ['max-revive', 'Max Revive', 'Top-Beleber', 'げんきのかたまり', 'healing'],
  ['escape-rope', 'Escape Rope', 'Fluchtseil', 'あなぬけのヒモ', 'battle'],
  ['repel', 'Repel', 'Schutz', 'むしよけスプレー', 'battle'],
  ['max-repel', 'Max Repel', 'Top-Schutz', 'ゴールドスプレー', 'battle'],
  ['exp-share', 'Exp. Share', 'EP-Teiler', 'がくしゅうそうち', 'battle'],
  ['sacred-ash', 'Sacred Ash', 'Zauberasche', 'せいなるはい', 'healing'],
  ['quick-ball', 'Quick Ball', 'Flottball', 'クイックボール', 'balls'],
  ['dusk-ball', 'Dusk Ball', 'Finsterball', 'ダークボール', 'balls'],
  ['premier-ball', 'Premier Ball', 'Premierball', 'プレミアボール', 'balls'],
  ['luxury-ball', 'Luxury Ball', 'Luxusball', 'ゴージャスボール', 'balls'],
  ['timer-ball', 'Timer Ball', 'Timerball', 'タイマーボール', 'balls'],
  ['dive-ball', 'Dive Ball', 'Tauchball', 'ダイブボール', 'balls'],
  ['net-ball', 'Net Ball', 'Netzball', 'ネットボール', 'balls'],
  ['repeat-ball', 'Repeat Ball', 'Wiederball', 'リピートボール', 'balls'],
  ['nest-ball', 'Nest Ball', 'Nestball', 'ネストボール', 'balls'],
  ['heal-ball', 'Heal Ball', 'Heilball', 'ヒールボール', 'balls'],
  ['heavy-ball', 'Heavy Ball', 'Schwerball', 'ヘビーボール', 'balls'],
  ['love-ball', 'Love Ball', 'Sympaball', 'ラブラブボール', 'balls'],
  ['friend-ball', 'Friend Ball', 'Freundesball', 'フレンドボール', 'balls'],
  ['lure-ball', 'Lure Ball', 'Köderball', 'ルアーボール', 'balls'],
  ['moon-ball', 'Moon Ball', 'Mondball', 'ムーンボール', 'balls'],
  ['fast-ball', 'Fast Ball', 'Turboball', 'スピードボール', 'balls'],
  ['level-ball', 'Level Ball', 'Levelball', 'レベルボール', 'balls'],
  ['dream-ball', 'Dream Ball', 'Traumball', 'ドリームボール', 'balls'],
  ['beast-ball', 'Beast Ball', 'Ultraball', 'ウルトラボール', 'balls'],
  ['oval-stone', 'Oval Stone', 'Ovaler Stein', 'まんまるいし', 'evolution'],
  ['prism-scale', 'Prism Scale', 'Schönschuppe', 'きれいなウロコ', 'evolution'],
  [
    'whipped-dream',
    'Whipped Dream',
    'Sahnehäubchen',
    'ホイップポップ',
    'evolution',
  ],
  ['sachet', 'Sachet', 'Duftbeutel', 'においぶくろ', 'evolution'],
  ['sweet-apple', 'Sweet Apple', 'Süßer Apfel', 'あまーいりんご', 'evolution'],
  ['tart-apple', 'Tart Apple', 'Saurer Apfel', 'すっぱいりんご', 'evolution'],
  [
    'syrupy-apple',
    'Syrupy Apple',
    'Saftiger Apfel',
    'みついりりんご',
    'evolution',
  ],
  ['cracked-pot', 'Cracked Pot', 'Rissige Kanne', 'われたポット', 'evolution'],
  ['chipped-pot', 'Chipped Pot', 'Löchrige Kanne', 'かけたポット', 'evolution'],
  [
    'auspicious-armor',
    'Auspicious Armor',
    'Glorienrüstung',
    'イワイノヨロイ',
    'evolution',
  ],
  [
    'malicious-armor',
    'Malicious Armor',
    'Fluchrüstung',
    'ノロイノヨロイ',
    'evolution',
  ],
  [
    'metal-alloy',
    'Metal Alloy',
    'Legierungsmetall',
    'ふくごうきんぞく',
    'evolution',
  ],
  [
    'black-augurite',
    'Black Augurite',
    'Schwarzaugit',
    'くろのきせき',
    'evolution',
  ],
  ['peat-block', 'Peat Block', 'Torfblock', 'ピートブロック', 'evolution'],
  [
    'linking-cord',
    'Linking Cord',
    'Verbindungsschnur',
    'つながりのヒモ',
    'evolution',
  ],
  ['metal-coat', 'Metal Coat', 'Metallmantel', 'メタルコート', 'evolution'],
  [
    'dragon-scale',
    'Dragon Scale',
    'Drachenschuppe',
    'りゅうのウロコ',
    'evolution',
  ],
  ['up-grade', 'Upgrade', 'Upgrade', 'アップグレード', 'evolution'],
  ['dubious-disc', 'Dubious Disc', 'Dubiosdisc', 'あやしいパッチ', 'evolution'],
  ['protector', 'Protector', 'Schützer', 'プロテクター', 'evolution'],
  [
    'electirizer',
    'Electirizer',
    'Stromisierer',
    'エレキブースター',
    'evolution',
  ],
  ['magmarizer', 'Magmarizer', 'Magmaisierer', 'マグマブースター', 'evolution'],
  ['razor-claw', 'Razor Claw', 'Scharfklaue', 'するどいツメ', 'evolution'],
  ['razor-fang', 'Razor Fang', 'Scharfzahn', 'するどいキバ', 'evolution'],
  [
    'reaper-cloth',
    'Reaper Cloth',
    'Düsterumhang',
    'れいかいのぬの',
    'evolution',
  ],
  [
    'deep-sea-tooth',
    'Deep Sea Tooth',
    'Abysszahn',
    'しんかいのキバ',
    'evolution',
  ],
  [
    'deep-sea-scale',
    'Deep Sea Scale',
    'Abyssschuppe',
    'しんかいのウロコ',
    'evolution',
  ],
  ['helix-fossil', 'Helix Fossil', 'Helixfossil', 'かいのカセキ', 'evolution'],
  ['dome-fossil', 'Dome Fossil', 'Domfossil', 'こうらのカセキ', 'evolution'],
  ['old-amber', 'Old Amber', 'Altbernstein', 'ひみつのコハク', 'evolution'],
  ['root-fossil', 'Root Fossil', 'Wurzelfossil', 'ねっこのカセキ', 'evolution'],
  ['claw-fossil', 'Claw Fossil', 'Klauenfossil', 'ツメのカセキ', 'evolution'],
  ['skull-fossil', 'Skull Fossil', 'Kopffossil', 'ずがいのカセキ', 'evolution'],
  ['armor-fossil', 'Armor Fossil', 'Panzerfossil', 'たてのカセキ', 'evolution'],
  ['antidote', 'Antidote', 'Gegengift', 'どくけし', 'healing'],
  ['paralyze-heal', 'Paralyze Heal', 'Para-Heiler', 'まひなおし', 'healing'],
  ['awakening', 'Awakening', 'Aufwecker', 'ねむけざまし', 'healing'],
  ['burn-heal', 'Burn Heal', 'Feuerheiler', 'やけどなおし', 'healing'],
  ['ice-heal', 'Ice Heal', 'Eisheiler', 'こおりなおし', 'healing'],
  ['full-heal', 'Full Heal', 'Hyperheiler', 'なんでもなおし', 'healing'],
  ['ether', 'Ether', 'Äther', 'ピーピーエイド', 'healing'],
  ['max-ether', 'Max Ether', 'Top-Äther', 'ピーピーリカバー', 'healing'],
  ['elixir', 'Elixir', 'Elixier', 'ピーピーエイダー', 'healing'],
  ['max-elixir', 'Max Elixir', 'Top-Elixier', 'ピーピーマックス', 'healing'],
  ['fresh-water', 'Fresh Water', 'Tafelwasser', 'おいしいみず', 'healing'],
  ['soda-pop', 'Soda Pop', 'Sprudel', 'サイコソーダ', 'healing'],
  ['lemonade', 'Lemonade', 'Limonade', 'ミックスオレ', 'healing'],
  ['moomoo-milk', 'Moomoo Milk', 'Kuhmuh-Milch', 'モーモーミルク', 'healing'],
  ['pp-up', 'PP Up', 'AP-Plus', 'ポイントアップ', 'vitamins'],
  ['pp-max', 'PP Max', 'AP-Top', 'ポイントマックス', 'vitamins'],
  ['hp-up', 'HP Up', 'KP-Plus', 'マックスアップ', 'vitamins'],
  ['protein', 'Protein', 'Protein', 'タウリン', 'vitamins'],
  ['iron', 'Iron', 'Eisen', 'ブロムヘキシン', 'vitamins'],
  ['calcium', 'Calcium', 'Kalzium', 'リゾチウム', 'vitamins'],
  ['zinc', 'Zinc', 'Zink', 'キトサン', 'vitamins'],
  ['carbos', 'Carbos', 'Carbon', 'インドメタシン', 'vitamins'],
  [
    'ability-capsule',
    'Ability Capsule',
    'Fähigkeiten-Kapsel',
    'とくせいカプセル',
    'vitamins',
  ],
  [
    'ability-patch',
    'Ability Patch',
    'Fähigkeiten-Pflaster',
    'とくせいパッチ',
    'vitamins',
  ],
  [
    'bottle-cap',
    'Bottle Cap',
    'Silberkronkorken',
    'ぎんのおうかん',
    'vitamins',
  ],
  [
    'gold-bottle-cap',
    'Gold Bottle Cap',
    'Goldkronkorken',
    'きんのおうかん',
    'vitamins',
  ],
  [
    'exp-candy-xl',
    'Exp. Candy XL',
    'EP-Bonbon XL',
    'けいけんアメＸＬ',
    'vitamins',
  ],
]

// Quick-pick chips for the Items empty state
export const ITEM_QUICK_PICKS = [
  'master-ball',
  'leftovers',
  'rare-candy',
  'fire-stone',
  'choice-scarf',
  'oran-berry',
]

// Browse categories behind the Itemdex category chips
export const ITEM_CATEGORIES = [
  'balls',
  'healing',
  'evolution',
  'battle',
  'berries',
  'vitamins',
]

// Local catalog keyed by slug: held items first (they carry localized battle text).
// Held items that are not curated count as battle items, except berries.
const LOCAL_ITEMS = new Map()
for (const item of Object.values(heldItems)) {
  LOCAL_ITEMS.set(item.slug, {
    slug: item.slug,
    names: { ...item.names },
    desc: { ...item.desc },
    category: item.slug.endsWith('-berry') ? 'berries' : 'battle',
  })
}
for (const [slug, en, de, ja, category] of CURATED_ITEMS) {
  const existing = LOCAL_ITEMS.get(slug)
  if (existing) existing.category = category
  else
    LOCAL_ITEMS.set(slug, { slug, names: { en, de, ja }, desc: null, category })
}

// Curated slugs (held + iconic items) in catalog order, optionally one category only.
// Random and Previous / Next only walk this list, never the 2,000+ remote items.
export function getCuratedCatalog(category = 'all') {
  return [...LOCAL_ITEMS.values()]
    .filter(
      (item) => !category || category === 'all' || item.category === category,
    )
    .map((item) => item.slug)
}

// Previous (-1) / next (+1) curated slug, wrapping at both ends.
// Items outside the list (e.g. a searched TM) start at the first or last entry.
export function getAdjacentItemSlug(currentSlug, delta, category = 'all') {
  const list = getCuratedCatalog(category)
  if (list.length === 0) return null
  const idx = list.indexOf(currentSlug)
  if (idx === -1) return delta < 0 ? list[list.length - 1] : list[0]
  return list[(idx + delta + list.length) % list.length]
}

// Random curated slug that differs from the current one
export function getRandomItemSlug(
  currentSlug,
  category = 'all',
  rng = Math.random,
) {
  const list = getCuratedCatalog(category)
  const pool =
    list.length > 1 ? list.filter((slug) => slug !== currentSlug) : list
  if (pool.length === 0) return null
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
}

// Local entry (names + optional held-item desc) for a slug, or null
export function getLocalItem(slug) {
  return LOCAL_ITEMS.get(slug) ?? null
}

// Builds one searchable entry with normalized tokens for EN, DE, JA and the slug
function toEntry(slug, names, order) {
  const safeNames = {
    en: names?.en || formatSlug(slug),
    de: names?.de,
    ja: names?.ja,
  }
  const tokens = [slug, safeNames.en, safeNames.de, safeNames.ja]
    .filter(Boolean)
    .map(normalizeName)
  return { slug, names: safeNames, tokens, order }
}

const LOCAL_ENTRIES = [...LOCAL_ITEMS.values()].map((item, idx) =>
  toEntry(item.slug, item.names, idx),
)

// Merges the lazy PokéAPI slug list into the local catalog, deduped by slug.
// Remote-only items only have an English name derived from their slug.
export function buildItemCatalog(remoteSlugs = []) {
  const catalog = [...LOCAL_ENTRIES]
  const seen = new Set(catalog.map((entry) => entry.slug))
  for (const slug of remoteSlugs) {
    if (!slug || seen.has(slug)) continue
    seen.add(slug)
    catalog.push(toEntry(slug, null, catalog.length))
  }
  return catalog
}

export const LOCAL_ITEM_CATALOG = buildItemCatalog()

// Best match quality: 0 = exact, 1 = starts-with, 2 = contains, -1 = none.
// Spaces are ignored too, so "masterball" finds "Master Ball".
function scoreTokens(tokens, q) {
  const compactQ = q.replace(/ /g, '')
  let best = -1
  for (const token of tokens) {
    const compact = token.replace(/ /g, '')
    if (token === q || compact === compactQ) return 0
    if (token.startsWith(q) || compact.startsWith(compactQ)) best = 1
    else if ((token.includes(q) || compact.includes(compactQ)) && best === -1) {
      best = 2
    }
  }
  return best
}

/**
 * Ranked EN / DE / JA item suggestions for a query.
 * Ranking: active-language matches first (exact, prefix, substring), then other
 * languages, then local (well-known) items before remote-only ones.
 */
export function searchItems(
  rawQuery,
  lang = 'en',
  { catalog = LOCAL_ITEM_CATALOG, limit = 10 } = {},
) {
  const q = normalizeName(rawQuery)
  if (!q) return []
  const matches = []
  for (const entry of catalog) {
    const active = [entry.names[lang] || entry.names.en]
    if (lang === 'en') active.push(entry.slug)
    const activeTier = scoreTokens(active.filter(Boolean).map(normalizeName), q)
    if (activeTier !== -1) {
      matches.push({ entry, tier: activeTier, crossLang: false })
      continue
    }
    const otherTier = scoreTokens(entry.tokens, q)
    if (otherTier !== -1) {
      matches.push({ entry, tier: otherTier, crossLang: true })
    }
  }
  matches.sort(
    (a, b) =>
      Number(a.crossLang) - Number(b.crossLang) ||
      a.tier - b.tier ||
      a.entry.order - b.entry.order ||
      a.entry.slug.localeCompare(b.entry.slug),
  )
  return matches
    .slice(0, limit)
    .map(({ entry }) => ({ slug: entry.slug, names: entry.names }))
}

// Turns typed text (any language name or slug) into an item slug on plain submit.
// Falls back to a slugified version of the text so PokéAPI can still answer.
export function resolveItemSlug(rawQuery, catalog = LOCAL_ITEM_CATALOG) {
  const q = normalizeName(rawQuery)
  if (!q) return null
  const exact = catalog.find((entry) => entry.tokens.includes(q))
  if (exact) return exact.slug
  return q.replace(/ /g, '-')
}

// PokéAPI names array -> { en, de, ja }
function pickNames(list, slug) {
  const find = (code) =>
    list?.find((n) => n?.language?.name === code)?.name || null
  return {
    en: find('en') || formatSlug(slug),
    de: find('de'),
    ja: find('ja') || find('ja-hrkt'),
  }
}

// PokéAPI fills unknown texts with placeholders like "N/A" or "---"
const PLACEHOLDER_TEXT = /^(n\/a|-+|none)$/i

// Cleans line breaks and turns placeholder texts into an empty string
export function cleanItemText(text) {
  const clean = String(text ?? '')
    .replace(/\u00ad\n/g, '')
    .replace(/[\s\u00a0]+/g, ' ')
    .trim()
  return PLACEHOLDER_TEXT.test(clean) ? '' : clean
}

// Latest real flavor text for a language, skipping placeholders
function pickFlavor(entries, codes, field = 'text') {
  const list = Array.isArray(entries) ? entries : []
  for (const code of codes) {
    const hit = list.findLast(
      (f) => f?.language?.name === code && cleanItemText(f[field]),
    )
    if (hit) return cleanItemText(hit[field])
  }
  return ''
}

// Buy price from the newest price entry that has one (PokéAPI has no plain cost field)
function pickCost(data) {
  if (Number(data?.cost) > 0) return Number(data.cost)
  const prices = Array.isArray(data?.prices) ? data.prices : []
  for (let i = prices.length - 1; i >= 0; i--) {
    const price = Number(prices[i]?.purchase_price)
    if (price > 0) return price
  }
  return null
}

const HELD_BY_LIMIT = 8

/**
 * Normalizes a PokéAPI item payload into a language-independent detail object.
 * Missing sprite, cost, flavor text or lists become safe empty values.
 * Held items keep their localized heldItems.json battle text.
 */
export function normalizeItemData(data, slugHint) {
  const slug = data?.name || slugHint || ''
  const local = getLocalItem(slug)
  const apiNames = pickNames(data?.names, slug)
  const names = {
    en: local?.names.en || apiNames.en,
    de: apiNames.de || local?.names.de || null,
    ja: apiNames.ja || local?.names.ja || null,
  }

  const flavorEn = pickFlavor(data?.flavor_text_entries, ['en'])
  const effectEntry = data?.effect_entries?.find(
    (e) => e?.language?.name === 'en',
  )
  const apiEffect =
    cleanItemText(effectEntry?.short_effect) ||
    cleanItemText(effectEntry?.effect)

  // Pokémon holding this item in the wild, deduped and capped with a "+N" rest
  const heldSeen = new Set()
  const heldAll = []
  for (const row of Array.isArray(data?.held_by_pokemon)
    ? data.held_by_pokemon
    : []) {
    const pokeSlug = row?.pokemon?.name
    if (!pokeSlug || heldSeen.has(pokeSlug)) continue
    heldSeen.add(pokeSlug)
    const idMatch = String(row.pokemon.url ?? '').match(/\/(\d+)\/?$/)
    const localSpecies = getEntryBySlug(pokeSlug)
    heldAll.push({
      slug: pokeSlug,
      id: idMatch ? Number(idMatch[1]) : (localSpecies?.id ?? null),
      names: localSpecies?.names ?? {
        en: formatSlug(pokeSlug),
        de: null,
        ja: null,
      },
    })
  }

  return {
    slug,
    names,
    sprite: data?.sprites?.default || null,
    category: data?.category?.name || null,
    cost: pickCost(data),
    flingPower: Number(data?.fling_power) > 0 ? Number(data.fling_power) : null,
    attributes: (Array.isArray(data?.attributes) ? data.attributes : [])
      .map((a) => a?.name)
      .filter(Boolean),
    flavor: {
      en: flavorEn,
      de: pickFlavor(data?.flavor_text_entries, ['de']) || flavorEn,
      ja: pickFlavor(data?.flavor_text_entries, ['ja', 'ja-hrkt']) || flavorEn,
    },
    effect: local?.desc
      ? {
          en: local.desc.en,
          de: local.desc.de || local.desc.en,
          ja: local.desc.ja || local.desc.en,
        }
      : { en: apiEffect, de: apiEffect, ja: apiEffect },
    heldBy: heldAll.slice(0, HELD_BY_LIMIT),
    heldByMore: Math.max(0, heldAll.length - HELD_BY_LIMIT),
    machines: Array.isArray(data?.machines) ? data.machines : [],
    teaches: null,
  }
}

// Latest machine entry of a TM / TR item (PokéAPI lists them oldest first)
export function latestMachineUrl(machines) {
  if (!Array.isArray(machines) || machines.length === 0) return null
  return machines[machines.length - 1]?.machine?.url ?? null
}

// Move payload -> { slug, names, type, desc } for the "Teaches" section
export function normalizeMachineMove(move, slugHint) {
  const slug = move?.name || slugHint || ''
  const local = getMoveNames(slug)
  const apiNames = pickNames(move?.names, slug)
  const effect = move?.effect_entries?.find((e) => e?.language?.name === 'en')
  const effectEn =
    cleanItemText(effect?.short_effect) || cleanItemText(effect?.effect)
  const flavorEn = pickFlavor(move?.flavor_text_entries, ['en'], 'flavor_text')
  return {
    slug,
    names: {
      en: local?.en || apiNames.en,
      de: local?.de || apiNames.de || null,
      ja: local?.ja || apiNames.ja || null,
    },
    type: move?.type?.name || null,
    desc: {
      en: flavorEn || effectEn,
      de:
        pickFlavor(move?.flavor_text_entries, ['de'], 'flavor_text') ||
        flavorEn ||
        effectEn,
      ja:
        pickFlavor(
          move?.flavor_text_entries,
          ['ja-hrkt', 'ja'],
          'flavor_text',
        ) ||
        flavorEn ||
        effectEn,
    },
  }
}

// Machine URL -> taught move, cached; failures are evicted so a retry can work
const machineMoveCache = new Map()

async function fetchJson(url, signal) {
  const res = await trackedFetch(url, { signal })
  if (!res.ok) throw new Error('Fetch ' + res.status)
  return res.json()
}

/**
 * Resolves the move taught by a TM / TR from its machines[] list.
 * Returns null when there is no machine or a request fails (aborts rethrow).
 */
export async function resolveMachineMove(machines, { signal } = {}) {
  const url = latestMachineUrl(machines)
  if (!url) return null
  if (!machineMoveCache.has(url)) {
    machineMoveCache.set(
      url,
      fetchJson(url, signal)
        .then((machine) => {
          if (!machine?.move?.url) return null
          return fetchJson(machine.move.url, signal).then((move) =>
            normalizeMachineMove(move, machine.move.name),
          )
        })
        .catch((err) => {
          machineMoveCache.delete(url)
          if (err.name === 'AbortError') throw err
          return null
        }),
    )
  }
  return machineMoveCache.get(url)
}

// Localized display name of a normalized item
export function getItemName(item, lang) {
  return item?.names?.[lang] || item?.names?.en || formatSlug(item?.slug ?? '')
}

// Full PokéAPI item slug list, fetched once and cached; failures allow a retry
let remoteListPromise = null
export function fetchItemList() {
  if (!remoteListPromise) {
    remoteListPromise = trackedFetch(`${API_BASE}/item?limit=2500`)
      .then((res) => {
        if (!res.ok) throw new Error('Item list ' + res.status)
        return res.json()
      })
      .then((data) =>
        (Array.isArray(data?.results) ? data.results : [])
          .map((r) => r?.name)
          .filter(Boolean),
      )
      .catch(() => {
        remoteListPromise = null
        return []
      })
  }
  return remoteListPromise
}

// Item slug -> normalized detail; failed lookups are evicted so retries work
const detailCache = new Map()

// Loads one item's details (cached). Throws PokeApiError NOT_FOUND / NETWORK_ERROR.
export async function fetchItemDetail(slug, { signal } = {}) {
  const key = String(slug ?? '').trim()
  if (!key) throw new PokeApiError('EMPTY_QUERY')
  if (detailCache.has(key)) return detailCache.get(key)
  let res
  try {
    const apiSlug = getApiItemSlug(key)
    res = await trackedFetch(
      `${API_BASE}/item/${encodeURIComponent(apiSlug)}`,
      {
        signal,
      },
    )
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new PokeApiError('NETWORK_ERROR')
  }
  if (res.status === 404) throw new PokeApiError('NOT_FOUND')
  if (!res.ok) throw new PokeApiError('NETWORK_ERROR')
  const item = normalizeItemData(await res.json(), key)
  // TMs / TRs: look up the move they teach before caching the item
  if (item.machines.length > 0) {
    item.teaches = await resolveMachineMove(item.machines, { signal })
  }
  // Skip caching TMs whose move lookup failed so reopening retries
  if (item.machines.length === 0 || item.teaches) {
    detailCache.set(key, item)
  }
  return item
}
