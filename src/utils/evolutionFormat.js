import { formatSlug } from '../services/pokeapi'
import { getMoveDisplayName } from '../services/nameSearch'
import { EVOLUTION_OVERRIDES } from '../data/evolutionOverrides'

// Gen 8/9 triggers that carry their own condition
const NEWER_TRIGGERS = [
  'three-critical-hits',
  'take-damage',
  'recoil-damage',
  'agile-style-move',
  'strong-style-move',
  'use-move',
  'tower-of-darkness',
  'tower-of-waters',
]

// Picks the cleanest evolution detail entry when PokéAPI lists multiple legacy/modern methods
// (e.g. Leafeon's 3 location entries + 1 Leaf Stone, or Sylveon's affection + happiness entries).
export function pickPrimaryDetail(details) {
  if (!Array.isArray(details) || details.length === 0) return null
  if (details.length === 1) return details[0]

  const itemDetail = details.find((d) => d.trigger === 'use-item' && d.itemSlug)
  if (itemDetail) return itemDetail

  const nonLocation = details.filter(
    (d) =>
      d.minLevel != null ||
      d.itemSlug ||
      d.heldItemSlug ||
      d.minHappiness != null ||
      d.minAffection != null ||
      d.minBeauty != null ||
      d.trigger === 'trade' ||
      d.knownMove ||
      d.knownMoveType ||
      d.partySpeciesNames ||
      d.partyType ||
      d.tradeSpeciesNames ||
      d.needsRain ||
      d.turnUpsideDown ||
      d.relativeStats != null,
  )

  // PokéAPI appends newer-gen methods last (e.g. happiness over deprecated affection)
  if (nonLocation.length > 0) return nonLocation[nonLocation.length - 1]
  // Use newer triggers only when there is no already-supported evolution method
  const newer = details.filter(
    (d) => NEWER_TRIGGERS.includes(d.trigger) || d.minSteps != null,
  )
  if (newer.length > 0) return newer[newer.length - 1]
  return details[details.length - 1]
}

// Replaces {placeholders} in a localized badge template
function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match)
}

// Generic labels for Gen 8/9 triggers; returns null if PokéAPI omits required data
function newerTriggerLabel(detail, lang, tr) {
  const count = detail.minMoveCount
  const move = detail.usedMove
    ? getMoveDisplayName(detail.usedMove, lang, formatSlug(detail.usedMove))
    : null
  const damage = detail.minDamageTaken
  switch (detail.trigger) {
    case 'three-critical-hits':
      return tr.criticalHits
    case 'take-damage':
      return damage != null ? fill(tr.takeDamage, { count: damage }) : null
    case 'recoil-damage':
      return damage != null ? fill(tr.recoilDamage, { count: damage }) : null
    case 'agile-style-move':
    case 'strong-style-move':
    case 'use-move': {
      if (!move) return null
      const template = {
        'agile-style-move': tr.agileMove,
        'strong-style-move': tr.strongMove,
        'use-move': tr.useMove,
      }[detail.trigger]
      return fill(template, { move, count: count ?? 1 })
    }
    case 'tower-of-darkness':
      return tr.towerDarkness
    case 'tower-of-waters':
      return tr.towerWaters
    default:
      return null
  }
}

// The local index stores some default forms under form-specific slugs
const FORM_ALIASES = {
  'urshifu-single-strike': 'urshifu',
  'urshifu-rapid-strike': 'urshifu',
  'maushold-family-of-four': 'maushold',
  'maushold-family-of-three': 'maushold',
  'dudunsparce-two-segment': 'dudunsparce',
  'dudunsparce-three-segment': 'dudunsparce',
}

// Looks up the override for a species or one of its default forms
export function findEvolutionOverride(species) {
  if (!species) return null
  const key = Object.hasOwn(FORM_ALIASES, species)
    ? FORM_ALIASES[species]
    : species
  return Object.hasOwn(EVOLUTION_OVERRIDES, key)
    ? EVOLUTION_OVERRIDES[key]
    : null
}

// The override only replaces the generic badges when those say nothing or miss a key condition
function resolveEvolution(details, lang, t, species) {
  const generic = formatGenericTriggers(details, lang, t)
  const override = findEvolutionOverride(species)
  if (!override) return { badges: generic, override: null, applied: false }
  const applied =
    (generic.length === 1 && generic[0] === t.evoTriggers.special) ||
    Boolean(override.incomplete)
  if (!applied) return { badges: generic, override, applied }
  const badges = override.alternatives
    ? override.alternatives.map((alt) => alt.badge[lang] || alt.badge.en)
    : [(override[lang] || override.en)[0]]
  return { badges, override, applied }
}

