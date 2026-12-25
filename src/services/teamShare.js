import { DEFAULT_EDITION, normalizeEdition } from './editions'
import { formatSlug } from './pokeapi'
import {
  getEntryBySlug,
  getSpeciesById,
  resolveLocalSlug,
} from './pokemonSearch'
import {
  MAX_MOVES,
  STAT_KEYS,
  TEAM_SIZE,
  capEvTotal,
  clampLevel,
  createMember,
  makeId,
  normalizeGender,
  normalizeHappiness,
  normalizeNature,
  normalizeTeraType,
  sanitizeFavorites,
  sanitizeTeam,
} from './teams'
import { parseBackupAvatars, parseBackupTrainerCard } from './trainerCard'

function toSlug(raw) {
  return String(raw ?? '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function capitalizeHyphenated(slug) {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('-')
}

function formatShowdownSpecies(member) {
  const species = getSpeciesById(member.speciesId)
  const baseName = (species?.en || formatSlug(member.slug)).replace(/’/g, "'")
  if (!member.formSlug) return baseName

  // Build Showdown form name like "Rotom-Wash", "Ninetales-Alola", "Mr. Mime-Galar"
  const speciesSlug = species?.slug || member.slug
  const baseStem = speciesSlug.split('-')[0]
  let suffix = ''
  if (member.formSlug.startsWith(`${speciesSlug}-`)) {
    suffix = member.formSlug.slice(speciesSlug.length + 1)
  } else if (member.formSlug.startsWith(`${baseStem}-`)) {
    suffix = member.formSlug.slice(baseStem.length + 1)
  }
  return suffix ? `${baseName}-${capitalizeHyphenated(suffix)}` : baseName
}

const STAT_LABELS = {
  hp: 'HP',
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
}

function formatSpread(spread, fallback) {
  return STAT_KEYS.filter((k) => (spread[k] ?? fallback) !== fallback)
    .map((k) => (spread[k] ?? fallback) + ' ' + STAT_LABELS[k])
    .join(' / ')
}

/**
 * Exports a team into Pokémon Showdown-compatible paste format.
 */
export function exportTeamToShowdown(team) {
  if (!team || !Array.isArray(team.members) || !team.members.length) return ''

  return team.members
    .map((member) => {
      const lines = []
      const speciesName = formatShowdownSpecies(member)
      const nickname = String(member.nickname ?? '').trim()
      const gender = normalizeGender(member.gender)
      let head =
        nickname && nickname !== speciesName
          ? nickname + ' (' + speciesName + ')'
          : speciesName
      if (gender) head += ' (' + gender + ')'
      const item = String(member.item ?? '').trim()
      lines.push(item ? head + ' @ ' + item : head)

      if (member.abilitySlug) {
        lines.push('Ability: ' + formatSlug(member.abilitySlug))
      }
      if (member.level) {
        lines.push('Level: ' + clampLevel(member.level))
      }
      if (member.gmax) {
        lines.push('Gigantamax: Yes')
      }
      if (member.shiny) {
        lines.push('Shiny: Yes')
      }
      if (member.teraType) {
        lines.push('Tera Type: ' + formatSlug(member.teraType))
      }
      if (member.evs) {
        // Keep an explicit all-zero spread so it round-trips as 0 EVs, not unset
        lines.push('EVs: ' + (formatSpread(member.evs, 0) || '0 HP'))
      }
      if (member.nature) {
        lines.push(member.nature + ' Nature')
      }
      if (member.ivs) {
        const ivs = formatSpread(member.ivs, 31)
        if (ivs) lines.push('IVs: ' + ivs)
      }
      const happiness = normalizeHappiness(member.happiness)
      if (happiness !== null && happiness !== 255) {
        lines.push('Happiness: ' + happiness)
      }
      for (const moveSlug of member.moves) {
        lines.push('- ' + formatSlug(moveSlug))
      }
      return lines.join('\n')
    })
    .join('\n\n')
}

/**
 * Exports every team as one Showdown box backup (=== Team Name === headers).
 */
export function exportAllTeamsToShowdown(teams) {
  return (teams ?? [])
    .map((team) => {
      const body = exportTeamToShowdown(team)
      return body ? '=== ' + team.name + ' ===\n\n' + body : ''
    })
    .filter(Boolean)
    .join('\n\n')
}

// Normalize common Showdown regional/form aliases to PokéAPI slugs
const REGION_ALIASES = [
  [/-alolan$/, '-alola'],
  [/-galarian$/, '-galar'],
  [/-hisuian$/, '-hisui'],
  [/-paldean$/, '-paldea'],
]

function resolveShowdownSpecies(rawName) {
  const cleaned = String(rawName ?? '').trim()
  if (!cleaned) return null

  const direct = resolveLocalSlug(cleaned)
  if (direct) return direct

  const noApostrophe = cleaned.replace(/['’]/g, '')
  const directNoApos = resolveLocalSlug(noApostrophe)
  if (directNoApos) return directNoApos

  const slug = toSlug(cleaned)
  if (getEntryBySlug(slug)) return slug

  for (const [pattern, replacement] of REGION_ALIASES) {
    if (pattern.test(slug)) {
      const aliased = slug.replace(pattern, replacement)
      if (getEntryBySlug(aliased)) return aliased
    }
  }

  return null
}

function parseFirstLine(line) {
  const atIdx = line.indexOf('@')
  const leftRaw = (atIdx >= 0 ? line.slice(0, atIdx) : line).trim()
  const item =
    atIdx >= 0
      ? line
          .slice(atIdx + 1)
          .trim()
          .slice(0, 40)
      : ''

  // Strip trailing gender marker (M) or (F) before checking Nickname (Species)
  const genderMatch = leftRaw.match(/\s*\(([mf])\)\s*$/i)
  const gender = genderMatch ? genderMatch[1].toUpperCase() : null
  const noGender = leftRaw.replace(/\s*\([mf]\)\s*$/i, '').trim()

  const parenMatch = noGender.match(/^(.*?)\s*\(([^()]+)\)\s*$/)
  const speciesText = parenMatch ? parenMatch[2].trim() : noGender
  const nickname = parenMatch ? parenMatch[1].trim() : ''

  return { speciesText, item, gender, nickname }
}

const STAT_ALIASES = {
  hp: 'hp',
  atk: 'atk',
  def: 'def',
  spa: 'spa',
  spatk: 'spa',
  spd: 'spd',
  spdef: 'spd',
  spe: 'spe',
}

// "252 Atk / 4 SpD / 252 Spe" -> { atk: 252, spd: 4, spe: 252 } (unlisted stats omitted)
function parseSpread(text) {
  const out = {}
  for (const part of String(text).split('/')) {
    const m = part.trim().match(/^(\d+)\s+([a-z.\s]+)$/i)
    if (!m) continue
    const key = STAT_ALIASES[m[2].toLowerCase().replace(/[^a-z]/g, '')]
    if (key) out[key] = Number(m[1])
  }
  return out
}

/**
 * Parses a Pokémon Showdown paste into sanitized team members (capped at 6).
 * Applies battleForms.js automatically via createMember.
 */
export function parseShowdownTeam(rawText) {
  const text = String(rawText ?? '').trim()
  if (!text) return { members: [], skipped: 0 }

  const blocks = text
    .split(/\r?\n\s*\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean)

  const members = []
  let skipped = 0

  for (const block of blocks) {
    if (members.length >= TEAM_SIZE) break
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    if (!lines.length) continue

    const {
      speciesText,
      item,
      gender: headGender,
      nickname,
    } = parseFirstLine(lines[0])
    const resolvedSlug = resolveShowdownSpecies(speciesText)
    if (!resolvedSlug) {
      skipped += 1
      continue
    }

    let abilitySlug = null
    let level = 50
    let gmax = false
    let shiny = false
    let nature = null
    let evs = null
    let ivs = null
    let gender = null
    let happiness = null
    let teraType = null
    const moves = []

    for (let i = 1; i < lines.length; i += 1) {
      const line = lines[i]
      if (/^ability:/i.test(line)) {
        const val = toSlug(line.slice(line.indexOf(':') + 1))
        if (val) abilitySlug = val
      } else if (/^level:/i.test(line)) {
        level = clampLevel(line.slice(line.indexOf(':') + 1).trim())
      } else if (/^shiny:/i.test(line)) {
        const val = line
          .slice(line.indexOf(':') + 1)
          .trim()
          .toLowerCase()
        shiny = val === 'yes' || val === 'true' || val === '1'
      } else if (/^gigantamax:/i.test(line)) {
        const val = line
          .slice(line.indexOf(':') + 1)
          .trim()
          .toLowerCase()
        gmax = val === 'yes' || val === 'true' || val === '1'
      } else if (/^[-–—•]\s+/.test(line)) {
        const moveText = line
          .replace(/^[-–—•]\s+/, '')
          .replace(/\s*\[[^\]]+\]\s*$/, '')
        const moveSlug = toSlug(moveText)
        if (moveSlug && !moves.includes(moveSlug) && moves.length < MAX_MOVES) {
          moves.push(moveSlug)
        }
      } else if (/^evs:/i.test(line)) {
        evs = parseSpread(line.slice(line.indexOf(':') + 1))
      } else if (/^ivs:/i.test(line)) {
        const parsed = parseSpread(line.slice(line.indexOf(':') + 1))
        ivs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31, ...parsed }
      } else if (/^tera type:/i.test(line)) {
        teraType = normalizeTeraType(line.slice(line.indexOf(':') + 1))
      } else if (/^happiness:/i.test(line)) {
        happiness = normalizeHappiness(line.slice(line.indexOf(':') + 1).trim())
      } else if (/^gender:/i.test(line)) {
        gender = normalizeGender(line.slice(line.indexOf(':') + 1))
      } else if (/\sNature$/i.test(line)) {
        nature = normalizeNature(line.replace(/\sNature$/i, '')) ?? nature
      }
      // Safely ignore unknown trailing lines (Shiny Type, Hidden Power, etc.)
    }

    const member = createMember(resolvedSlug, {
      abilitySlug,
      level,
      item,
      moves,
      gmax,
      shiny,
      nature,
      evs: capEvTotal(evs),
      ivs,
      gender: headGender ?? gender,
      happiness,
      teraType,
      nickname,
    })
    if (member) {
      members.push(member)
    } else {
      skipped += 1
    }
  }

  return { members, skipped }
}

const MULTI_HEADER = /^===\s*(?:\[[^\]]+\]\s*)?(.+?)\s*===\s*$/

