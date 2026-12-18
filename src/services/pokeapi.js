const API_BASE = 'https://pokeapi.co/api/v2'

// Error codes mapped to localized messages in src/i18n/translations.js
export class PokeApiError extends Error {
  constructor(code) {
    super(code)
    this.name = 'PokeApiError'
    this.code = code
  }
}

/**
 * Turns user input like "  Mr  Mime " or "#25" into a PokéAPI slug ("mr-mime", "25").
 */
export function normalizeQuery(raw) {
  const query = raw
    .trim()
    .replace(/^#/, '')
    // Drop punctuation people type in names ("Mr. Mime", "Farfetch'd"); no PokéAPI slug uses it
    .replace(/[.'’:]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')

  // PokéAPI only accepts plain numbers, so "025" becomes "25"
  return /^\d+$/.test(query) ? String(Number(query)) : query
}

/**
 * Turns API hyphenated slugs like "solar-power" into "Solar Power".
 */
export function formatSlug(slug) {
  return slug
    .split('-')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ')
}

/**
 * Picks official EN / DE / JA names from a PokéAPI species response.
 * Falls back cleanly to the formatted base slug if any language is missing.
 */
function extractLocalizedNames(speciesData, fallbackSlug) {
  const fallback = formatSlug(fallbackSlug)
  const names = { en: fallback, de: fallback, ja: fallback }

  if (!Array.isArray(speciesData?.names)) return names

  const byLang = new Map(
    speciesData.names.map((entry) => [entry.language?.name, entry.name]),
  )

  if (byLang.has('en')) names.en = byLang.get('en')
  if (byLang.has('de')) names.de = byLang.get('de')
  // PokéAPI lists Japanese under 'ja' (kanji/kana) and 'ja-Hrkt' (kana only)
  if (byLang.has('ja')) {
    names.ja = byLang.get('ja')
  } else if (byLang.has('ja-Hrkt')) {
    names.ja = byLang.get('ja-Hrkt')
  }

  return names
}

/**
 * Fetches a Pokémon by name or Pokédex number, then fetches its species entry
 * for official localized names. If the species call fails, the card still works
 * using the base name.
 */
export async function fetchPokemon(rawQuery, { signal } = {}) {
  const query = normalizeQuery(rawQuery)
  if (!query) {
    throw new PokeApiError('EMPTY_QUERY')
  }

  let response
  try {
    response = await fetch(`${API_BASE}/pokemon/${encodeURIComponent(query)}`, {
      signal,
    })
  } catch (err) {
    if (err.name === 'AbortError') throw err
    throw new PokeApiError('NETWORK_ERROR')
  }

  if (response.status === 404) {
    throw new PokeApiError('NOT_FOUND')
  }
  if (!response.ok) {
    throw new PokeApiError('NETWORK_ERROR')
  }

  const data = await response.json()

  // Fetch localized species names without blocking the card if species fails
  let speciesData = null
  try {
    const speciesUrl =
      data.species?.url || `${API_BASE}/pokemon-species/${data.id}`
    const speciesResponse = await fetch(speciesUrl, { signal })
    if (speciesResponse.ok) {
      speciesData = await speciesResponse.json()
    }
  } catch (err) {
    if (err.name === 'AbortError') throw err
    // Graceful fallback: keep base slug name
  }

  const artwork = data.sprites?.other?.['official-artwork']

  return {
    id: data.id,
    slug: data.name,
    names: extractLocalizedNames(speciesData, data.name),
    types: data.types.map((entry) => entry.type.name),
    sprites: {
      front: data.sprites?.front_default ?? null,
      back: data.sprites?.back_default ?? null,
      frontShiny: data.sprites?.front_shiny ?? null,
      backShiny: data.sprites?.back_shiny ?? null,
      artwork: artwork?.front_default ?? null,
      artworkShiny: artwork?.front_shiny ?? null,
    },
    stats: data.stats.map((entry) => ({
      key: entry.stat.name,
      value: entry.base_stat,
    })),
    abilities: data.abilities.map((entry) => ({
      slug: entry.ability.name,
      label: formatSlug(entry.ability.name),
      isHidden: entry.is_hidden,
    })),
  }
}
