import pokemonIndex from '../data/pokemonIndex.json'
import { normalizeName } from './nameSearch'

/*
 * Pokémon type / ability filter.
 * The compact index (src/data/pokemonFilterIndex.json, built from PokéAPI) lists
 * every species and form in pokemonIndex.json in the same order, so each row
 * lines up with ENTRIES below: [spriteId, type1, type2 (-1 = none), ...abilityIds].
 * Type numbers follow PokéAPI type ids minus 1.
 */

export const FILTER_PAGE_SIZE = 12

export const TYPE_SLUGS = [
  'normal',
  'fighting',
  'flying',
  'poison',
  'ground',
  'rock',
  'bug',
  'ghost',
  'steel',
  'fire',
  'water',
  'grass',
  'electric',
  'psychic',
  'ice',
  'dragon',
  'dark',
  'fairy',
]

// Species first, then its forms, matching the row order of the filter index
const ENTRIES = []
for (const species of pokemonIndex) {
  const base = { en: species.en, de: species.de, ja: species.ja }
  ENTRIES.push({ slug: species.slug, id: species.id, names: base })
  for (const form of species.forms ?? []) {
    ENTRIES.push({
      slug: form.slug,
      id: species.id,
      names: { en: form.en, de: form.de, ja: form.ja },
    })
  }
}

export const FILTER_ENTRY_COUNT = ENTRIES.length

// Turns the compact JSON into { pokemon: [...], abilities: [...] } for filtering
export function decodeFilterIndex(data) {
  const abilities = data.abilities.map(([slug, en, de, ja], index) => ({
    index,
    slug,
    names: { en, de, ja },
  }))
  const pokemon = data.rows.map((row, i) => ({
    ...ENTRIES[i],
    spriteId: row[0],
    types: [row[1], row[2]].filter((n) => n >= 0).map((n) => TYPE_SLUGS[n]),
    abilities: row.slice(3),
  }))
  return { pokemon, abilities }
}

/**
 * Order-independent type match:
 * - one type (in either slot) matches it as primary or secondary type
 * - two different types match both, in either order
 * - the same type in both slots counts as a single-type filter
 * An ability narrows the result further (intersection).
 */
export function filterPokemon(pokemon, { type1, type2, ability } = {}) {
  const wanted = [...new Set([type1, type2].filter(Boolean))]
  return pokemon.filter((mon) => {
    if (!wanted.every((type) => mon.types.includes(type))) return false
    if (ability != null && !mon.abilities.includes(ability)) return false
    return true
  })
}

// Page slice with the page clamped to 1..totalPages (at least one page)
export function paginateFilter(list, page, size = FILTER_PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(list.length / size))
  const current = Math.min(Math.max(1, Math.floor(page) || 1), totalPages)
  const start = (current - 1) * size
  return {
    page: current,
    totalPages,
    items: list.slice(start, start + size),
  }
}

// Abilities whose EN, DE or JA name (or slug) contains the query,
// ignoring case, accents and dakuten. Active-language prefix matches come first.
export function searchAbilities(abilities, query, lang = 'en', limit = 8) {
  const q = normalizeName(query)
  if (!q) return abilities.slice(0, limit)
  const compact = q.replace(/ /g, '')
  const hits = []
  for (const ability of abilities) {
    const names = [
      ability.slug,
      ability.names.en,
      ability.names.de,
      ability.names.ja,
    ]
    const matched = names.some((name) => {
      const n = normalizeName(name)
      return n.includes(q) || n.replace(/ /g, '').includes(compact)
    })
    if (!matched) continue
    const local = normalizeName(ability.names[lang] || ability.names.en)
    hits.push({ ability, prefix: local.startsWith(q) ? 0 : 1 })
  }
  hits.sort(
    (a, b) =>
      a.prefix - b.prefix ||
      (a.ability.names[lang] || '').localeCompare(b.ability.names[lang] || ''),
  )
  return hits.slice(0, limit).map((h) => h.ability)
}

// Finds an ability by its PokéAPI slug (used by the ability badges on cards)
export function findAbilityBySlug(abilities, slug) {
  return abilities.find((a) => a.slug === slug) ?? null
}

// Loaded once on first use (Filter button or ability badge) and shared afterwards
let indexPromise = null
export function loadFilterIndex() {
  indexPromise ??= import('../data/pokemonFilterIndex.json').then(
    (mod) => decodeFilterIndex(mod.default),
    (err) => {
      indexPromise = null
      throw err
    },
  )
  return indexPromise
}