/**
 * Parses a Showdown box/backup paste with === [format] Team Name === headers.
 * Without headers it falls back to a single team (isMulti: false).
 */
export function parseShowdownMultiTeam(rawText) {
  const text = String(rawText ?? '')
  const lines = text.split(/\r?\n/)
  if (!lines.some((l) => MULTI_HEADER.test(l.trim()))) {
    const single = parseShowdownTeam(text)
    return {
      teams: single.members.length
        ? [{ name: '', members: single.members, skipped: single.skipped }]
        : [],
      totalSkipped: single.skipped,
      isMulti: false,
    }
  }

  const sections = []
  let current = null
  for (const line of lines) {
    const header = line.trim().match(MULTI_HEADER)
    if (header) {
      current = { name: header[1].trim().slice(0, 40), body: [] }
      sections.push(current)
    } else if (current) {
      current.body.push(line)
    }
  }

  const teams = []
  let totalSkipped = 0
  for (const section of sections) {
    const { members, skipped } = parseShowdownTeam(section.body.join('\n'))
    totalSkipped += skipped
    if (members.length) {
      teams.push({ name: section.name || 'Team', members, skipped })
    }
  }
  return { teams, totalSkipped, isMulti: true }
}

export const BACKUP_FORMAT = 'grand-pokedex-teams-backup'

