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
  ['master-ball', 'Master Ball', 'Meisterball', 'マスターボール'],
  ['ultra-ball', 'Ultra Ball', 'Hyperball', 'ハイパーボール'],
  ['great-ball', 'Great Ball', 'Superball', 'スーパーボール'],
  ['poke-ball', 'Poké Ball', 'Pokéball', 'モンスターボール'],
  ['rare-candy', 'Rare Candy', 'Sonderbonbon', 'ふしぎなアメ'],
  ['fire-stone', 'Fire Stone', 'Feuerstein', 'ほのおのいし'],
  ['water-stone', 'Water Stone', 'Wasserstein', 'みずのいし'],
  ['thunder-stone', 'Thunder Stone', 'Donnerstein', 'かみなりのいし'],
  ['leaf-stone', 'Leaf Stone', 'Blattstein', 'リーフのいし'],
  ['moon-stone', 'Moon Stone', 'Mondstein', 'つきのいし'],
  ['sun-stone', 'Sun Stone', 'Sonnenstein', 'たいようのいし'],
  ['dawn-stone', 'Dawn Stone', 'Funkelstein', 'めざめいし'],
  ['dusk-stone', 'Dusk Stone', 'Finsterstein', 'やみのいし'],
  ['shiny-stone', 'Shiny Stone', 'Leuchtstein', 'ひかりのいし'],
  ['ice-stone', 'Ice Stone', 'Eisstein', 'こおりのいし'],
  ['oran-berry', 'Oran Berry', 'Sinelbeere', 'オレンのみ'],
  ['sitrus-berry', 'Sitrus Berry', 'Tsitrubeere', 'オボンのみ'],
  ['lum-berry', 'Lum Berry', 'Prunusbeere', 'ラムのみ'],
  ['potion', 'Potion', 'Trank', 'キズぐすり'],
  ['super-potion', 'Super Potion', 'Supertrank', 'いいキズぐすり'],
  ['hyper-potion', 'Hyper Potion', 'Hypertrank', 'すごいキズぐすり'],
  ['max-potion', 'Max Potion', 'Top-Trank', 'まんたんのくすり'],
  ['full-restore', 'Full Restore', 'Top-Genesung', 'かいふくのくすり'],
  ['revive', 'Revive', 'Beleber', 'げんきのかけら'],
  ['max-revive', 'Max Revive', 'Top-Beleber', 'げんきのかたまり'],
  ['escape-rope', 'Escape Rope', 'Fluchtseil', 'あなぬけのヒモ'],
  ['repel', 'Repel', 'Schutz', 'むしよけスプレー'],
  ['max-repel', 'Max Repel', 'Top-Schutz', 'ゴールドスプレー'],
  ['exp-share', 'Exp. Share', 'EP-Teiler', 'がくしゅうそうち'],
  ['sacred-ash', 'Sacred Ash', 'Zauberasche', 'せいなるはい'],
  ['quick-ball', 'Quick Ball', 'Flottball', 'クイックボール'],
  ['dusk-ball', 'Dusk Ball', 'Finsterball', 'ダークボール'],
  ['premier-ball', 'Premier Ball', 'Premierball', 'プレミアボール'],
  ['luxury-ball', 'Luxury Ball', 'Luxusball', 'ゴージャスボール'],
  ['timer-ball', 'Timer Ball', 'Timerball', 'タイマーボール'],
  ['dive-ball', 'Dive Ball', 'Tauchball', 'ダイブボール'],
  ['net-ball', 'Net Ball', 'Netzball', 'ネットボール'],
  ['repeat-ball', 'Repeat Ball', 'Wiederball', 'リピートボール'],
  ['nest-ball', 'Nest Ball', 'Nestball', 'ネストボール'],
  ['heal-ball', 'Heal Ball', 'Heilball', 'ヒールボール'],
  ['heavy-ball', 'Heavy Ball', 'Schwerball', 'ヘビーボール'],
  ['love-ball', 'Love Ball', 'Sympaball', 'ラブラブボール'],
  ['friend-ball', 'Friend Ball', 'Freundesball', 'フレンドボール'],
  ['lure-ball', 'Lure Ball', 'Köderball', 'ルアーボール'],
  ['moon-ball', 'Moon Ball', 'Mondball', 'ムーンボール'],
  ['fast-ball', 'Fast Ball', 'Turboball', 'スピードボール'],
  ['level-ball', 'Level Ball', 'Levelball', 'レベルボール'],
  ['dream-ball', 'Dream Ball', 'Traumball', 'ドリームボール'],
  ['beast-ball', 'Beast Ball', 'Ultraball', 'ウルトラボール'],
  ['oval-stone', 'Oval Stone', 'Ovaler Stein', 'まんまるいし'],
  ['prism-scale', 'Prism Scale', 'Schönschuppe', 'きれいなウロコ'],
  ['whipped-dream', 'Whipped Dream', 'Sahnehäubchen', 'ホイップポップ'],
  ['sachet', 'Sachet', 'Duftbeutel', 'においぶくろ'],
  ['sweet-apple', 'Sweet Apple', 'Süßer Apfel', 'あまーいりんご'],
  ['tart-apple', 'Tart Apple', 'Saurer Apfel', 'すっぱいりんご'],
  ['syrupy-apple', 'Syrupy Apple', 'Saftiger Apfel', 'みついりりんご'],
  ['cracked-pot', 'Cracked Pot', 'Rissige Kanne', 'われたポット'],
  ['chipped-pot', 'Chipped Pot', 'Löchrige Kanne', 'かけたポット'],
  ['auspicious-armor', 'Auspicious Armor', 'Glorienrüstung', 'イワイノヨロイ'],
  ['malicious-armor', 'Malicious Armor', 'Fluchrüstung', 'ノロイノヨロイ'],
  ['metal-alloy', 'Metal Alloy', 'Legierungsmetall', 'ふくごうきんぞく'],
  ['black-augurite', 'Black Augurite', 'Schwarzaugit', 'くろのきせき'],
  ['peat-block', 'Peat Block', 'Torfblock', 'ピートブロック'],
  ['linking-cord', 'Linking Cord', 'Verbindungsschnur', 'つながりのヒモ'],
  ['metal-coat', 'Metal Coat', 'Metallmantel', 'メタルコート'],
  ['dragon-scale', 'Dragon Scale', 'Drachenschuppe', 'りゅうのウロコ'],
  ['up-grade', 'Upgrade', 'Upgrade', 'アップグレード'],
  ['dubious-disc', 'Dubious Disc', 'Dubiosdisc', 'あやしいパッチ'],
  ['protector', 'Protector', 'Schützer', 'プロテクター'],
  ['electirizer', 'Electirizer', 'Stromisierer', 'エレキブースター'],
  ['magmarizer', 'Magmarizer', 'Magmaisierer', 'マグマブースター'],
  ['razor-claw', 'Razor Claw', 'Scharfklaue', 'するどいツメ'],
  ['razor-fang', 'Razor Fang', 'Scharfzahn', 'するどいキバ'],
  ['reaper-cloth', 'Reaper Cloth', 'Düsterumhang', 'れいかいのぬの'],
  ['deep-sea-tooth', 'Deep Sea Tooth', 'Abysszahn', 'しんかいのキバ'],
  ['deep-sea-scale', 'Deep Sea Scale', 'Abyssschuppe', 'しんかいのウロコ'],
  ['helix-fossil', 'Helix Fossil', 'Helixfossil', 'かいのカセキ'],
  ['dome-fossil', 'Dome Fossil', 'Domfossil', 'こうらのカセキ'],
  ['old-amber', 'Old Amber', 'Altbernstein', 'ひみつのコハク'],
  ['root-fossil', 'Root Fossil', 'Wurzelfossil', 'ねっこのカセキ'],
  ['claw-fossil', 'Claw Fossil', 'Klauenfossil', 'ツメのカセキ'],
  ['skull-fossil', 'Skull Fossil', 'Kopffossil', 'ずがいのカセキ'],
  ['armor-fossil', 'Armor Fossil', 'Panzerfossil', 'たてのカセキ'],
  ['antidote', 'Antidote', 'Gegengift', 'どくけし'],
  ['paralyze-heal', 'Paralyze Heal', 'Para-Heiler', 'まひなおし'],
  ['awakening', 'Awakening', 'Aufwecker', 'ねむけざまし'],
  ['burn-heal', 'Burn Heal', 'Feuerheiler', 'やけどなおし'],
  ['ice-heal', 'Ice Heal', 'Eisheiler', 'こおりなおし'],
  ['full-heal', 'Full Heal', 'Hyperheiler', 'なんでもなおし'],
  ['ether', 'Ether', 'Äther', 'ピーピーエイド'],
  ['max-ether', 'Max Ether', 'Top-Äther', 'ピーピーリカバー'],
  ['elixir', 'Elixir', 'Elixier', 'ピーピーエイダー'],
  ['max-elixir', 'Max Elixir', 'Top-Elixier', 'ピーピーマックス'],
  ['fresh-water', 'Fresh Water', 'Tafelwasser', 'おいしいみず'],
  ['soda-pop', 'Soda Pop', 'Sprudel', 'サイコソーダ'],
  ['lemonade', 'Lemonade', 'Limonade', 'ミックスオレ'],
  ['moomoo-milk', 'Moomoo Milk', 'Kuhmuh-Milch', 'モーモーミルク'],
  ['pp-up', 'PP Up', 'AP-Plus', 'ポイントアップ'],
  ['pp-max', 'PP Max', 'AP-Top', 'ポイントマックス'],
  ['hp-up', 'HP Up', 'KP-Plus', 'マックスアップ'],
  ['protein', 'Protein', 'Protein', 'タウリン'],
  ['iron', 'Iron', 'Eisen', 'ブロムヘキシン'],
  ['calcium', 'Calcium', 'Kalzium', 'リゾチウム'],
  ['zinc', 'Zinc', 'Zink', 'キトサン'],
  ['carbos', 'Carbos', 'Carbon', 'インドメタシン'],
  [
    'ability-capsule',
    'Ability Capsule',
    'Fähigkeiten-Kapsel',
    'とくせいカプセル',
  ],
  ['ability-patch', 'Ability Patch', 'Fähigkeiten-Pflaster', 'とくせいパッチ'],
  ['bottle-cap', 'Bottle Cap', 'Silberkronkorken', 'ぎんのおうかん'],
  ['gold-bottle-cap', 'Gold Bottle Cap', 'Goldkronkorken', 'きんのおうかん'],
  ['exp-candy-xl', 'Exp. Candy XL', 'EP-Bonbon XL', 'けいけんアメＸＬ'],
  // Gen 8 / 9 evolution items
  ['galarica-cuff', 'Galarica Cuff', 'Galarnuss-Reif', 'ガラナツブレス'],
  ['galarica-wreath', 'Galarica Wreath', 'Galarnuss-Kranz', 'ガラナツリース'],
  [
    'unremarkable-teacup',
    'Unremarkable Teacup',
    'Simple Teeschale',
    'ボンサクのちゃわん',
  ],
  [
    'masterpiece-teacup',
    'Masterpiece Teacup',
    'Edle Teeschale',
    'ケッサクのちゃわん',
  ],
  [
    'scroll-of-darkness',
    'Scroll of Darkness',
    'Unlicht-Schriftrolle',
    'あくのかけじく',
  ],
  [
    'scroll-of-waters',
    'Scroll of Waters',
    'Wasser-Schriftrolle',
    'みずのかけじく',
  ],
  ['leaders-crest', 'Leader’s Crest', 'Anführersymbol', 'かしらのしるし'],
  // Evolution method, not a real bag item (see LOCAL_DETAILS)
  ['link-trade', 'Link Trade', 'Tausch', '通信交換'],
]

