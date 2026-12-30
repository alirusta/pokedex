import { trackedFetch } from './rotomActivity'
import { getSpeciesById, resolveLocalSlug } from './pokemonSearch'

const API_BASE = 'https://pokeapi.co/api/v2'

// In-memory caches so switching forms or revisiting a Pokémon is instant
const pokemonCache = new Map()
const speciesCache = new Map()

// Canonical generation order and readable game labels for sprites.versions
const GENERATION_ORDER = [
  ['generation-i', 'Gen I'],
  ['generation-ii', 'Gen II'],
  ['generation-iii', 'Gen III'],
  ['generation-iv', 'Gen IV'],
  ['generation-v', 'Gen V'],
  ['generation-vi', 'Gen VI'],
  ['generation-vii', 'Gen VII'],
  ['generation-viii', 'Gen VIII'],
  ['generation-ix', 'Gen IX'],
]

const VERSION_LABELS = {
  'red-blue': 'Red / Blue',
  'red-green-japan': 'Red / Green (JP)',
  yellow: 'Yellow',
  gold: 'Gold',
  silver: 'Silver',
  crystal: 'Crystal',
  'ruby-sapphire': 'Ruby / Sapphire',
  emerald: 'Emerald',
  'firered-leafgreen': 'FireRed / LeafGreen',
  'diamond-pearl': 'Diamond / Pearl',
  platinum: 'Platinum',
  'heartgold-soulsilver': 'HeartGold / SoulSilver',
  'black-white': 'Black / White',
  'x-y': 'X / Y',
  'omega-ruby-alpha-sapphire': 'Omega Ruby / Alpha Sapphire',
  'omegaruby-alphasapphire': 'Omega Ruby / Alpha Sapphire',
  'ultra-sun-ultra-moon': 'Ultra Sun / Ultra Moon',
  'lets-go-pikachu-lets-go-eevee': "Let's Go",
  'sword-shield': 'Sword / Shield',
  'brilliant-diamond-shining-pearl': 'BD / SP',
  'legends-arceus': 'Legends: Arceus',
  'scarlet-violet': 'Scarlet / Violet',
  'legends-za': 'Legends: Z-A',
  champions: 'Champions',
}

// Readable short labels for common regional and battle form suffixes
const FORM_SUFFIX_LABELS = {
  mega: 'Mega',
  'mega-x': 'Mega X',
  'mega-y': 'Mega Y',
  gmax: 'Gigantamax',
  alola: 'Alolan',
  galar: 'Galarian',
  hisui: 'Hisuian',
  paldea: 'Paldean',
  primal: 'Primal',
  origin: 'Origin',
  therian: 'Therian',
  incarnate: 'Incarnate',
  crowned: 'Crowned',
  eternamax: 'Eternamax',
}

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
 * Formats a variety slug like "charizard-mega-x" into a compact pill label ("Mega X").
 */
