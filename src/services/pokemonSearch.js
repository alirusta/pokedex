import pokemonIndex from '../data/pokemonIndex.json'

/*
 * Static EN / DE / JA autocomplete index (src/data/pokemonIndex.json).
 * Generated once from PokéAPI GraphQL (https://graphql.pokeapi.co/v1beta2)
 * covering all species and non-default varieties.
 * Each species entry has: { id, slug, en, de, ja, forms?: [{ slug, en, de, ja }] }.
 */

// Iconic favorites boosted to the top of each match group (e.g. "P" -> Pikachu first)
const POPULAR_IDS = [
  25, // Pikachu
  6, // Charizard
  133, // Eevee
  150, // Mewtwo
  94, // Gengar
  448, // Lucario
  1, // Bulbasaur
  4, // Charmander
  7, // Squirtle
  143, // Snorlax
  384, // Rayquaza
  658, // Greninja
  197, // Umbreon
  282, // Gardevoir
  149, // Dragonite
  151, // Mew
  130, // Gyarados
  39, // Jigglypuff
  249, // Lugia
  445, // Garchomp
  9, // Blastoise
  3, // Venusaur
  59, // Arcanine
  479, // Rotom
]

const POPULAR_RANK = new Map(POPULAR_IDS.map((id, idx) => [id, idx]))

