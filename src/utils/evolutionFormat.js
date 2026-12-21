import { formatSlug } from '../services/pokeapi'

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
  return details[details.length - 1]
}

// Turns normalized evolution_details into concise, localized EN / DE / JA trigger badges.
export function formatEvolutionTriggers(details, lang, t) {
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

  if (detail.gender === 1) badges.push('♀')
  else if (detail.gender === 2) badges.push('♂')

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
