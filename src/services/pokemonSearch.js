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

for (const species of pokemonIndex) {
  const idStr = String(species.id)
  const paddedId = idStr.padStart(3, '0')
  const baseTokens = [species.en, species.de, species.ja, species.slug].map(
    normalizeSearchText,
  )

  SEARCH_ENTRIES.push({
    id: species.id,
    idStr,
    paddedId,
    slug: species.slug,
    isForm: false,
    names: { en: species.en, de: species.de, ja: species.ja },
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

// Score an entry against a normalized query: 0 = exact, 1 = starts-with, 2 = contains, -1 = no match
function scoreEntry(entry, normQuery, numericQuery) {
  if (numericQuery) {
    if (!entry.isForm && entry.idStr === numericQuery) return 0
    if (
      !entry.isForm &&
      (entry.idStr.startsWith(numericQuery) ||
        entry.paddedId.startsWith(numericQuery))
    ) {
      return 1
    }
  }

  let best = -1
  for (const token of entry.tokens) {
    if (!token) continue
    if (token === normQuery) return 0
    if (token.startsWith(normQuery)) {
      best = best === -1 ? 1 : Math.min(best, 1)
    } else if (token.includes(normQuery)) {
      best = best === -1 ? 2 : Math.min(best, 2)
    }
  }

  return best
}

/**
 * Searches the static EN / DE / JA index and returns ranked suggestions.
 * Ranking: exact -> starts-with -> contains, then popularity boost, then Pokédex ID.
 */
export function searchPokemonIndex(rawQuery, { limit = 10 } = {}) {
  const normQuery = normalizeSearchText(rawQuery)
  if (!normQuery) return []

  const cleanedDigits = rawQuery.trim().replace(/^#/, '')
  const numericQuery = /^\d+$/.test(cleanedDigits)
    ? String(Number(cleanedDigits))
    : null

  const matches = []
  for (const entry of SEARCH_ENTRIES) {
    const tier = scoreEntry(entry, normQuery, numericQuery)
    if (tier !== -1) {
      matches.push({ entry, tier })
    }
  }

  matches.sort((a, b) => {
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