// Extra search words for entries whose common nicknames differ from their names
const SEARCH_ALIASES = {
  'link-trade': ['trade', 'swap', 'link cable', 'tauschhandel', 'linkkabel'],
}

/*
 * Local-only entries that PokéAPI doesn't serve as items, plus local
 * description overrides. "mechanic" marks an evolution method rather than a bag item.
 */
const LOCAL_DETAILS = {
  // PokéAPI mistakenly stores Unremarkable Teacup's JA name on Masterpiece Teacup
  'masterpiece-teacup': {
    names: { ja: 'ケッサクのちゃわん' },
  },
  'linking-cord': {
    flavor: {
      en: 'A mysterious cord from Pokémon Legends: Arceus. It evolves Kadabra, Machoke, Graveler and Haunter on its own, without a trade.',
      de: 'Eine geheimnisvolle Schnur aus Pokémon-Legenden: Arceus. Sie entwickelt Kadabra, Maschock, Georok und Alpollo von allein, ganz ohne Tausch.',
      ja: '『Pokémon LEGENDS アルセウス』の不思議なヒモ。ユンゲラー・ゴーリキー・ゴローン・ゴーストを、通信交換なしでひとりで進化させる。',
    },
  },
  'link-trade': {
    mechanic: true,
    flavor: {
      en: 'An evolution method, not a bag item. Trading with another player, wirelessly or online, replaces the old Link Cable. It evolves Pokémon that evolve by trading, both on their own and while holding a trade item.',
      de: 'Eine Entwicklungsmethode, kein Item aus der Tasche. Der Tausch mit anderen Spielern, drahtlos oder online, ersetzt das frühere Linkkabel. So entwickeln sich Pokémon, die sich durch Tausch entwickeln – allein oder mit einem Tausch-Item.',
      ja: 'バッグのどうぐではなく、進化の方法。ほかのプレイヤーとの通信交換（無線・オンライン）は、昔の「リンクケーブル」のかわりになる。通信交換で進化するポケモンと、どうぐを持たせて交換すると進化するポケモンの両方に使える。',
    },
  },
}

