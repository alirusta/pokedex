// Official Gen 6+ 18-type effectiveness chart (zero API calls).
// Maps attacking type -> { defendingType: multiplier } for non-1x matchups.
export const ALL_TYPES = [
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
]

const TYPE_CHART = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: {
    fire: 0.5,
    water: 0.5,
    grass: 2,
    ice: 2,
    bug: 2,
    rock: 0.5,
    dragon: 0.5,
    steel: 2,
  },
  water: {
    fire: 2,
    water: 0.5,
    grass: 0.5,
    ground: 2,
    rock: 2,
    dragon: 0.5,
  },
  electric: {
    water: 2,
    electric: 0.5,
    grass: 0.5,
    ground: 0,
    flying: 2,
    dragon: 0.5,
  },
  grass: {
    fire: 0.5,
    water: 2,
    grass: 0.5,
    poison: 0.5,
    ground: 2,
    flying: 0.5,
    bug: 0.5,
    rock: 2,
    dragon: 0.5,
    steel: 0.5,
  },
  ice: {
    fire: 0.5,
    water: 0.5,
    grass: 2,
    ice: 0.5,
    ground: 2,
    flying: 2,
    dragon: 2,
    steel: 0.5,
  },
  fighting: {
    normal: 2,
    ice: 2,
    poison: 0.5,
    flying: 0.5,
    psychic: 0.5,
    bug: 0.5,
    rock: 2,
    ghost: 0,
    dark: 2,
    steel: 2,
    fairy: 0.5,
  },
  poison: {
    grass: 2,
    poison: 0.5,
    ground: 0.5,
    rock: 0.5,
    ghost: 0.5,
    steel: 0,
    fairy: 2,
  },
  ground: {
    fire: 2,
    electric: 2,
    grass: 0.5,
    poison: 2,
    flying: 0,
    bug: 0.5,
    rock: 2,
    steel: 2,
  },
  flying: {
    electric: 0.5,
    grass: 2,
    fighting: 2,
    bug: 2,
    rock: 0.5,
    steel: 0.5,
  },
  psychic: {
    fighting: 2,
    poison: 2,
    psychic: 0.5,
    dark: 0,
    steel: 0.5,
  },
  bug: {
    fire: 0.5,
    grass: 2,
    fighting: 0.5,
    poison: 0.5,
    flying: 0.5,
    psychic: 2,
    ghost: 0.5,
    dark: 2,
    steel: 0.5,
    fairy: 0.5,
  },
  rock: {
    fire: 2,
    ice: 2,
    fighting: 0.5,
    ground: 0.5,
    flying: 2,
    bug: 2,
    steel: 0.5,
  },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: {
    fire: 0.5,
    water: 0.5,
    electric: 0.5,
    ice: 2,
    rock: 2,
    steel: 0.5,
    fairy: 2,
  },
  fairy: {
    fire: 0.5,
    fighting: 2,
    poison: 0.5,
    dragon: 2,
    dark: 2,
    steel: 0.5,
  },
}

// Defensive ability immunities
const ABILITY_IMMUNITIES = {
  levitate: 'ground',
  'earth-eater': 'ground',
  'water-absorb': 'water',
  'storm-drain': 'water',
  'dry-skin': 'water',
  'volt-absorb': 'electric',
  'lightning-rod': 'electric',
  'motor-drive': 'electric',
  'flash-fire': 'fire',
  'well-baked-body': 'fire',
  'sap-sipper': 'grass',
}

export function getTypeEffectiveness(attackType, defendType) {
  return TYPE_CHART[attackType]?.[defendType] ?? 1
}

export function getDefensiveMultiplier(
  attackType,
  defendTypes,
  abilitySlug = null,
) {
  if (abilitySlug && ABILITY_IMMUNITIES[abilitySlug] === attackType) return 0
  let mult = 1
  for (const defendType of defendTypes) {
    mult *= getTypeEffectiveness(attackType, defendType)
  }
  if (abilitySlug === 'dry-skin' && attackType === 'fire') {
    mult *= 1.25
  }
  return mult
}

