import moveNames from '../data/moveNames.json'
import heldItems from '../data/heldItems.json'

/*
 * Static EN / DE / JA names for every move (src/data/moveNames.json, from PokéAPI)
 * and for every held item offered in Team Lab (src/data/heldItems.json, names from
 * PokéAPI plus short effect descriptions). Lets search match any language instantly,
 * without waiting for per-move PokéAPI detail requests.
 */

// Forgiving normalization: case, fullwidth letters, accents/dakuten, apostrophes and hyphens
export function normalizeName(text) {
  return String(text ?? '')
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/['’.,]/g, '')
    .replace(/[-‐‑–—_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// True when the query appears in any candidate, also ignoring spaces ("shadowball")
function matchesAny(query, candidates) {
  const q = normalizeName(query)
  if (!q) return true
  const compactQ = q.replace(/ /g, '')
  return candidates.some((c) => {
    const n = normalizeName(c)
    return n.includes(q) || n.replace(/ /g, '').includes(compactQ)
  })
}

// Localized names of a move as { en, de, ja }, or null for unknown slugs
export function getMoveNames(slug) {
  const row = moveNames[slug]
  return row ? { en: row[0], de: row[1], ja: row[2] } : null
}

// Display name of a move in the active language, falling back to English / the slug label
export function getMoveDisplayName(slug, lang, fallback) {
  const names = getMoveNames(slug)
  return names?.[lang] || names?.en || fallback || slug
}

// True when a move matches the query by slug or by its EN, DE or JA name
export function moveMatchesQuery(move, query) {
  const names = getMoveNames(move.slug)
  return matchesAny(query, [
    move.slug,
    move.label,
    names?.en,
    names?.de,
    names?.ja,
  ])
}

// Held items keyed by normalized English name, slug and localized names
const ITEM_LOOKUP = new Map()
for (const [en, item] of Object.entries(heldItems)) {
  const entry = { ...item, names: { ...item.names, en } }
  for (const key of [en, item.slug, item.names.de, item.names.ja]) {
    if (key) ITEM_LOOKUP.set(normalizeName(key), entry)
  }
}

// Known held item for a stored item string (English name, slug or localized name), else null
export function findHeldItem(value) {
  const key = normalizeName(value)
  return key ? (ITEM_LOOKUP.get(key) ?? null) : null
}

// Localized name of a stored held item; custom / unknown items are shown as typed
export function getHeldItemName(value, lang) {
  const item = findHeldItem(value)
  return item ? item.names[lang] || item.names.en : String(value ?? '')
}

// Localized effect description of a stored held item, or '' when unknown
export function getHeldItemDesc(value, lang) {
  const item = findHeldItem(value)
  return item ? item.desc[lang] || item.desc.en : ''
}

// True when a held item (English name) matches the query by any language name or slug
export function heldItemMatchesQuery(name, query) {
  const item = findHeldItem(name)
  return matchesAny(query, [
    name,
    item?.slug,
    item?.names.en,
    item?.names.de,
    item?.names.ja,
  ])
}