// Local catalog keyed by slug: held items first (they carry localized battle text)
const LOCAL_ITEMS = new Map()
for (const item of Object.values(heldItems)) {
  LOCAL_ITEMS.set(item.slug, {
    slug: item.slug,
    names: { ...item.names },
    desc: { ...item.desc },
  })
}
for (const [slug, en, de, ja] of CURATED_ITEMS) {
  if (!LOCAL_ITEMS.has(slug))
    LOCAL_ITEMS.set(slug, { slug, names: { en, de, ja }, desc: null })
}

// Curated slugs (held + iconic items) in catalog order.
// Random and Previous / Next only walk this list, never the 2,000+ remote items.
export function getCuratedCatalog() {
  return [...LOCAL_ITEMS.keys()]
}

// Previous (-1) / next (+1) curated slug, wrapping at both ends.
// Items outside the list (e.g. a searched TM) start at the first or last entry.
export function getAdjacentItemSlug(currentSlug, delta) {
  const list = getCuratedCatalog()
  if (list.length === 0) return null
  const idx = list.indexOf(currentSlug)
  if (idx === -1) return delta < 0 ? list[list.length - 1] : list[0]
  return list[(idx + delta + list.length) % list.length]
}

// Random curated slug that differs from the current one
export function getRandomItemSlug(currentSlug, rng = Math.random) {
  const list = getCuratedCatalog()
  const pool =
    list.length > 1 ? list.filter((slug) => slug !== currentSlug) : list
  if (pool.length === 0) return null
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
}

