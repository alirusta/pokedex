// Local Trainer Card: battle record + earned badges, stored in localStorage only
import { LEGACY_KEYS, STORAGE_KEYS, readStorage } from './storageKeys'

export const MAX_TRAINER_NAME = 20

export const AVATAR_SPRITES = { male: 'ethan', female: 'lyra' }

export const BADGE_GROUP_ORDER = [
  'gym',
  'elite',
  'rivals',
  'champions',
  'worldChampions',
]

const BADGE_PNG_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/badges'

// Official PokéAPI badge sprite ids for the nine gym leader badges
const OFFICIAL = {
  brock: 1,
  misty: 2,
  ltsurge: 3,
  erika: 4,
  sabrina: 6,
  whitney: 11,
  clair: 16,
  raihan: 60,
  giovanni: 8,
}

// Custom enamel emblems: [trainerId, group, motif]
const CUSTOM = [
  ['lorelei-gen3', 'elite', 'iceCrystal'],
  ['bruno', 'elite', 'fistCrest'],
  ['agatha-gen3', 'elite', 'ghostOrb'],
  ['karen', 'elite', 'darkMoon'],
  ['rocketgrunt', 'rivals', 'rocketShield'],
  ['silver', 'rivals', 'silverShard'],
  ['n', 'rivals', 'cube'],
  ['red', 'champions', 'starCrown'],
  ['blue', 'champions', 'wingedCrest'],
  ['lance', 'champions', 'dragonFang'],
  ['steven', 'champions', 'steelDiamond'],
  ['cynthia', 'champions', 'lunarShield'],
  ['alder', 'champions', 'laurelCrown'],
  ['diantha', 'champions', 'roseGem'],
  ['leon', 'champions', 'lionCrown'],
  ['takuma', 'worldChampions', 'trophy26'],
  ['giovanni-cischke', 'worldChampions', 'trophy25'],
  ['luca-ceribelli', 'worldChampions', 'trophy24'],
  ['shohei-kimura', 'worldChampions', 'trophy23'],
  ['sanesa8724', 'worldChampions', 'ladderOne'],
  ['steez-ibanez', 'worldChampions', 'ladderCrown'],
]

export const BADGE_META = {}
for (const [id, png] of Object.entries(OFFICIAL)) {
  BADGE_META[id] = {
    group: id === 'giovanni' ? 'rivals' : 'gym',
    kind: 'official',
    imageUrl: `${BADGE_PNG_BASE}/${png}.png`,
    motif: 'gymMedal',
  }
}
for (const [id, group, motif] of CUSTOM) {
  BADGE_META[id] = {
    group,
    kind: group === 'worldChampions' ? 'worldChampion' : 'custom',
    motif,
  }
}

export function getRankKey(badgeCount) {
  if (badgeCount >= 30) return 'grandChampion'
  if (badgeCount >= 24) return 'master'
  if (badgeCount >= 16) return 'veteran'
  if (badgeCount >= 8) return 'ace'
  if (badgeCount >= 1) return 'challenger'
  return 'rookie'
}

function emptyCard() {
  return {
    trainerName: '',
    wins: 0,
    losses: 0,
    draws: 0,
    currentStreak: 0,
    bestStreak: 0,
    defeated: {},
  }
}

const isCount = (v) => Number.isInteger(v) && v >= 0

// Keep only well-formed fields; anything broken falls back to defaults
function sanitize(raw) {
  const card = emptyCard()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return card
  if (typeof raw.trainerName === 'string') {
    card.trainerName = raw.trainerName.trim().slice(0, MAX_TRAINER_NAME)
  }
  for (const key of [
    'wins',
    'losses',
    'draws',
    'currentStreak',
    'bestStreak',
  ]) {
    if (isCount(raw[key])) card[key] = raw[key]
  }
  card.bestStreak = Math.max(card.bestStreak, card.currentStreak)
  const defeated = raw.defeated
  if (defeated && typeof defeated === 'object' && !Array.isArray(defeated)) {
    for (const [id, rec] of Object.entries(defeated)) {
      if (!Object.hasOwn(BADGE_META, id)) continue
      if (!rec || typeof rec !== 'object' || !isCount(rec.wins) || rec.wins < 1)
        continue
      const formats = {}
      for (const fmt of ['6v6', '1v1']) {
        if (isCount(rec.formats?.[fmt])) formats[fmt] = rec.formats[fmt]
      }
      const date = new Date(rec.firstBeatAt)
      card.defeated[id] = {
        wins: rec.wins,
        firstBeatAt: Number.isNaN(date.getTime())
          ? new Date(0).toISOString()
          : date.toISOString(),
        formats,
      }
    }
  }
  return card
}

