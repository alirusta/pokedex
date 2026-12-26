import moveNames from '../data/moveNames.json'

export const MAX_STEP_QUANTITY = 99
const MAX_MOVES = 4

// Item step quantity: whole number 1–99; missing or invalid counts as 1
export function clampQuantity(value) {
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    typeof value === 'boolean'
  )
    return 1
  const num = Math.round(Number(value))
  if (!Number.isFinite(num)) return 1
  return Math.min(MAX_STEP_QUANTITY, Math.max(1, num))
}

const norm = (text) =>
  String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()

// Move name (EN / DE / JA) or slug -> slug, for reading older steps that only stored a label
let nameToSlug = null
function lookupMove(name) {
  if (!nameToSlug) {
    nameToSlug = new Map()
    for (const [slug, names] of Object.entries(moveNames)) {
      nameToSlug.set(slug, slug)
      for (const n of names) if (n) nameToSlug.set(norm(n), slug)
    }
  }
  return nameToSlug.get(norm(name)) ?? null
}

// Label shapes written by the training plan composer, in every language
const LEARN_FORGET = [
  /^Learn (.+) \(forget (.+)\)$/i,
  /^(.+) lernen \((.+) verlernen\)$/i,
  /^(.+)を覚える（(.+)を忘れる）$/,
]
const LEARN = [/^Learn (.+)$/i, /^(.+) lernen$/i, /^(.+)を覚える$/]
const TEACH = [
  /^Teach (.+) \(TM\/HM\)$/i,
  /^(.+) beibringen \(TM\/VM\)$/i,
  /^(.+)を覚えさせる（わざマシン）$/,
]

function matchFirst(label, patterns) {
  for (const re of patterns) {
    const m = label.match(re)
    if (m) return m
  }
  return null
}

// Move a level-up / TM step teaches: stored slug, else recovered from its label
export function stepLearnedMove(step) {
  if (step.kind !== 'levelMove' && step.kind !== 'tm') return null
  if (typeof step.move === 'string' && step.move) return step.move
  const label = String(step.label ?? '').trim()
  const patterns = step.kind === 'tm' ? TEACH : [...LEARN_FORGET, ...LEARN]
  const m = matchFirst(label, patterns)
  return lookupMove(m ? m[1] : label)
}

// Move a level-up step forgets: stored slug, else recovered from an older label
export function stepForgottenMove(step) {
  if (step.kind !== 'levelMove') return null
  if (typeof step.forgetMove === 'string' && step.forgetMove)
    return step.forgetMove
  const m = matchFirst(String(step.label ?? '').trim(), LEARN_FORGET)
  return m ? lookupMove(m[2]) : null
}

/**
 * Moves the Pokémon is expected to know right before plan step `beforeIndex`:
 * its equipped moves, plus moves taught by earlier level-up / TM steps,
 * minus moves those steps forgot. A full set of 4 only learns a new move
 * when one is forgotten.
 */
export function expectedKnownMoves(currentMoves, steps, beforeIndex) {
  const known = []
  for (const m of currentMoves ?? []) {
    if (typeof m === 'string' && m && !known.includes(m)) known.push(m)
  }
  const end = Math.min(beforeIndex ?? steps.length, steps.length)
  for (let i = 0; i < end; i += 1) {
    const step = steps[i]
    if (!step || (step.kind !== 'levelMove' && step.kind !== 'tm')) continue
    const forgotten = stepForgottenMove(step)
    const learned = stepLearnedMove(step)
    const hadRoom = known.length < MAX_MOVES
    if (forgotten) {
      const idx = known.indexOf(forgotten)
      if (idx >= 0) known.splice(idx, 1)
    }
    if (learned && !known.includes(learned) && (hadRoom || forgotten)) {
      known.push(learned)
    }
  }
  return known.slice(0, MAX_MOVES)
}