// Weather rocks use unhyphenated slugs whose PokéAPI sprites 404
const NO_SPRITE_SLUGS = new Set([
  'damprock',
  'heatrock',
  'smoothrock',
  'icyrock',
])

// `count` distinct random curated slugs for the closed Itemdex quick picks
export function getRandomQuickPicks(count = 6, rng = Math.random) {
  const pool = getCuratedCatalog().filter((slug) => !NO_SPRITE_SLUGS.has(slug))
  // Partial Fisher–Yates shuffle, then take the first `count`
  for (let i = 0; i < Math.min(count, pool.length); i++) {
    const j = i + Math.floor(rng() * (pool.length - i))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count)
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
  const tokens = [
    slug,
    safeNames.en,
    safeNames.de,
    safeNames.ja,
    ...(SEARCH_ALIASES[slug] ?? []),
  ]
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
    ja:
      LOCAL_DETAILS[slug]?.names?.ja || apiNames.ja || local?.names.ja || null,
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
    heldBy: heldAll,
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

// Builds a detail object for a local-only entry without calling PokéAPI
function localDetail(slug, local) {
  const names = getLocalItem(slug)?.names ?? {
    en: formatSlug(slug),
    de: null,
    ja: null,
  }
  return {
    slug,
    names: { ...names },
    sprite: null,
    category: null,
    isMechanic: Boolean(local.mechanic),
    cost: null,
    flingPower: null,
    attributes: [],
    flavor: { ...local.flavor },
    effect: { en: '', de: '', ja: '' },
    heldBy: [],
    machines: [],
    teaches: null,
  }
}

// Loads one item's details (cached). Throws PokeApiError NOT_FOUND / NETWORK_ERROR.
export async function fetchItemDetail(slug, { signal } = {}) {
  const key = String(slug ?? '').trim()
  if (!key) throw new PokeApiError('EMPTY_QUERY')
  if (detailCache.has(key)) return detailCache.get(key)
  // Local-only entries (Link Trade) never hit the network
  if (LOCAL_DETAILS[key]?.mechanic) return localDetail(key, LOCAL_DETAILS[key])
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
  // Local description override (e.g. Linking Cord explains its solo trade evolutions)
  if (LOCAL_DETAILS[key]?.flavor) item.flavor = { ...LOCAL_DETAILS[key].flavor }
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
