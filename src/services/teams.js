import { canHoldItem, isGmaxEligible, resolveBattleForm } from './battleForms'
import { DEFAULT_EDITION, normalizeEdition } from './editions'
import { getEntryBySlug, getSpeciesById } from './pokemonSearch'
import { LEGACY_KEYS, STORAGE_KEYS, readStorage } from './storageKeys'
import { clampQuantity } from './trainingPlan'

/*
 * Team schema v1 (shaped so it maps cleanly onto @pkmn/sim sets later):
 * { id, name, members: [{ uid, slug, speciesId, spriteId, formSlug, abilitySlug, level, item, moves, gmax, shiny, trainingPlan, notes,
 *   nature, evs, ivs, gender, happiness, teraType, nickname }] }
 * Competitive fields are optional: null (or '' nickname) means unset / game default.
 * trainingPlan/notes are local-only (never in share URLs or Showdown export).
 * slug = base species slug, formSlug = variety slug or null, moves = up to 4 unique move slugs.
 */
export const TEAM_SIZE = 6
export const MAX_MOVES = 4
export const MAX_TRAINING_STEPS = 25
export const MAX_NOTES = 500
export const TRAINING_KINDS = ['evolution', 'tm', 'levelMove', 'item', 'custom']
const MAX_STEP_LABEL = 120

export const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
export const EV_MAX_PER_STAT = 252
export const EV_MAX_TOTAL = 508
export const IV_MAX = 31
export const MAX_NICKNAME = 16

// The 25 natures: [name, boosted stat, lowered stat] (null/null = neutral)
export const NATURES = [
  ['Hardy', null, null],
  ['Lonely', 'atk', 'def'],
  ['Brave', 'atk', 'spe'],
  ['Adamant', 'atk', 'spa'],
  ['Naughty', 'atk', 'spd'],
  ['Bold', 'def', 'atk'],
  ['Docile', null, null],
  ['Relaxed', 'def', 'spe'],
  ['Impish', 'def', 'spa'],
  ['Lax', 'def', 'spd'],
  ['Timid', 'spe', 'atk'],
  ['Hasty', 'spe', 'def'],
  ['Serious', null, null],
  ['Jolly', 'spe', 'spa'],
  ['Naive', 'spe', 'spd'],
  ['Modest', 'spa', 'atk'],
  ['Mild', 'spa', 'def'],
  ['Quiet', 'spa', 'spe'],
  ['Bashful', null, null],
  ['Rash', 'spa', 'spd'],
  ['Calm', 'spd', 'atk'],
  ['Gentle', 'spd', 'def'],
  ['Sassy', 'spd', 'spe'],
  ['Careful', 'spd', 'spa'],
  ['Quirky', null, null],
].map(([name, plus, minus]) => ({ name, plus, minus }))

export const TERA_TYPES = [
  'normal',
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
  'stellar',
]

export function normalizeNature(raw) {
  if (typeof raw !== 'string') return null
  const key = raw.trim().toLowerCase()
  return NATURES.find((n) => n.name.toLowerCase() === key)?.name ?? null
}

function clampInt(value, max, fallback) {
  if (value === '' || value === null || value === undefined) return fallback
  const num = Math.round(Number(value))
  return Number.isFinite(num) ? Math.min(max, Math.max(0, num)) : fallback
}

// Returns null when omitted so legacy teams keep the Battle Arena defaults
function normalizeSpread(raw, max, missing) {
  if (!raw || typeof raw !== 'object') return null
  const out = {}
  for (const key of STAT_KEYS) out[key] = clampInt(raw[key], max, missing)
  return out
}

// EVs: per-stat 0-252. Totals above 508 are kept so the editor can warn.
export function normalizeEvs(raw) {
  return normalizeSpread(raw, EV_MAX_PER_STAT, 0)
}