export function saveTrainerCard(card) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.trainerCard, JSON.stringify(card))
  } catch {
    // Storage blocked: keep the card for this session only
  }
}

// A backup's card replaces the local one, so it must at least carry a valid record
export function parseBackupTrainerCard(raw) {
  const valid = ['wins', 'losses', 'draws'].every((key) => isCount(raw?.[key]))
  return valid ? sanitize(raw) : null
}

// Returns only the sides holding a known avatar key, or null
export function parseBackupAvatars(raw) {
  const known = ['p1', 'p2']
    .map((side) => [side, raw?.[side]])
    .filter(([, value]) => Object.hasOwn(AVATAR_SPRITES, value))
  return known.length ? Object.fromEntries(known) : null
}

const AVATAR_STORAGE = { p1: 'avatar', p2: 'avatarP2' }

export function loadAvatars() {
  const read = (side, fallback) => {
    const name = AVATAR_STORAGE[side]
    const value = readStorage(STORAGE_KEYS[name], LEGACY_KEYS[name])
    return Object.hasOwn(AVATAR_SPRITES, value) ? value : fallback
  }
  const p1 = read('p1', 'male')
  return { p1, p2: read('p2', p1 === 'male' ? 'female' : 'male') }
}

export function saveAvatar(side, value) {
  try {
    window.localStorage.setItem(STORAGE_KEYS[AVATAR_STORAGE[side]], value)
  } catch {
    // Storage blocked: keep the choice for this session only
  }
}

export function loadTrainerCard() {
  try {
    const raw = readStorage(STORAGE_KEYS.trainerCard, LEGACY_KEYS.trainerCard)
    return raw ? sanitize(JSON.parse(raw)) : emptyCard()
  } catch {
    return emptyCard()
  }
}

export function saveTrainerName(card, name) {
  const next = {
    ...card,
    trainerName: String(name ?? '')
      .trim()
      .slice(0, MAX_TRAINER_NAME),
  }
  saveTrainerCard(next)
  return next
}

// Returns { card, event } where event is { trainerId, isNew, wins } | null
// awardBadge=false (preset, random or trainer team on the player side) still
// counts the win/loss but never adds a badge
export function recordBattleResult(
  card,
  { winner, opponentTrainerId, format, awardBadge = true },
) {
  const next = { ...card, defeated: { ...card.defeated } }
  let event = null
  if (winner === 'p1') {
    next.wins += 1
    next.currentStreak += 1
    next.bestStreak = Math.max(next.bestStreak, next.currentStreak)
    if (
      awardBadge &&
      opponentTrainerId &&
      Object.hasOwn(BADGE_META, opponentTrainerId)
    ) {
      const prev = next.defeated[opponentTrainerId]
      const fmt = format === '1v1' ? '1v1' : '6v6'
      next.defeated[opponentTrainerId] = {
        wins: (prev?.wins ?? 0) + 1,
        firstBeatAt: prev?.firstBeatAt ?? new Date().toISOString(),
        formats: {
          ...prev?.formats,
          [fmt]: (prev?.formats?.[fmt] ?? 0) + 1,
        },
      }
      event = {
        trainerId: opponentTrainerId,
        isNew: !prev,
        wins: next.defeated[opponentTrainerId].wins,
      }
    }
  } else if (winner === 'p2') {
    next.losses += 1
    next.currentStreak = 0
  } else {
    next.draws += 1
    next.currentStreak = 0
  }
  saveTrainerCard(next)
  return { card: next, event }
}

// Clears the record but keeps the trainer name
export function resetTrainerCard(card) {
  const next = { ...emptyCard(), trainerName: card?.trainerName ?? '' }
  saveTrainerCard(next)
  return next
}

export function countBadges(card) {
  return Object.keys(card?.defeated ?? {}).filter((id) =>
    Object.hasOwn(BADGE_META, id),
  ).length
}