export const MAX_BACKUP_BYTES = 2 * 1024 * 1024
const MAX_BACKUP_TEAMS = 500
const MAX_BACKUP_FAVORITES = 5000

/**
 * Full JSON backup of every saved team (including local training plans/notes).
 * Passing extras ({ favorites, trainerCard, avatars }) makes it a version 2 backup.
 */
export function exportAllTeamsBackup(teamsState, extras) {
  const teams = teamsState?.teams ?? []
  const activeId = teamsState?.activeId ?? null
  return JSON.stringify(
    {
      format: BACKUP_FORMAT,
      version: extras ? 2 : 1,
      exportedAt: new Date().toISOString(),
      activeId,
      activeIndex: Math.max(
        0,
        teams.findIndex((team) => team.id === activeId),
      ),
      teams,
      ...extras,
    },
    null,
    2,
  )
}

// Untrusted input can make coercion throw (e.g. { "toString": 1 })
function attempt(read) {
  try {
    return read()
  } catch {
    return null
  }
}

// Sections missing from the file stay out of the result, so restoring never wipes
// them. Present but unusable ones are listed in `damaged` and left alone too.
function parseBackupExtras(data) {
  const readers = {
    favorites: (raw) => {
      if (!Array.isArray(raw) || raw.length > MAX_BACKUP_FAVORITES) return null
      const list = sanitizeFavorites(raw)
      return list.length || !raw.length ? list : null
    },
    trainerCard: parseBackupTrainerCard,
    avatars: parseBackupAvatars,
  }
  const extras = { damaged: [] }
  for (const [key, read] of Object.entries(readers)) {
    if (data[key] === undefined) continue
    const value = attempt(() => read(data[key]))
    if (value) extras[key] = value
    else extras.damaged.push(key)
  }
  return extras
}