// Normalize strings for forgiving matching across EN, DE, and JA
// (NFKC turns fullwidth Japanese letters like "Ｘ" into "x")
function normalizeSearchText(text) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[#.'’:-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Flatten species + special forms once at module load for instant lookups
const SEARCH_ENTRIES = []
const SPECIES_BY_ID = new Map()

for (const species of pokemonIndex) {
  const idStr = String(species.id)
  const paddedId = idStr.padStart(3, '0')
  const baseTokens = [species.en, species.de, species.ja, species.slug].map(
    normalizeSearchText,
  )

  const baseNames = { en: species.en, de: species.de, ja: species.ja }
  SPECIES_BY_ID.set(species.id, {
    id: species.id,
    slug: species.slug,
    names: baseNames,
  })

  SEARCH_ENTRIES.push({
    id: species.id,
    idStr,
    paddedId,
    slug: species.slug,
    isForm: false,
    names: baseNames,
    tokens: baseTokens,
    popularRank: POPULAR_RANK.get(species.id) ?? Infinity,
  })

  if (Array.isArray(species.forms)) {
    for (const form of species.forms) {
      const formTokens = [form.en, form.de, form.ja, form.slug].map(
        normalizeSearchText,
      )
      SEARCH_ENTRIES.push({
        id: species.id,
        idStr,
        paddedId,
        slug: form.slug,
        isForm: true,
        names: { en: form.en, de: form.de, ja: form.ja },
        tokens: formTokens,
        // Keep base species ahead of costume/special forms on broad single-letter queries
        popularRank: Infinity,
      })
    }
  }
}

// Best match quality of a query against a list of names: 0 = exact, 1 = starts-with, 2 = contains, -1 = none
function scoreTokens(tokens, normQuery) {
  let best = -1
  for (const token of tokens) {
    if (!token) continue
    if (token === normQuery) return 0
    if (token.startsWith(normQuery)) {
      best = 1
    } else if (token.includes(normQuery) && best === -1) {
      best = 2
    }
  }
  return best
}

// Score an entry, keeping active-language matches apart from matches in other languages.
// Returns { tier, crossLang } or null when nothing matches.
function scoreEntry(entry, normQuery, numericQuery, lang) {
  // Pokédex numbers are language-neutral, so they count as active-language matches
  if (numericQuery && !entry.isForm) {
    if (entry.idStr === numericQuery) return { tier: 0, crossLang: false }
    if (
      entry.idStr.startsWith(numericQuery) ||
      entry.paddedId.startsWith(numericQuery)
    ) {
      return { tier: 1, crossLang: false }
    }
  }

  // The active language's name; API slugs are English, so they count for English too
  const activeTokens = [
    normalizeSearchText(entry.names[lang] || entry.names.en),
  ]
  if (lang === 'en') activeTokens.push(normalizeSearchText(entry.slug))
  const activeTier = scoreTokens(activeTokens, normQuery)
  if (activeTier !== -1) return { tier: activeTier, crossLang: false }

  // Names in the other languages (plus the slug outside English) still match,
  // e.g. "Glurak" typed while the UI is English, but rank after active-language matches
  const otherTokens = entry.tokens.filter(
    (token) => !activeTokens.includes(token),
  )
  const otherTier = scoreTokens(otherTokens, normQuery)
  return otherTier === -1 ? null : { tier: otherTier, crossLang: true }
}

/**
 * Searches the static EN / DE / JA index and returns ranked suggestions.
 * Ranking: matches in the active language first (exact -> starts-with -> contains),
 * then matches in other languages, and within each group base species before forms,
 * then the popularity boost, then Pokédex ID.
 */
export function searchPokemonIndex(
  rawQuery,
  lang = 'en',
  { limit = 10, filter = null } = {},
) {
  const normQuery = normalizeSearchText(rawQuery)
  if (!normQuery) return []

  const cleanedDigits = rawQuery.trim().replace(/^#/, '')
  const numericQuery = /^\d+$/.test(cleanedDigits)
    ? String(Number(cleanedDigits))
    : null

  const matches = []
  for (const entry of SEARCH_ENTRIES) {
    if (filter && !filter(entry)) continue
    const score = scoreEntry(entry, normQuery, numericQuery, lang)
    if (score) {
      matches.push({ entry, ...score })
    }
  }

  matches.sort((a, b) => {
    if (a.crossLang !== b.crossLang) return a.crossLang ? 1 : -1
    if (a.tier !== b.tier) return a.tier - b.tier
    if (a.entry.isForm !== b.entry.isForm) return a.entry.isForm ? 1 : -1
    if (a.entry.popularRank !== b.entry.popularRank) {
      return a.entry.popularRank - b.entry.popularRank
    }
    if (a.entry.id !== b.entry.id) return a.entry.id - b.entry.id
    return a.entry.slug.localeCompare(b.entry.slug)
  })

  return matches.slice(0, limit).map(({ entry }) => ({
    id: entry.id,
    slug: entry.slug,
    isForm: entry.isForm,
    names: entry.names,
  }))
}

/**
 * Resolves a localized EN / DE / JA name or form name (e.g. "Glurak", "ピカチュウ",
 * "Mega Charizard X") directly to its PokéAPI slug on plain form submit.
 */
export function resolveLocalSlug(rawQuery) {
  const normQuery = normalizeSearchText(rawQuery)
  if (!normQuery) return null

  const exact = SEARCH_ENTRIES.find((entry) => entry.tokens.includes(normQuery))
  return exact ? exact.slug : null
}

/**
 * Looks up a species' localized EN / DE / JA names from the bundled index by National Dex ID.
 * Used by evolution chains so we need zero extra /pokemon-species requests.
 */
export function getSpeciesById(id) {
  return SPECIES_BY_ID.get(Number(id)) ?? null
}

/**
 * Finds a species or form entry by its PokéAPI slug (used by Team Lab and favorites).
 */
export function getEntryBySlug(slug) {
  const entry = SEARCH_ENTRIES.find((e) => e.slug === slug)
  return entry
    ? {
        id: entry.id,
        slug: entry.slug,
        isForm: entry.isForm,
        names: entry.names,
      }
    : null
}

/**
 * Returns top popular base-species Pokémon for the empty state of the Team Lab picker.
 */
export function getPopularPokemon(limit = 18, filter = null) {
  return SEARCH_ENTRIES.filter(
    (entry) => !entry.isForm && (!filter || filter(entry)),
  )
    .sort((a, b) => a.popularRank - b.popularRank || a.id - b.id)
    .slice(0, limit)
    .map((entry) => ({
      id: entry.id,
      slug: entry.slug,
      isForm: entry.isForm,
      names: entry.names,
    }))
}