// Imported spreads: trim a total above 508 from the end of the stat order
export function capEvTotal(evs) {
  if (!evs) return evs
  for (const k of STAT_KEYS) evs[k] = clampInt(evs[k], EV_MAX_PER_STAT, 0)
  let excess = STAT_KEYS.reduce((sum, k) => sum + evs[k], 0) - EV_MAX_TOTAL
  for (let i = STAT_KEYS.length - 1; i >= 0 && excess > 0; i -= 1) {
    const cut = Math.min(excess, evs[STAT_KEYS[i]])
    evs[STAT_KEYS[i]] -= cut
    excess -= cut
  }
  return evs
}

export const normalizeIvs = (raw) => normalizeSpread(raw, IV_MAX, IV_MAX)

export function normalizeGender(raw) {
  const g = typeof raw === 'string' ? raw.trim().toUpperCase() : ''
  return g === 'M' || g === 'F' ? g : null
}

export function normalizeHappiness(raw) {
  if (raw === '' || raw === null || raw === undefined) return null
  const num = Math.round(Number(raw))
  return Number.isFinite(num) ? Math.min(255, Math.max(0, num)) : null
}

export function normalizeTeraType(raw) {
  const key = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  return TERA_TYPES.includes(key) ? key : null
}

export function normalizeNickname(raw) {
  return typeof raw === 'string' ? raw.trim().slice(0, MAX_NICKNAME) : ''
}

// Gen 3+ stat formula; natureMod is 1.1, 0.9 or 1
export function calcStatPreview(
  base,
  { iv = 31, ev = 0, level = 50, natureMod = 1, isHp = false } = {},
) {
  const core = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100)
  if (isHp) return base === 1 ? 1 : core + level + 10
  return Math.floor((core + 5) * natureMod)
}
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
    // Optional fields: learned / forgotten move slugs and stacked item count (kept only when set)
    const step = steps[steps.length - 1]
    if (
      (s.kind === 'levelMove' || s.kind === 'tm') &&
      typeof s.move === 'string' &&
      s.move
    )
      step.move = s.move
    if (
      s.kind === 'levelMove' &&
      typeof s.forgetMove === 'string' &&
      s.forgetMove
    )
      step.forgetMove = s.forgetMove
    if (s.kind === 'item') {
      const quantity = clampQuantity(s.quantity)
      if (quantity > 1) step.quantity = quantity
    }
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
    nature = null,
    evs = null,
    ivs = null,
    gender = null,
    happiness = null,
    teraType = null,
    nickname = '',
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
  // Drop species-locked items this Pokémon cannot use (storage, imports, form picks)
  if (nextItem && !canHoldItem(effectiveSlug, nextItem)) nextItem = ''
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
    nature: normalizeNature(nature),
    evs: normalizeEvs(evs),
    ivs: normalizeIvs(ivs),
    gender: normalizeGender(gender),
    happiness: normalizeHappiness(happiness),
    teraType: normalizeTeraType(teraType),
    nickname: normalizeNickname(nickname),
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

function readJson(name) {
  try {
    return JSON.parse(readStorage(STORAGE_KEYS[name], LEGACY_KEYS[name]))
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
  const saved = readJson('teams')
  const teams = Array.isArray(saved?.teams)
    ? saved.teams.map(sanitizeTeam).filter(Boolean)
    : []
  if (!teams.length) teams.push(createTeam(defaultName))
  const activeId = teams.some((t) => t.id === saved?.activeId)
    ? saved.activeId
    : teams[0].id
  return { teams, activeId }
}

export const saveTeamsState = (state) => writeJson(STORAGE_KEYS.teams, state)

// Favorites: [{ slug, id, spriteId }] where slug may be a form slug
export const loadFavorites = () => sanitizeFavorites(readJson('favorites'))

export function sanitizeFavorites(saved) {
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

export const saveFavorites = (list) => writeJson(STORAGE_KEYS.favorites, list)

export function spriteUrl(id) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`
}