// Badge labels plus the full explanation and item links used by the evolution tree
export function getEvolutionInfo(details, lang, t, species) {
  const { badges, override, applied } = resolveEvolution(
    details,
    lang,
    t,
    species,
  )
  if (!override) return { badges, description: null, itemSlugs: new Map() }
  const itemSlugs = new Map()
  if (applied && override.alternatives) {
    override.alternatives.forEach((alt, i) =>
      itemSlugs.set(badges[i], alt.itemSlug),
    )
  } else if (override.itemSlug) {
    itemSlugs.set(badges[0], override.itemSlug)
  }
  return {
    badges,
    description: (override[lang] || override.en)[1],
    itemSlugs,
    replaced: applied,
  }
}

// Turns normalized evolution_details into concise, localized EN / DE / JA trigger badges.
export function formatEvolutionTriggers(details, lang, t, species) {
  return resolveEvolution(details, lang, t, species).badges
}

// Formats whatever conditions PokéAPI itself provides
function formatGenericTriggers(details, lang, t) {
  const detail = pickPrimaryDetail(details)
  const tr = t.evoTriggers
  if (!detail) return [tr.special]

  const badges = []

  if (detail.minLevel != null) {
    badges.push(`${t.levelPrefix}\u00a0${detail.minLevel}`)
  }
  if (detail.trigger === 'trade') {
    badges.push(tr.trade)
  } else if (detail.trigger === 'shed') {
    badges.push(tr.shed)
  } else if (detail.trigger === 'spin') {
    badges.push(tr.spin)
  }

  const newer = newerTriggerLabel(detail, lang, tr)
  if (newer) badges.push(newer)
  if (detail.minSteps != null) {
    badges.push(
      fill(tr.steps, {
        count: detail.minSteps.toLocaleString(lang === 'ja' ? 'ja-JP' : lang),
      }),
    )
  }
  if (detail.needsMultiplayer) badges.push(tr.multiplayer)

  if (detail.itemNames) {
    badges.push(
      detail.itemNames[lang] ||
        detail.itemNames.en ||
        formatSlug(detail.itemSlug),
    )
  }
  if (detail.heldItemNames) {
    const itemName =
      detail.heldItemNames[lang] ||
      detail.heldItemNames.en ||
      formatSlug(detail.heldItemSlug)
    badges.push(tr.heldItem.replace('{item}', itemName))
  }

  if (detail.minHappiness != null) {
    badges.push(tr.friendship)
  } else if (detail.minAffection != null) {
    badges.push(tr.affection)
  }
  if (detail.minBeauty != null) {
    badges.push(tr.beauty)
  }

  if (detail.timeOfDay === 'day') badges.push(tr.day)
  else if (detail.timeOfDay === 'night') badges.push(tr.night)
  else if (detail.timeOfDay === 'dusk') badges.push(tr.dusk)
  else if (detail.timeOfDay === 'full-moon') badges.push(tr.fullMoon)

  if (detail.needsRain) badges.push(tr.rain)
  if (detail.turnUpsideDown) badges.push(tr.upsideDown)

  if (detail.relativeStats === 1) badges.push(tr.atkGtDef)
  else if (detail.relativeStats === -1) badges.push(tr.atkLtDef)
  else if (detail.relativeStats === 0) badges.push(tr.atkEqDef)

  // Both genders evolve the same way here; the gender only decides the resulting form
  const bothGenders =
    detail.trigger === 'recoil-damage' &&
    details.some(
      (d) => d.trigger === 'recoil-damage' && d.gender !== detail.gender,
    )
  if (!bothGenders) {
    if (detail.gender === 1) badges.push('♀')
    else if (detail.gender === 2) badges.push('♂')
  }

  if (detail.knownMove) {
    badges.push(formatSlug(detail.knownMove))
  }
  if (detail.knownMoveType) {
    const typeName =
      t.types[detail.knownMoveType] ?? formatSlug(detail.knownMoveType)
    badges.push(tr.moveType.replace('{type}', typeName))
  }

  if (detail.partySpeciesNames) {
    const name = detail.partySpeciesNames[lang] || detail.partySpeciesNames.en
    badges.push(tr.withSpecies.replace('{name}', name))
  }
  if (detail.partyType) {
    const typeName = t.types[detail.partyType] ?? formatSlug(detail.partyType)
    badges.push(tr.partyType.replace('{type}', typeName))
  }
  if (detail.tradeSpeciesNames) {
    const name = detail.tradeSpeciesNames[lang] || detail.tradeSpeciesNames.en
    badges.push(tr.withSpecies.replace('{name}', name))
  }

  const unique = [...new Set(badges)]
  return unique.length > 0 ? unique : [tr.special]
}