/**
 * Validates and sanitizes a JSON backup (v1 teams only, or v2 full). Returns
 * { teams, skipped, activeIndex, damaged, favorites?, trainerCard?, avatars? }
 * or { error: 'tooLarge' | 'invalid' | 'format' | 'empty' }. Team ids are regenerated.
 */
export function parseTeamsBackupJson(rawText) {
  const text = String(rawText ?? '')
  if (text.length > MAX_BACKUP_BYTES) return { error: 'tooLarge' }
  let data
  try {
    data = JSON.parse(text)
  } catch {
    return { error: 'invalid' }
  }
  if (!data || typeof data !== 'object' || data.format !== BACKUP_FORMAT) {
    return { error: 'format' }
  }
  if (!Array.isArray(data.teams) || !data.teams.length) {
    return { error: 'empty' }
  }
  if (data.teams.length > MAX_BACKUP_TEAMS) return { error: 'tooLarge' }
  const teams = []
  let skipped = 0
  let activeIndex = 0
  for (const raw of data.teams) {
    const team = attempt(() => sanitizeTeam(raw))
    if (!team) {
      skipped += 1
      continue
    }
    const isActive = data.activeId
      ? raw.id === data.activeId
      : data.teams[data.activeIndex] === raw
    if (isActive) activeIndex = teams.length
    team.id = makeId()
    team.members = team.members.map((m) => ({ ...m, uid: makeId() }))
    teams.push(team)
  }
  if (!teams.length) return { error: 'empty' }
  return { teams, skipped, activeIndex, ...parseBackupExtras(data) }
}