function formatVarietyLabel(varietySlug, speciesSlug) {
  const prefix = `${speciesSlug}-`
  const suffix = varietySlug.startsWith(prefix)
    ? varietySlug.slice(prefix.length)
    : varietySlug

  if (FORM_SUFFIX_LABELS[suffix]) {
    return FORM_SUFFIX_LABELS[suffix]
  }
  return formatSlug(suffix)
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
 * Extracts available game-version sprite sets from sprites.versions (zero extra API calls).
 * Skips menu icon buckets and any version without at least a front sprite.
 */
function extractSpriteVersions(rawVersions, rawOther) {
  const list = []

  // High-resolution renders already included in /pokemon/{id} (zero extra API calls)
  const officialArt = rawOther?.['official-artwork']
  if (officialArt?.front_default) {
    list.push({
      id: 'other/official-artwork',
      labelKey: 'versionOfficialArtwork',
      label: 'Official Artwork',
      isHighRes: true,
      sprites: {
        front: officialArt.front_default ?? null,
        back: null,
        frontShiny: officialArt.front_shiny ?? null,
        backShiny: null,
      },
    })
  }

  const homeSprites = rawOther?.home
  if (homeSprites?.front_default) {
    list.push({
      id: 'other/home',
      labelKey: 'versionPokemonHome',
      label: 'Pokémon HOME',
      isHighRes: true,
      sprites: {
        front: homeSprites.front_default ?? null,
        back: null,
        frontShiny: homeSprites.front_shiny ?? null,
        backShiny: null,
      },
    })
  }

  if (!rawVersions || typeof rawVersions !== 'object') return list
  for (const [genKey, genLabel] of GENERATION_ORDER) {
    const games = rawVersions[genKey]
    if (!games || typeof games !== 'object') continue

    for (const [gameKey, spriteSet] of Object.entries(games)) {
      if (gameKey === 'icons' || !spriteSet?.front_default) continue

      const gameLabel = VERSION_LABELS[gameKey] ?? formatSlug(gameKey)
      list.push({
        id: `${genKey}/${gameKey}`,
        label: `${genLabel} · ${gameLabel}`,
        sprites: {
          front: spriteSet.front_default ?? null,
          back: spriteSet.back_default ?? null,
          frontShiny: spriteSet.front_shiny ?? null,
          backShiny: spriteSet.back_shiny ?? null,
        },
      })
    }
  }

  return list
}

/**
 * Extracts species varieties (Mega, Gigantamax, regional forms, etc.)
 * so the card can render form switcher pills.
 */
function extractVarieties(speciesData, fallbackSlug) {
  if (
    !Array.isArray(speciesData?.varieties) ||
    speciesData.varieties.length <= 1
  ) {
    return []
  }

  const speciesSlug = speciesData.name || fallbackSlug
  return speciesData.varieties
    .filter((entry) => entry?.pokemon?.name)
    .map((entry) => ({
      slug: entry.pokemon.name,
      isDefault: Boolean(entry.is_default),
      label: entry.is_default
        ? null
        : formatVarietyLabel(entry.pokemon.name, speciesSlug),
    }))
    .sort((a, b) => formRank(a) - formRank(b)) // stable: same rank keeps API order
}

// Cosmetic-only forms (Pikachu costumes, caps, etc.) that don't change gameplay
const COSMETIC_PATTERN = /-(cap|rock-star|belle|pop-star|phd|libre|cosplay)/

/**
 * Game-relevance rank for a form pill, lowest first:
 * Base → Mega/Primal → Gigantamax → Regional → other battle forms → cosmetic.
 */
function formRank({ slug, isDefault }) {
  if (isDefault) return 0
  // Checked first so costumes like "pikachu-alola-cap" don't count as regional
  if (COSMETIC_PATTERN.test(slug)) return 5
  if (/-(mega|primal)/.test(slug)) return 1
  if (slug.includes('-gmax')) return 2
  if (/-(alola|galar|hisui|paldea)/.test(slug)) return 3
  return 4
}

async function fetchPokemonRaw(query, { signal } = {}) {
  const cached = pokemonCache.get(query)
  if (cached) return cached

  let response
  try {
    response = await trackedFetch(
      `${API_BASE}/pokemon/${encodeURIComponent(query)}`,
      {
        signal,
      },
    )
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
  pokemonCache.set(query, data)
  pokemonCache.set(data.name, data)
  return data
}

async function fetchSpeciesRaw(speciesUrl, { signal } = {}) {
  const cached = speciesCache.get(speciesUrl)
  if (cached) return cached

  try {
    const response = await trackedFetch(speciesUrl, { signal })
    if (!response.ok) return null
    const data = await response.json()
    speciesCache.set(speciesUrl, data)
    return data
  } catch (err) {
    if (err.name === 'AbortError') throw err
    return null
  }
}

// PokéAPI tags Japanese as "ja" (kanji) or "ja-Hrkt" (kana); prefer kanji, then English
const LANG_CANDIDATES = {
  en: ['en'],
  de: ['de', 'en'],
  ja: ['ja', 'ja-Hrkt', 'en'],
}

function normalizeText(raw, effectChance) {
  let text = raw
    .replace(/[\f\n\r\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
  if (effectChance != null) {
    text = text.replace(/\$effect_chance/g, String(effectChance))
  }
  return text
}

/**
 * Picks the last (newest game) entry per UI language from a list like
 * genera or flavor_text_entries, falling back to English.
 */
function extractLocalized(entries, field) {
  const result = {}
  if (!Array.isArray(entries)) return result
  for (const [code, candidates] of Object.entries(LANG_CANDIDATES)) {
    for (const candidate of candidates) {
      const match = entries.findLast((e) => e?.language?.name === candidate)
      if (match?.[field]) {
        result[code] = normalizeText(match[field])
        break
      }
    }
  }
  return result
}

/**
 * Picks the latest localized description per UI language, preferring primaryEntries
 * (flavor_text_entries) and falling back to fallbackEntries (effect_entries short_effect)
 * for each language candidate before falling back to English.
 */
function extractLocalizedWithFallback(
  primaryEntries,
  primaryField,
  fallbackEntries,
  fallbackField,
  effectChance = null,
) {
  const result = {}
  const primary = Array.isArray(primaryEntries) ? primaryEntries : []
  const fallback = Array.isArray(fallbackEntries) ? fallbackEntries : []

  for (const [code, candidates] of Object.entries(LANG_CANDIDATES)) {
    for (const candidate of candidates) {
      const primaryMatch = primary.findLast(
        (e) => e?.language?.name === candidate && e?.[primaryField],
      )
      if (primaryMatch) {
        result[code] = normalizeText(primaryMatch[primaryField], effectChance)
        break
      }
      const fallbackMatch = fallback.findLast(
        (e) => e?.language?.name === candidate && e?.[fallbackField],
      )
      if (fallbackMatch) {
        result[code] = normalizeText(fallbackMatch[fallbackField], effectChance)
        break
      }
    }
  }
  return result
}

/**
 * Parses learnable moves from /pokemon/{id} (data.moves).
 * Keeps level-up moves sorted ascending by level first, then other methods alphabetically.
 */
function extractMoves(rawMoves) {
  if (!Array.isArray(rawMoves)) return []

  return rawMoves
    .filter((entry) => entry?.move?.name)
    .map((entry) => {
      const details = Array.isArray(entry.version_group_details)
        ? entry.version_group_details
        : []
      const levelUp = details.findLast(
        (d) => d?.move_learn_method?.name === 'level-up',
      )
      const latest = details[details.length - 1]
      const slug = entry.move.name
      const versionGroups = details
        .filter((d) => d?.version_group?.name && d?.move_learn_method?.name)
        .map((d) => ({
          vg: d.version_group.name,
          method: d.move_learn_method.name,
          level: d.level_learned_at ?? 0,
        }))
      return {
        slug,
        url: entry.move.url || `${API_BASE}/move/${encodeURIComponent(slug)}`,
        label: formatSlug(slug),
        levelUpLevel: levelUp ? (levelUp.level_learned_at ?? 0) : null,
        learnMethod: levelUp
          ? 'level-up'
          : latest?.move_learn_method?.name || 'other',
        versionGroups,
      }
    })
    .sort((a, b) => {
      const aHasLv = a.levelUpLevel !== null
      const bHasLv = b.levelUpLevel !== null
      if (aHasLv && bHasLv) {
        return a.levelUpLevel - b.levelUpLevel || a.slug.localeCompare(b.slug)
      }
      if (aHasLv !== bHasLv) return aHasLv ? -1 : 1
      return a.slug.localeCompare(b.slug)
    })
}

// Ability slug -> Promise of { names, descriptions }; shared across lookups, so no signal
const abilityCache = new Map()

function fetchAbilityInfo(slug, url) {
  if (!abilityCache.has(slug)) {
    const promise = trackedFetch(
      url || `${API_BASE}/ability/${encodeURIComponent(slug)}`,
    )
      .then((res) => {
        if (!res.ok) throw new Error('Ability ' + res.status)
        return res.json()
      })
      .then((data) => ({
        names: extractLocalizedNames(data, slug),
        descriptions: extractLocalizedWithFallback(
          data.flavor_text_entries,
          'flavor_text',
          data.effect_entries,
          'short_effect',
        ),
      }))
      .catch(() => {
        // Drop failures so a later lookup can retry; the card still loads
        abilityCache.delete(slug)
        return {
          names: extractLocalizedNames(null, slug),
          descriptions: {},
        }
      })
    abilityCache.set(slug, promise)
  }
  return abilityCache.get(slug)
}

// Move slug -> Promise of localized move details; evicts rejected promises so retries work
const moveCache = new Map()

export function fetchMoveDetail(slug, url) {
  if (!moveCache.has(slug)) {
    const promise = trackedFetch(
      url || `${API_BASE}/move/${encodeURIComponent(slug)}`,
    )
      .then((res) => {
        if (!res.ok) throw new Error('Move ' + res.status)
        return res.json()
      })
      .then((data) => ({
        slug,
        names: extractLocalizedNames(data, slug),
        descriptions: extractLocalizedWithFallback(
          data.flavor_text_entries,
          'flavor_text',
          data.effect_entries,
          'short_effect',
          data.effect_chance,
        ),
        type: data.type?.name ?? 'normal',
        damageClass: data.damage_class?.name ?? 'status',
        power: data.power ?? null,
        accuracy: data.accuracy ?? null,
        pp: data.pp ?? null,
        priority: data.priority ?? 0,
        effectChance: data.effect_chance ?? null,
      }))
      .catch((err) => {
        moveCache.delete(slug)
        throw err
      })
    moveCache.set(slug, promise)
  }
  return moveCache.get(slug)
}

// Type slug -> Promise of offensive damage relations (2x / 0.5x / 0x); evicts rejections
const typeCache = new Map()

export function fetchTypeEffectiveness(typeSlug) {
  if (!typeCache.has(typeSlug)) {
    const promise = trackedFetch(
      `${API_BASE}/type/${encodeURIComponent(typeSlug)}`,
    )
      .then((res) => {
        if (!res.ok) throw new Error('Type ' + res.status)
        return res.json()
      })
      .then((data) => ({
        type: typeSlug,
        doubleTo: (data.damage_relations?.double_damage_to ?? []).map(
          (entry) => entry.name,
        ),
        halfTo: (data.damage_relations?.half_damage_to ?? []).map(
          (entry) => entry.name,
        ),
        noTo: (data.damage_relations?.no_damage_to ?? []).map(
          (entry) => entry.name,
        ),
      }))
      .catch((err) => {
        typeCache.delete(typeSlug)
        throw err
      })
    typeCache.set(typeSlug, promise)
  }
  return typeCache.get(typeSlug)
}

// Item slug -> Promise of { en, de, ja }; evicts failures so retries work without breaking the chain
const itemCache = new Map()

function fetchItemNames(slug, url) {
  if (!itemCache.has(slug)) {
    const promise = trackedFetch(
      url || `${API_BASE}/item/${encodeURIComponent(slug)}`,
    )
      .then((res) => {
        if (!res.ok) throw new Error('Item ' + res.status)
        return res.json()
      })
      .then((data) => extractLocalizedNames(data, slug))
      .catch(() => {
        itemCache.delete(slug)
        return extractLocalizedNames(null, slug)
      })
    itemCache.set(slug, promise)
  }
  return itemCache.get(slug)
}

function parseIdFromUrl(url) {
  const match = typeof url === 'string' ? url.match(/\/(\d+)\/?$/) : null
  return match ? Number(match[1]) : null
}

function resolveSpeciesNamesByUrl(speciesRef) {
  const slug = speciesRef?.name
  if (!slug) return null
  const id = parseIdFromUrl(speciesRef.url)
  const local = id ? getSpeciesById(id) : null
  return local?.names ?? extractLocalizedNames(null, slug)
}

// Keeps the conditions the evolution badges need from one PokéAPI detail entry
export function normalizeEvolutionDetail(detail, itemMap = new Map()) {
  const itemSlug = detail?.item?.name ?? null
  const heldItemSlug = detail?.held_item?.name ?? null
  return {
    trigger: detail?.trigger?.name ?? null,
    minLevel: detail?.min_level ?? null,
    itemSlug,
    itemNames: itemSlug
      ? (itemMap.get(itemSlug) ?? extractLocalizedNames(null, itemSlug))
      : null,
    heldItemSlug,
    heldItemNames: heldItemSlug
      ? (itemMap.get(heldItemSlug) ?? extractLocalizedNames(null, heldItemSlug))
      : null,
    minHappiness: detail?.min_happiness ?? null,
    minAffection: detail?.min_affection ?? null,
    minBeauty: detail?.min_beauty ?? null,
    timeOfDay: detail?.time_of_day || null,
    needsRain: Boolean(detail?.needs_overworld_rain),
    turnUpsideDown: Boolean(detail?.turn_upside_down),
    relativeStats: detail?.relative_physical_stats ?? null,
    gender: detail?.gender ?? null,
    knownMove: detail?.known_move?.name ?? null,
    knownMoveType: detail?.known_move_type?.name ?? null,
    partySpeciesNames: resolveSpeciesNamesByUrl(detail?.party_species),
    partyType: detail?.party_type?.name ?? null,
    tradeSpeciesNames: resolveSpeciesNamesByUrl(detail?.trade_species),
    hasLocation: Boolean(detail?.location?.name),
    usedMove: detail?.used_move?.name ?? null,
    minMoveCount: detail?.min_move_count ?? null,
    minSteps: detail?.min_steps ?? null,
    minDamageTaken: detail?.min_damage_taken ?? null,
    needsMultiplayer: Boolean(detail?.needs_multiplayer),
  }
}

function collectItemRefs(node, refs) {
  if (!node) return
  const details = Array.isArray(node.evolution_details)
    ? node.evolution_details
    : []
  for (const detail of details) {
    if (detail?.item?.name) refs.set(detail.item.name, detail.item.url)
    if (detail?.held_item?.name) {
      refs.set(detail.held_item.name, detail.held_item.url)
    }
  }
  const children = Array.isArray(node.evolves_to) ? node.evolves_to : []
  for (const child of children) {
    collectItemRefs(child, refs)
  }
}

function parseEvolutionNode(node, itemMap) {
  const slug = node?.species?.name ?? ''
  const id = parseIdFromUrl(node?.species?.url)
  const local = id ? getSpeciesById(id) : null
  const names = local?.names ?? extractLocalizedNames(null, slug)
  const rawDetails = Array.isArray(node?.evolution_details)
    ? node.evolution_details
    : []
  const rawChildren = Array.isArray(node?.evolves_to) ? node.evolves_to : []

  return {
    id,
    slug: local?.slug ?? slug,
    names,
    sprite: id
      ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`
      : null,
    details: rawDetails.map((detail) =>
      normalizeEvolutionDetail(detail, itemMap),
    ),
    evolvesTo: rawChildren.map((child) => parseEvolutionNode(child, itemMap)),
  }
}

// Evolution chain URL -> Promise of parsed tree; evicts rejections so Retry works
const evolutionChainCache = new Map()

/**
 * Lazily fetches and parses a PokéAPI /evolution-chain/{id} tree.
 * Resolves species names from the static index (zero /pokemon-species calls)
 * and fetches localized EN / DE / JA names only for evolution items present in this chain.
 */
export function fetchEvolutionChain(url) {
  if (!url) return Promise.resolve(null)

  if (!evolutionChainCache.has(url)) {
    const promise = trackedFetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('Evolution chain ' + res.status)
        return res.json()
      })
      .then(async (data) => {
        if (!data?.chain) return null
        const itemRefs = new Map()
        collectItemRefs(data.chain, itemRefs)

        const itemEntries = await Promise.all(
          Array.from(itemRefs.entries()).map(async ([slug, itemUrl]) => [
            slug,
            await fetchItemNames(slug, itemUrl),
          ]),
        )
        const itemMap = new Map(itemEntries)
        return parseEvolutionNode(data.chain, itemMap)
      })
      .catch((err) => {
        evolutionChainCache.delete(url)
        throw err
      })
    evolutionChainCache.set(url, promise)
  }
  return evolutionChainCache.get(url)
}

function buildPokemonModel(data, speciesData, abilityInfos = []) {
  const artwork = data.sprites?.other?.['official-artwork']
  return {
    id: speciesData?.id ?? data.id,
    pokemonId: data.id,
    slug: data.name,
    names: extractLocalizedNames(speciesData, data.name),
    genus: extractLocalized(speciesData?.genera, 'genus'),
    flavorText: extractLocalized(
      speciesData?.flavor_text_entries,
      'flavor_text',
    ),
    heightM: data.height / 10,
    weightKg: data.weight / 10,
    types: data.types.map((entry) => entry.type.name),
    cries: {
      latest: data.cries?.latest ?? null,
      legacy: data.cries?.legacy ?? null,
    },
    sprites: {
      front: data.sprites?.front_default ?? null,
      back: data.sprites?.back_default ?? null,
      frontShiny: data.sprites?.front_shiny ?? null,
      backShiny: data.sprites?.back_shiny ?? null,
      artwork: artwork?.front_default ?? null,
      artworkShiny: artwork?.front_shiny ?? null,
    },
    versions: extractSpriteVersions(
      data.sprites?.versions,
      data.sprites?.other,
    ),
    varieties: extractVarieties(speciesData, data.name),
    stats: data.stats.map((entry) => ({
      key: entry.stat.name,
      value: entry.base_stat,
    })),
    abilities: data.abilities.map((entry, i) => ({
      slug: entry.ability.name,
      label: formatSlug(entry.ability.name),
      names: abilityInfos[i]?.names,
      descriptions: abilityInfos[i]?.descriptions ?? {},
      isHidden: entry.is_hidden,
    })),
    moves: extractMoves(data.moves),
    evolutionChainUrl: speciesData?.evolution_chain?.url || null,
  }
}

/**
 * Fetches a Pokémon by name, localized name, form slug, or Pokédex number,
 * then fetches its species entry for official localized names and varieties.
 */
export async function fetchPokemon(rawQuery, { signal } = {}) {
  const resolved = resolveLocalSlug(rawQuery)
  const query = resolved || normalizeQuery(rawQuery)
  if (!query) {
    throw new PokeApiError('EMPTY_QUERY')
  }

  const data = await fetchPokemonRaw(query, { signal })
  const speciesUrl =
    data.species?.url || `${API_BASE}/pokemon-species/${data.id}`
  const [speciesData, abilityInfos] = await Promise.all([
    fetchSpeciesRaw(speciesUrl, { signal }),
    Promise.all(
      data.abilities.map((entry) =>
        fetchAbilityInfo(entry.ability.name, entry.ability.url),
      ),
    ),
  ])

  return buildPokemonModel(data, speciesData, abilityInfos)
}
