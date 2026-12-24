import { isGmaxEligible, resolveBattleForm } from './battleForms'
import { DEFAULT_EDITION, normalizeEdition } from './editions'
import { getEntryBySlug, getSpeciesById } from './pokemonSearch'

/*
 * Team schema v1 (shaped so it maps cleanly onto @pkmn/sim sets later):
 * { id, name, members: [{ uid, slug, speciesId, spriteId, formSlug, abilitySlug, level, item, moves, gmax, shiny, trainingPlan, notes }] }
 * trainingPlan/notes are local-only (never in share URLs or Showdown export).
 * slug = base species slug, formSlug = variety slug or null, moves = up to 4 unique move slugs.
 */
export const TEAM_SIZE = 6
export const MAX_MOVES = 4
export const MAX_TRAINING_STEPS = 25
export const MAX_NOTES = 500
export const TRAINING_KINDS = ['evolution', 'tm', 'levelMove', 'item', 'custom']
const MAX_STEP_LABEL = 120
const TEAMS_KEY = 'pokedex_teams_v1'
const FAVORITES_KEY = 'pokedex_favorites_v1'

export function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export function createTeam(name, members = [], edition = DEFAULT_EDITION) {
  return { id: makeId(), name, edition: normalizeEdition(edition), members }
}

export function clampLevel(value) {
  if (value === '' || value === null || value === undefined) return 50
  const level = Math.round(Number(value))
  return Number.isFinite(level) ? Math.min(100, Math.max(1, level)) : 50
}

function toPositiveInt(value) {
  const num = Number(value)
  return Number.isInteger(num) && num > 0 ? num : null
}

function normalizeMoves(rawMoves) {
  if (!Array.isArray(rawMoves)) return []
  const seen = new Set()
  const list = []
  for (const m of rawMoves) {
    if (typeof m !== 'string' || !m || seen.has(m)) continue
    seen.add(m)
    list.push(m)
    if (list.length >= MAX_MOVES) break
  }
  return list
}

// Training plan steps are user data from storage: validate kind, cap label, clamp level, dedupe ids
export function normalizeTrainingPlan(rawPlan) {
  if (!Array.isArray(rawPlan)) return []
  const seen = new Set()
  const steps = []
  for (const s of rawPlan) {
    if (!s || !TRAINING_KINDS.includes(s.kind)) continue
    const label = String(s.label ?? '')
      .trim()
      .slice(0, MAX_STEP_LABEL)
    if (!label) continue
    let id = typeof s.id === 'string' && s.id ? s.id : makeId()
    while (seen.has(id)) id = makeId()
    seen.add(id)
    const hasLevel =
      s.kind === 'levelMove' &&
      s.level !== null &&
      s.level !== undefined &&
      s.level !== '' &&
      typeof s.level !== 'boolean'
    steps.push({
      id,
      kind: s.kind,
      label,
      level:
        hasLevel && Number.isFinite(Number(s.level))
          ? clampLevel(s.level)
          : null,
      done: Boolean(s.done),
    })
    if (steps.length >= MAX_TRAINING_STEPS) break
  }
  return steps
}

export function normalizeNotes(raw) {
  return typeof raw === 'string' ? raw.slice(0, MAX_NOTES) : ''
}

// Builds a member from a species/form slug; converts battle-only forms (Mega/Primal/Ultra/G-Max)
// to their base species with the matching stone/move/gmax flag. Returns null for unknown Pokémon.
export function createMember(
  anySlug,
  {
    uid = null,
    abilitySlug = null,
    level = 50,
    item = '',
    moves = [],
    spriteId = null,
    gmax = false,
    shiny = false,
    trainingPlan = [],
    notes = '',
  } = {},
) {
  const battleForm = resolveBattleForm(anySlug)
  const targetSlug = battleForm ? battleForm.baseSlug : anySlug
  const entry = getEntryBySlug(targetSlug)
  if (!entry) return null
  const species = getSpeciesById(entry.id)

  let nextItem = String(item ?? '')
    .trim()
    .slice(0, 40)
  let nextMoves = normalizeMoves(moves)
  // Drop a transformed form's ability/spriteId when converting Mega/Primal/Ultra/G-Max to base
  const nextAbility = battleForm ? null : abilitySlug || null
  const nextSpriteId = battleForm
    ? entry.id
    : (toPositiveInt(spriteId) ?? entry.id)

  if (battleForm?.item && !nextItem) {
    nextItem = battleForm.item
  }
  if (battleForm?.move && !nextMoves.includes(battleForm.move)) {
    nextMoves = [battleForm.move, ...nextMoves].slice(0, MAX_MOVES)
  }

  const effectiveSlug = entry.isForm ? entry.slug : species.slug
  const nextGmax =
    isGmaxEligible(effectiveSlug) && Boolean(battleForm?.gmax || gmax)

  return {
    uid: typeof uid === 'string' && uid ? uid : makeId(),
    slug: species.slug,
    speciesId: entry.id,
    spriteId: nextSpriteId,
    formSlug: entry.isForm ? entry.slug : null,
    abilitySlug: nextAbility,
    level: clampLevel(level),
    item: nextItem,
    moves: nextMoves,
    gmax: nextGmax,
    shiny: Boolean(shiny),
    trainingPlan: normalizeTrainingPlan(trainingPlan),
    notes: normalizeNotes(notes),
  }
}

// Re-validates untrusted members (storage, share links) through createMember,
// automatically migrating any legacy Mega/Primal/Ultra/G-Max slots to base species
export function sanitizeTeam(raw) {
  if (!raw || !Array.isArray(raw.members)) return null
  const members = raw.members
    .slice(0, TEAM_SIZE)
    .map((m) => m && createMember(m.formSlug || m.slug, m))
    .filter(Boolean)
  const cleanName = String(raw.name ?? '')
    .trim()
    .slice(0, 40)
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : makeId(),
    name: cleanName || 'Team',
    edition: normalizeEdition(raw.edition),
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

// Favorites: [{ slug, id, spriteId }] where slug may be a form slug
export function loadFavorites() {
  const saved = readJson(FAVORITES_KEY)
  if (!Array.isArray(saved)) return []
  const seen = new Set()
  const list = []
  for (const fav of saved) {
    const entry = fav && getEntryBySlug(fav.slug)
    if (!entry || seen.has(entry.slug)) continue
    seen.add(entry.slug)
    list.push({
      slug: entry.slug,
      id: entry.id,
      spriteId: toPositiveInt(fav.spriteId) ?? entry.id,
    })
  }
  return list
}

export const saveFavorites = (list) => writeJson(FAVORITES_KEY, list)

export function spriteUrl(id) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`
}