/**
 * Computes 18-type defensive weakness/resistance counts and offensive
 * super-effective coverage (from equipped damaging moves) for a team.
 */
export function analyzeTeamTypes(members, bySlug, moveDetails) {
  const loadedMembers = []
  let hasDamagingMoves = false

  for (const member of members) {
    const slug = member.formSlug || member.slug
    const info = bySlug[slug]
    const damagingTypes = new Set()

    for (const moveSlug of member.moves) {
      const detail = moveDetails[moveSlug]
      if (detail && detail.damageClass !== 'status' && detail.type) {
        damagingTypes.add(detail.type)
        hasDamagingMoves = true
      }
    }

    if (info?.status === 'ok' && Array.isArray(info.types)) {
      loadedMembers.push({
        types: info.types,
        abilitySlug: member.abilitySlug || info.abilities?.[0]?.slug || null,
        damagingTypes,
      })
    } else if (damagingTypes.size > 0) {
      loadedMembers.push({
        types: null,
        abilitySlug: null,
        damagingTypes,
      })
    }
  }

  let offensiveCoveredCount = 0
  const sharedWeaknesses = []

  const rows = ALL_TYPES.map((type) => {
    let weak = 0
    let resist = 0
    let immune = 0
    let superEffective = 0

    for (const m of loadedMembers) {
      if (m.types) {
        const mult = getDefensiveMultiplier(type, m.types, m.abilitySlug)
        if (mult === 0) immune += 1
        else if (mult < 1) resist += 1
        else if (mult > 1) weak += 1
      }
      for (const moveType of m.damagingTypes) {
        if (getTypeEffectiveness(moveType, type) > 1) {
          superEffective += 1
          break
        }
      }
    }

    const resistTotal = resist + immune
    const isGap = weak >= 3 || (weak >= 2 && resistTotal === 0)
    if (isGap) {
      sharedWeaknesses.push({ type, weak, resistTotal })
    }
    if (superEffective > 0) {
      offensiveCoveredCount += 1
    }

    return {
      type,
      weak,
      resist,
      immune,
      resistTotal,
      superEffective,
      isGap,
    }
  })

  sharedWeaknesses.sort(
    (a, b) => b.weak - a.weak || a.resistTotal - b.resistTotal,
  )

  return {
    rows,
    loadedCount: loadedMembers.filter((m) => m.types !== null).length,
    totalCount: members.length,
    hasDamagingMoves,
    offensiveCoveredCount,
    sharedWeaknesses,
  }
}

/**
 * One Pokémon's matchups from its types: defensive 4x/2x weaknesses,
 * 1/2x, 1/4x resistances and 0x immunities, plus the types its STAB hits for 2x.
 */
export function getPokemonMatchups(types, abilitySlug = null) {
  const defendTypes = (types ?? []).filter(Boolean)
  const result = {
    weak4: [],
    weak2: [],
    resistHalf: [],
    resistQuarter: [],
    immune: [],
    stab: [],
  }
  if (!defendTypes.length) return result

  for (const attackType of ALL_TYPES) {
    const mult = getDefensiveMultiplier(attackType, defendTypes, abilitySlug)
    if (mult >= 4) result.weak4.push(attackType)
    else if (mult > 1) result.weak2.push(attackType)
    else if (mult === 0) result.immune.push(attackType)
    else if (mult <= 0.25) result.resistQuarter.push(attackType)
    else if (mult < 1) result.resistHalf.push(attackType)
  }

  for (const defendType of ALL_TYPES) {
    if (
      defendTypes.some((stab) => getTypeEffectiveness(stab, defendType) > 1)
    ) {
      result.stab.push(defendType)
    }
  }
  return result
}

// Team offense from STAB only: for each defending type, how many members hit it super-effectively
export function getTeamStabCoverage(memberTypes) {
  return ALL_TYPES.map((defendType) => ({
    type: defendType,
    count: memberTypes.filter((types) =>
      (types ?? []).some((stab) => getTypeEffectiveness(stab, defendType) > 1),
    ).length,
  }))
}
