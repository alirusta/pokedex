import heldItems from '../data/heldItems.json'
import { normalizeName } from './nameSearch'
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
  if (!LOCAL_ITEMS.has(slug)) {
    LOCAL_ITEMS.set(slug, { slug, names: { en, de, ja }, desc: null })
  }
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

// Latest flavor text for a language, cleaned of line breaks and form feeds
function pickFlavor(entries, codes) {
  const list = Array.isArray(entries) ? entries : []
  for (const code of codes) {
    const hit = list.findLast((f) => f?.language?.name === code && f.text)
    if (hit) {
      return hit.text
        .replace(/\u00ad\n/g, '')
        .replace(/[\s\u00a0]+/g, ' ')
        .trim()
    }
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
  const apiEffect = (effectEntry?.short_effect || effectEntry?.effect || '')
    .replace(/\s+/g, ' ')
    .trim()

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
  }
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
    res = await trackedFetch(`${API_BASE}/item/${encodeURIComponent(key)}`, {
      signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new PokeApiError('NETWORK_ERROR')
  }
  if (res.status === 404) throw new PokeApiError('NOT_FOUND')
  if (!res.ok) throw new PokeApiError('NETWORK_ERROR')
  const item = normalizeItemData(await res.json(), key)
  detailCache.set(key, item)
  return item
}
