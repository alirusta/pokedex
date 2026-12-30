import { getTypeEffectiveness } from '../utils/typeChart'

const RECOVERY_MOVES = new Set([
  'roost',
  'recover',
  'synthesis',
  'softboiled',
  'slackoff',
  'moonlight',
  'morningsun',
  'shoreup',
  'rest',
  'milkdrink',
  'wish',
  'healorder',
  'strengthsap',
])

const STATUS_MOVES = {
  thunderwave: 'par',
  glare: 'par',
  stunspore: 'par',
  willowisp: 'brn',
  toxic: 'tox',
  poisonpowder: 'psn',
  sleeppowder: 'slp',
  spore: 'slp',
  hypnosis: 'slp',
  yawn: 'slp',
}

const SETUP_MOVES = new Set([
  'swordsdance',
  'dragondance',
  'nastyplot',
  'calmmind',
  'quiverdance',
  'shellsmash',
  'bulkup',
  'irondefense',
  'agility',
  'coil',
  'workup',
  'growth',
  'tailglow',
  'shiftgear',
  'victorydance',
])

function parseHpRatio(condition) {
  if (!condition || condition.endsWith(' fnt')) return 0
  const [hpPart] = condition.split(' ')
  const [cur, max] = hpPart.split('/').map(Number)
  if (!Number.isFinite(cur) || !Number.isFinite(max) || max <= 0) return 1
  return Math.max(0, Math.min(1, cur / max))
}

function getTypesLower(dex, speciesName) {
  const sp = dex.species.get(speciesName)
  return (sp?.types ?? ['Normal']).map((t) => t.toLowerCase())
}

function defensiveRisk(myTypes, oppTypes) {
  let worst = 1
  for (const atk of oppTypes) {
    const mult = getTypeEffectiveness(atk, myTypes)
    if (mult > worst) worst = mult
  }
  return worst
}

function offensivePresence(myTypes, oppTypes) {
  let best = 1
  for (const atk of myTypes) {
    const mult = getTypeEffectiveness(atk, oppTypes)
    if (mult > best) best = mult
  }
  return best
}

function statusImmune(statusCode, targetTypes) {
  if (statusCode === 'brn') return targetTypes.includes('fire')
  if (statusCode === 'par') return targetTypes.includes('electric')
  if (statusCode === 'tox' || statusCode === 'psn') {
    return targetTypes.includes('poison') || targetTypes.includes('steel')
  }
  return false
}

function scoreMove(moveSlot, selfMon, selfTypes, oppMon, oppTypes, dex) {
  const move = dex.moves.get(moveSlot.id || moveSlot.move)
  if (!move?.exists) return 10

  const id = move.id
  const selfHp = parseHpRatio(selfMon?.condition)
  const oppHp = oppMon ? oppMon.hpPct / 100 : 1

  if (RECOVERY_MOVES.has(id)) {
    if (selfHp < 0.45) return 155 + (0.45 - selfHp) * 120
    if (selfHp < 0.65) return 65
    return 5
  }

  if (STATUS_MOVES[id]) {
    if (oppMon?.status || statusImmune(STATUS_MOVES[id], oppTypes)) return 4
    return selfHp > 0.4 ? 105 : 40
  }

  if (SETUP_MOVES.has(id)) {
    if (selfHp > 0.65 && oppHp > 0.35) return 112
    return 18
  }

  if (move.category === 'Status') {
    return id === 'protect' ? (selfHp < 0.5 ? 45 : 22) : 35
  }

  const moveType = (move.type || 'Normal').toLowerCase()
  const eff = getTypeEffectiveness(moveType, oppTypes)
  if (eff === 0) return 1

  let power = move.basePower || 0
  if (power === 0) power = move.damage ? 60 : 50
  if (move.multihit) {
    const avgHits = Array.isArray(move.multihit) ? 3 : move.multihit
    power *= avgHits * 0.85
  }

  const stab = selfTypes.includes(moveType) ? 1.5 : 1
  const acc = move.accuracy === true ? 1 : Math.max(0.5, move.accuracy / 100)

  const atkStat = selfMon?.stats?.atk ?? 100
  const spaStat = selfMon?.stats?.spa ?? 100
  const fit =
    move.category === 'Physical'
      ? atkStat >= spaStat
        ? 1.12
        : 0.88
      : spaStat >= atkStat
        ? 1.12
        : 0.88

  let score = power * eff * stab * acc * fit

  // Priority finisher when opponent is low on HP
  if ((move.priority ?? 0) > 0 && oppHp < 0.35) {
    score += 75
  }
  // Slight preference for high-damage finishers on weakened targets
  if (oppHp < 0.3 && eff >= 1 && power >= 65) {
    score += 30
  }
  return score
}

