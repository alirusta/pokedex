import heldItems from '../data/heldItems.json'
import { isMachineSlug } from '../data/strategicItems'
import { getMoveNames, normalizeName } from './nameSearch'
import { getEntryBySlug } from './pokemonSearch'
import { PokeApiError, formatSlug } from './pokeapi'
import { trackedFetch } from './rotomActivity'

/*
 * Itemdex: item search and details for the Items mode of the Pokédex tab.
 * The full 8-category catalog (src/data/itemCatalogData.js) loads lazily when
 * Items mode or Categories opens, keeping the main bundle lean.
 * Other PokéAPI items stay searchable once the full item list is loaded.
 */

const API_BASE = 'https://pokeapi.co/api/v2'

// PokéAPI names these differently from our local slugs (Z-Crystals, weather rocks)
const API_SLUG_ALIASES = {
  'ultranecrozium-z': 'ultranecrozium-z--held',
  damprock: 'damp-rock',
  heatrock: 'heat-rock',
  smoothrock: 'smooth-rock',
  icyrock: 'icy-rock',
}

const LOCAL_SLUG_ALIASES = Object.fromEntries(
  Object.entries(API_SLUG_ALIASES).map(([local, api]) => [api, local]),
)

// Returns the PokéAPI endpoint & sprite slug for a local item slug
export function getApiItemSlug(slug) {
  if (API_SLUG_ALIASES[slug]) return API_SLUG_ALIASES[slug]
  if (slug.endsWith('ium-z')) return slug + '--held'
  return slug
}

// Normalizes a PokéAPI item slug (e.g. normalium-z--held) back to our local slug
function toLocalItemSlug(slug) {
  const clean = String(slug ?? '').trim()
  if (LOCAL_SLUG_ALIASES[clean]) return LOCAL_SLUG_ALIASES[clean]
  if (clean.endsWith('ium-z--held')) return clean.slice(0, -'--held'.length)
  return clean
}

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

// Team Lab held items are already in the bundle; full 8-category catalog loads lazily
const HELD_BY_SLUG = new Map(
  Object.values(heldItems).map((item) => [item.slug, item]),
)
const LOCAL_ITEMS = new Map()
const ITEM_CATEGORY = new Map()
let catalogLoaded = false
let catalogPromise = null

function seedHeldItems() {
  for (const item of HELD_BY_SLUG.values()) {
    if (!LOCAL_ITEMS.has(item.slug))
      LOCAL_ITEMS.set(item.slug, {
        slug: item.slug,
        names: { ...item.names },
        desc: { ...item.desc },
      })
  }
}
seedHeldItems()

export function isItemCatalogLoaded() {
  return catalogLoaded
}

// Loads the full 8-category catalog chunk once; failures allow a retry
export function loadItemCatalog() {
  if (catalogLoaded) return Promise.resolve(LOCAL_ITEM_CATALOG)
  if (!catalogPromise) {
    catalogPromise = import('../data/itemCatalogData.js')
      .then((mod) => {
        LOCAL_ITEMS.clear()
        ITEM_CATEGORY.clear()
        for (const [slug, category, en, de, ja] of mod.CATALOG_ITEMS) {
          const held = HELD_BY_SLUG.get(slug)
          LOCAL_ITEMS.set(slug, {
            slug,
            names: held ? { ...held.names } : { en, de, ja },
            desc: held ? { ...held.desc } : null,
          })
          ITEM_CATEGORY.set(slug, category)
        }
        seedHeldItems()
        LOCAL_ENTRIES.length = 0
        let idx = 0
        for (const item of LOCAL_ITEMS.values()) {
          LOCAL_ENTRIES.push(toEntry(item.slug, item.names, idx++))
        }
        LOCAL_ITEM_CATALOG.length = 0
        LOCAL_ITEM_CATALOG.push(...LOCAL_ENTRIES)
        catalogLoaded = true
        return LOCAL_ITEM_CATALOG
      })
      .catch((err) => {
        catalogPromise = null
        throw err
      })
  }
  return catalogPromise
}

// Strategic slugs in catalog order.
// Random and Previous / Next only walk this list, never the 2,000+ remote items.
export function getCuratedCatalog() {
  return [...ITEM_CATEGORY.keys()]
}