function bytesToBase64Url(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToBytes(str) {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/')
  const padLen = (4 - (normalized.length % 4)) % 4
  const binary = atob(normalized + '='.repeat(padLen))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

/**
 * Encodes a team into a compact UTF-8-safe base64url query parameter.
 */
export function encodeTeamParam(team) {
  const edition = normalizeEdition(team?.edition)
  const payload = {
    v: 1,
    n: String(team?.name ?? 'Team').slice(0, 40),
    ...(edition !== DEFAULT_EDITION ? { e: edition } : {}),
    m: (team?.members ?? []).slice(0, TEAM_SIZE).map((m) => {
      const compact = { s: m.formSlug || m.slug }
      if (m.abilitySlug) compact.a = m.abilitySlug
      if (m.level && m.level !== 50) compact.l = clampLevel(m.level)
      if (m.item) compact.i = m.item
      if (m.moves?.length) compact.mv = m.moves.slice(0, MAX_MOVES)
      if (m.gmax) compact.g = 1
      if (m.shiny) compact.sh = 1
      if (m.nature) compact.n = m.nature
      if (m.evs) compact.ev = STAT_KEYS.map((k) => m.evs[k] ?? 0)
      if (m.ivs) compact.iv = STAT_KEYS.map((k) => m.ivs[k] ?? 31)
      if (m.gender) compact.gn = m.gender
      if (m.happiness !== null && m.happiness !== undefined) {
        compact.ha = m.happiness
      }
      if (m.teraType) compact.tt = m.teraType
      if (m.nickname) compact.nn = m.nickname
      return compact
    }),
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  return bytesToBase64Url(bytes)
}

function spreadFromArray(arr) {
  if (!Array.isArray(arr)) return null
  const out = {}
  STAT_KEYS.forEach((k, i) => {
    out[k] = arr[i]
  })
  return out
}

/**
 * Decodes and sanitizes a ?team= base64url parameter. Returns null if invalid.
 */
export function decodeTeamParam(encoded) {
  if (!encoded || typeof encoded !== 'string' || encoded.length > 16384) {
    return null
  }
  try {
    const json = new TextDecoder().decode(base64UrlToBytes(encoded))
    const parsed = JSON.parse(json)
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.m)) {
      return null
    }
    const rawTeam = {
      name: typeof parsed.n === 'string' ? parsed.n : 'Shared Team',
      edition: typeof parsed.e === 'string' ? parsed.e : DEFAULT_EDITION,
      members: parsed.m.slice(0, TEAM_SIZE).map((m) => ({
        slug: typeof m?.s === 'string' ? m.s : '',
        abilitySlug: typeof m?.a === 'string' ? m.a : null,
        level: m?.l ?? 50,
        item: typeof m?.i === 'string' ? m.i : '',
        moves: Array.isArray(m?.mv) ? m.mv : [],
        gmax: Boolean(m?.g),
        shiny: Boolean(m?.sh),
        nature: typeof m?.n === 'string' ? m.n : null,
        evs: spreadFromArray(m?.ev),
        ivs: spreadFromArray(m?.iv),
        gender: typeof m?.gn === 'string' ? m.gn : null,
        happiness: typeof m?.ha === 'number' ? m.ha : null,
        teraType: typeof m?.tt === 'string' ? m.tt : null,
        nickname: typeof m?.nn === 'string' ? m.nn : '',
      })),
    }
    return sanitizeTeam(rawTeam)
  } catch {
    return null
  }
}

export function buildTeamShareUrl(team) {
  const url = new URL(window.location.origin + window.location.pathname)
  url.searchParams.set('team', encodeTeamParam(team))
  return url.toString()
}

/**
 * Compares two teams by name and member configuration (ignoring random IDs/UIDs)
 * so reopening the same share link avoids duplicate spam.
 */
function spreadMatch(a, b) {
  if (!a || !b) return !a && !b
  return STAT_KEYS.every((k) => a[k] === b[k])
}

export function teamsMatch(a, b) {
  if (!a || !b) return false
  if (a.name !== b.name) return false
  if (normalizeEdition(a.edition) !== normalizeEdition(b.edition)) return false
  if (a.members.length !== b.members.length) return false
  for (let i = 0; i < a.members.length; i += 1) {
    const ma = a.members[i]
    const mb = b.members[i]
    const abA = ma.abilitySlug || null
    const abB = mb.abilitySlug || null
    if (
      (ma.formSlug || ma.slug) !== (mb.formSlug || mb.slug) ||
      (abA !== null && abB !== null && abA !== abB) ||
      ma.level !== mb.level ||
      (ma.item || '') !== (mb.item || '') ||
      Boolean(ma.gmax) !== Boolean(mb.gmax) ||
      ma.moves.length !== mb.moves.length ||
      ma.moves.some((mv, idx) => mv !== mb.moves[idx]) ||
      Boolean(ma.shiny) !== Boolean(mb.shiny) ||
      (ma.nature ?? null) !== (mb.nature ?? null) ||
      (ma.gender ?? null) !== (mb.gender ?? null) ||
      (ma.happiness ?? null) !== (mb.happiness ?? null) ||
      (ma.teraType ?? null) !== (mb.teraType ?? null) ||
      (ma.nickname || '') !== (mb.nickname || '') ||
      !spreadMatch(ma.evs, mb.evs) ||
      !spreadMatch(ma.ivs, mb.ivs)
    ) {
      return false
    }
  }
  return true
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to execCommand fallback
    }
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}
