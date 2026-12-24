import { DEFAULT_EDITION, normalizeEdition } from './editions'
import { formatSlug } from './pokeapi'
import {
  getEntryBySlug,
  getSpeciesById,
  resolveLocalSlug,
} from './pokemonSearch'
import {
  MAX_MOVES,
  TEAM_SIZE,
  clampLevel,
  createMember,
  sanitizeTeam,
} from './teams'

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

/**
 * Exports a team into Pokémon Showdown-compatible paste format.
 */
export function exportTeamToShowdown(team) {
  if (!team || !Array.isArray(team.members) || !team.members.length) return ''

  return team.members
    .map((member) => {
      const lines = []
      const speciesName = formatShowdownSpecies(member)
      const item = String(member.item ?? '').trim()
      lines.push(item ? `${speciesName} @ ${item}` : speciesName)

      if (member.abilitySlug) {
        lines.push(`Ability: ${formatSlug(member.abilitySlug)}`)
      }
      if (member.level) {
        lines.push(`Level: ${clampLevel(member.level)}`)
      }
      if (member.gmax) {
        lines.push('Gigantamax: Yes')
      }
      if (member.shiny) {
        lines.push('Shiny: Yes')
      }
      for (const moveSlug of member.moves) {
        lines.push(`- ${formatSlug(moveSlug)}`)
      }
      return lines.join('\n')
    })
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
  const noGender = leftRaw.replace(/\s*\([mf]\)\s*$/i, '').trim()

  const parenMatch = noGender.match(/\(([^()]+)\)\s*$/)
  const speciesText = parenMatch ? parenMatch[1].trim() : noGender

  return { speciesText, item }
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

    const { speciesText, item } = parseFirstLine(lines[0])
    const resolvedSlug = resolveShowdownSpecies(speciesText)
    if (!resolvedSlug) {
      skipped += 1
      continue
    }

    let abilitySlug = null
    let level = 50
    let gmax = false
    let shiny = false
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
      }
      // Safely ignore EVs:, IVs:, Nature, Tera Type:, Happiness:, etc.
    }

    const member = createMember(resolvedSlug, {
      abilitySlug,
      level,
      item,
      moves,
      gmax,
      shiny,
    })
    if (member) {
      members.push(member)
    } else {
      skipped += 1
    }
  }

  return { members, skipped }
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
      return compact
    }),
  }
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  return bytesToBase64Url(bytes)
}

/**
 * Decodes and sanitizes a ?team= base64url parameter. Returns null if invalid.
 */
export function decodeTeamParam(encoded) {
  if (!encoded || typeof encoded !== 'string' || encoded.length > 8192) {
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
      ma.moves.some((mv, idx) => mv !== mb.moves[idx])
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