// Primary category of a strategic item, or null
export function getItemCategory(slug) {
  return ITEM_CATEGORY.get(slug) ?? null
}

// Strategic slugs in one category ('all' = the whole strategic catalog)
export function getItemsByCategory(category = 'all') {
  const all = getCuratedCatalog()
  return category === 'all'
    ? all
    : all.filter((slug) => ITEM_CATEGORY.get(slug) === category)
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

const ITEM_SPRITE_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/'

// Official PokéAPI sprite URL for a local item slug (TMs/HMs use disc sprites)
export function itemSpriteUrl(slug) {
  if (/^tm\d+$/.test(slug)) return ITEM_SPRITE_BASE + 'tm-normal.png'
  if (/^hm\d+$/.test(slug)) return ITEM_SPRITE_BASE + 'hm-normal.png'
  return ITEM_SPRITE_BASE + getApiItemSlug(slug) + '.png'
}

// Strategic items without a PokéAPI sprite file; the UI shows a category icon instead
const NO_ITEM_SPRITE = new Set(['link-trade'])
export function hasItemSprite(slug) {
  return !NO_ITEM_SPRITE.has(slug)
}

// Page 'page' (1-based, clamped) of a list, 'size' entries per page
// Wide desktop (>= 1024px): 5x4 item tiles
export const ITEM_PAGE_SIZE_WIDE = 20

export function paginateItems(list, page, size = 12) {
  const totalPages = Math.max(1, Math.ceil(list.length / size))
  const current = Math.min(Math.max(1, Math.floor(page) || 1), totalPages)
  const start = (current - 1) * size
  return {
    page: current,
    totalPages,
    items: list.slice(start, start + size),
  }
}

// Effect descriptions load lazily, only when an item card is opened
let strategicTextPromise = null
function loadStrategicText() {
  strategicTextPromise ??= import('../data/strategicItemText.js')
    .then((mod) => mod.STRATEGIC_ITEM_TEXT)
    .catch(() => {
      strategicTextPromise = null
      return {}
    })
  return strategicTextPromise
}

// Concise localized descriptions for TMs and HMs (the taught move is shown above)
const TM_TEXT = {
  en: 'A Technical Machine that teaches a Pokémon a specific move.',
  de: 'Eine Technische Maschine, die einem Pokémon eine bestimmte Attacke beibringt.',
  ja: 'ポケモンに特定のわざを覚えさせるわざマシン。',
}
const HM_TEXT = {
  en: 'A Hidden Machine that teaches a Pokémon a move useful in battle and the field.',
  de: 'Eine Versteckte Maschine, die einem Pokémon eine Attacke für Kampf und Feld beibringt.',
  ja: 'バトルでもフィールドでも役立つわざを覚えさせるひでんマシン。',
}

export function getMachineDesc(slug) {
  if (/^tm\d+$/.test(slug)) return TM_TEXT
  if (/^hm\d+$/.test(slug)) return HM_TEXT
  return null
}

// Catalog items show our concise effect text (EN / DE / JA) instead of PokéAPI flavor text
async function applyStrategicText(slug, item) {
  if (!ITEM_CATEGORY.has(slug)) return
  const local = getLocalItem(slug)?.desc
  const text =
    local ?? getMachineDesc(slug) ?? (await loadStrategicText())[slug]
  if (!text) return
  item.flavor = {
    en: text.en,
    de: text.de || text.en,
    ja: text.ja || text.en,
  }
  // Drop PokéAPI's English-only effect so it doesn't repeat the description
  item.effect = { ...item.flavor }
}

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
  const key = toLocalItemSlug(slug)
  if (!key) throw new PokeApiError('EMPTY_QUERY')
  if (detailCache.has(key)) return detailCache.get(key)
  // Ensure catalog names/categories are loaded for direct item URLs too
  if (!catalogLoaded) {
    try {
      await loadItemCatalog()
    } catch {
      // Continue with PokéAPI data even if the optional local catalog chunk failed
    }
  }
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
  else await applyStrategicText(key, item)
  // Items without a PokéAPI sprite (or TMs/HMs) use our verified official sprite URL
  if ((!item.sprite || isMachineSlug(key)) && ITEM_CATEGORY.has(key))
    item.sprite = itemSpriteUrl(key)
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
