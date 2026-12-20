import { getEntryBySlug, getSpeciesById } from './pokemonSearch'

/*
 * Team schema v1 (shaped so it maps cleanly onto @pkmn/sim sets later):
 * { id, name, members: [{ uid, slug, speciesId, formSlug, abilitySlug, level, item, moves }] }
 * slug = base species slug, formSlug = variety slug or null, moves = up to 4 move slugs.
 */
export const TEAM_SIZE = 6
export const MAX_MOVES = 4
const TEAMS_KEY = 'pokedex_teams_v1'
const FAVORITES_KEY = 'pokedex_favorites_v1'

export function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export function createTeam(name, members = []) {
  return { id: makeId(), name, members }
}

export function clampLevel(value) {
  const level = Math.round(Number(value))
  return Number.isFinite(level) ? Math.min(100, Math.max(1, level)) : 50
}

// Builds a member from a species/form slug; returns null for unknown Pokémon
export function createMember(
  anySlug,
  { abilitySlug = null, level = 50, item = '', moves = [] } = {},
) {
  const entry = getEntryBySlug(anySlug)
  if (!entry) return null
  const species = getSpeciesById(entry.id)
  return {
    uid: makeId(),
    slug: species.slug,
    speciesId: entry.id,
    formSlug: entry.isForm ? entry.slug : null,
    abilitySlug,
    level: clampLevel(level),
    item: String(item).slice(0, 40),
    moves: moves.filter((m) => typeof m === 'string').slice(0, MAX_MOVES),
  }
}

// Re-validates untrusted members (storage, share links) through createMember
function sanitizeTeam(raw) {
  if (!raw || !Array.isArray(raw.members)) return null
  const members = raw.members
    .slice(0, TEAM_SIZE)
    .map((m) => m && createMember(m.formSlug || m.slug, m))
    .filter(Boolean)
  return {
    id: typeof raw.id === 'string' ? raw.id : makeId(),
    name: String(raw.name || 'Team').slice(0, 40),
    members,
  }
}

function readJson(key) {
  try {
    return JSON.parse(window.localStorage.getItem(key))
  } catch {
    return null
  }
}

export function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or blocked: keep working in memory
  }
}

export function loadTeamsState(defaultName) {
  const saved = readJson(TEAMS_KEY)
  const teams = Array.isArray(saved?.teams)
    ? saved.teams.map(sanitizeTeam).filter(Boolean)
    : []
  if (!teams.length) teams.push(createTeam(defaultName))
  const activeId = teams.some((t) => t.id === saved?.activeId)
    ? saved.activeId
    : teams[0].id
  return { teams, activeId }
}

export const saveTeamsState = (state) => writeJson(TEAMS_KEY, state)

// Favorites: [{ slug, id }] where slug may be a form slug
export function loadFavorites() {
  const saved = readJson(FAVORITES_KEY)
  return Array.isArray(saved)
    ? saved.filter((f) => f && getEntryBySlug(f.slug))
    : []
}

export const saveFavorites = (list) => writeJson(FAVORITES_KEY, list)

// PokéAPI pixel sprite by National Dex id (same source as the evolution chain)
export function spriteUrl(id) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`
}