function pickBestSwitchIndex(request, oppTypes, dex) {
  const team = request.side?.pokemon ?? []
  let bestIdx = -1
  let bestScore = -Infinity

  for (let i = 0; i < team.length; i++) {
    const mon = team[i]
    if (mon.active || mon.condition?.endsWith(' fnt')) continue
    const hpRatio = parseHpRatio(mon.condition)
    if (hpRatio <= 0) continue

    const speciesName = mon.details.split(',')[0].trim()
    const myTypes = getTypesLower(dex, speciesName)
    const risk = defensiveRisk(myTypes, oppTypes)
    const offense = offensivePresence(myTypes, oppTypes)

    // Prefer resistant + super-effective healthy teammates
    const score = (2 / Math.max(0.25, risk)) * 30 + offense * 28 + hpRatio * 35
    if (score > bestScore) {
      bestScore = score
      bestIdx = i
    }
  }
  return { index: bestIdx, score: bestScore }
}

/**
 * Smart plain-JS Battle AI. Always returns a legal @pkmn/sim choice string
 * (or null when request.wait is true) so a battle can never softlock.
 */
export function chooseAiAction(request, battleState, dex, sideId, memory = {}) {
  if (!request || request.wait) return null
  if (request.teamPreview) return 'default'

  const oppSideId = sideId === 'p1' ? 'p2' : 'p1'
  const oppSide = battleState?.sides?.[oppSideId]
  const oppMon = oppSide?.pokemon?.[oppSide.activeIndex] ?? null
  const oppTypes = oppMon?.types?.length
    ? oppMon.types.map((t) => t.toLowerCase())
    : ['normal']

  // Forced switch after fainting or pivot move
  if (request.forceSwitch) {
    const { index } = pickBestSwitchIndex(request, oppTypes, dex)
    if (index >= 0) {
      memory.lastSwitchTurn = battleState?.turn ?? 0
      return `switch ${index + 1}`
    }
    const fallback = (request.side?.pokemon ?? []).findIndex(
      (p) => !p.active && !p.condition?.endsWith(' fnt'),
    )
    return fallback >= 0 ? `switch ${fallback + 1}` : 'default'
  }

  const active = request.active?.[0]
  if (!active || !Array.isArray(active.moves) || active.moves.length === 0) {
    return 'default'
  }

  const selfMon =
    request.side?.pokemon?.find((p) => p.active) ?? request.side?.pokemon?.[0]
  const selfSpecies = selfMon?.details?.split(',')[0]?.trim() || ''
  const selfTypes = getTypesLower(dex, selfSpecies)

  // Score every enabled move
  let bestMoveIdx = -1
  let bestMoveScore = -Infinity
  let hasSuperEffective = false

  for (let i = 0; i < active.moves.length; i++) {
    const m = active.moves[i]
    if (m.disabled) continue
    const s = scoreMove(m, selfMon, selfTypes, oppMon, oppTypes, dex)
    const moveData = dex.moves.get(m.id || m.move)
    if (
      moveData?.category !== 'Status' &&
      getTypeEffectiveness(
        (moveData?.type || 'Normal').toLowerCase(),
        oppTypes,
      ) > 1
    ) {
      hasSuperEffective = true
    }
    // Tiny jitter breaks identical ties naturally
    const jitter = Math.random() * 4
    if (s + jitter > bestMoveScore) {
      bestMoveScore = s + jitter
      bestMoveIdx = i
    }
  }

  // Smart switching on severe defensive disadvantage with anti-loop cooldown
  const turn = battleState?.turn ?? 0
  const turnsSinceSwitch = turn - (memory.lastSwitchTurn ?? -99)
  const risk = defensiveRisk(selfTypes, oppTypes)
  const selfHp = parseHpRatio(selfMon?.condition)

  if (
    !active.trapped &&
    turnsSinceSwitch >= 2 &&
    risk >= 2 &&
    !hasSuperEffective &&
    bestMoveScore < 130 &&
    selfHp > 0.2
  ) {
    const { index: switchIdx } = pickBestSwitchIndex(request, oppTypes, dex)
    if (switchIdx >= 0) {
      const candidate = request.side.pokemon[switchIdx]
      const candTypes = getTypesLower(
        dex,
        candidate.details.split(',')[0].trim(),
      )
      const candRisk = defensiveRisk(candTypes, oppTypes)
      if (candRisk <= 1 && parseHpRatio(candidate.condition) > 0.45) {
        memory.lastSwitchTurn = turn
        return `switch ${switchIdx + 1}`
      }
    }
  }

  // Guaranteed legal fallback
  if (bestMoveIdx < 0) {
    const anyEnabled = active.moves.findIndex((m) => !m.disabled)
    if (anyEnabled >= 0) {
      bestMoveIdx = anyEnabled
    } else if (!active.trapped) {
      const { index } = pickBestSwitchIndex(request, oppTypes, dex)
      if (index >= 0) return `switch ${index + 1}`
    } else {
      return 'move 1'
    }
  }

  // Dynamax turns status moves into Max Guard, so save it for an attack
  const chosen = active.moves[bestMoveIdx]
  const chosenMove = dex.moves.get(chosen.id || chosen.move)
  let suffix = ''
  if (active.canMegaEvo) suffix = ' mega'
  else if (active.canUltraBurst) suffix = ' ultra'
  else if (active.canDynamax && chosenMove.category !== 'Status')
    suffix = ' dynamax'

  return `move ${bestMoveIdx + 1}${suffix}`
}
