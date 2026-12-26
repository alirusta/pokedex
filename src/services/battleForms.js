import pokemonIndex from '../data/pokemonIndex.json'
import { getEntryBySlug, getSpeciesById } from './pokemonSearch'

// Canonical held items for every Mega / Primal / Ultra transformation in pokemonIndex.json.
// Rayquaza Mega uses Dragon Ascent instead of a held stone.
const BATTLE_FORM_RULES = {
  // Gen 6–7 Mega Stones
  'venusaur-mega': { item: 'Venusaurite', badge: 'mega' },
  'charizard-mega-x': { item: 'Charizardite X', badge: 'megaX' },
  'charizard-mega-y': { item: 'Charizardite Y', badge: 'megaY' },
  'blastoise-mega': { item: 'Blastoisinite', badge: 'mega' },
  'beedrill-mega': { item: 'Beedrillite', badge: 'mega' },
  'pidgeot-mega': { item: 'Pidgeotite', badge: 'mega' },
  'alakazam-mega': { item: 'Alakazite', badge: 'mega' },
  'slowbro-mega': { item: 'Slowbronite', badge: 'mega' },
  'gengar-mega': { item: 'Gengarite', badge: 'mega' },
  'kangaskhan-mega': { item: 'Kangaskhanite', badge: 'mega' },
  'pinsir-mega': { item: 'Pinsirite', badge: 'mega' },
  'gyarados-mega': { item: 'Gyaradosite', badge: 'mega' },
  'aerodactyl-mega': { item: 'Aerodactylite', badge: 'mega' },
  'mewtwo-mega-x': { item: 'Mewtwonite X', badge: 'megaX' },
  'mewtwo-mega-y': { item: 'Mewtwonite Y', badge: 'megaY' },
  'ampharos-mega': { item: 'Ampharosite', badge: 'mega' },
  'steelix-mega': { item: 'Steelixite', badge: 'mega' },
  'scizor-mega': { item: 'Scizorite', badge: 'mega' },
  'heracross-mega': { item: 'Heracronite', badge: 'mega' },
  'houndoom-mega': { item: 'Houndoominite', badge: 'mega' },
  'tyranitar-mega': { item: 'Tyranitarite', badge: 'mega' },
  'sceptile-mega': { item: 'Sceptilite', badge: 'mega' },
  'blaziken-mega': { item: 'Blazikenite', badge: 'mega' },
  'swampert-mega': { item: 'Swampertite', badge: 'mega' },
  'gardevoir-mega': { item: 'Gardevoirite', badge: 'mega' },
  'sableye-mega': { item: 'Sablenite', badge: 'mega' },
  'mawile-mega': { item: 'Mawilite', badge: 'mega' },
  'aggron-mega': { item: 'Aggronite', badge: 'mega' },
  'medicham-mega': { item: 'Medichamite', badge: 'mega' },
  'manectric-mega': { item: 'Manectite', badge: 'mega' },
  'sharpedo-mega': { item: 'Sharpedonite', badge: 'mega' },
  'camerupt-mega': { item: 'Cameruptite', badge: 'mega' },
  'altaria-mega': { item: 'Altarianite', badge: 'mega' },
  'banette-mega': { item: 'Banettite', badge: 'mega' },
  'absol-mega': { item: 'Absolite', badge: 'mega' },
  'glalie-mega': { item: 'Glalitite', badge: 'mega' },
  'salamence-mega': { item: 'Salamencite', badge: 'mega' },
  'metagross-mega': { item: 'Metagrossite', badge: 'mega' },
  'latias-mega': { item: 'Latiasite', badge: 'mega' },
  'latios-mega': { item: 'Latiosite', badge: 'mega' },
  'rayquaza-mega': { move: 'dragon-ascent', badge: 'mega' },
  'lopunny-mega': { item: 'Lopunnite', badge: 'mega' },
  'garchomp-mega': { item: 'Garchompite', badge: 'mega' },
  'lucario-mega': { item: 'Lucarionite', badge: 'mega' },
  'abomasnow-mega': { item: 'Abomasite', badge: 'mega' },
  'gallade-mega': { item: 'Galladite', badge: 'mega' },
  'audino-mega': { item: 'Audinite', badge: 'mega' },
  'diancie-mega': { item: 'Diancite', badge: 'mega' },

  // Legends: Z-A Mega Stones
  'raichu-mega-x': { item: 'Raichunite X', badge: 'megaX' },
  'raichu-mega-y': { item: 'Raichunite Y', badge: 'megaY' },
  'clefable-mega': { item: 'Clefablite', badge: 'mega' },
  'victreebel-mega': { item: 'Victreebelite', badge: 'mega' },
  'starmie-mega': { item: 'Starminite', badge: 'mega' },
  'dragonite-mega': { item: 'Dragoninite', badge: 'mega' },
  'meganium-mega': { item: 'Meganiumite', badge: 'mega' },
  'feraligatr-mega': { item: 'Feraligite', badge: 'mega' },
  'skarmory-mega': { item: 'Skarmorite', badge: 'mega' },
  'chimecho-mega': { item: 'Chimechite', badge: 'mega' },
  'absol-mega-z': { item: 'Absolite Z', badge: 'megaZ' },
  'staraptor-mega': { item: 'Staraptite', badge: 'mega' },
  'garchomp-mega-z': { item: 'Garchompite Z', badge: 'megaZ' },
  'lucario-mega-z': { item: 'Lucarionite Z', badge: 'megaZ' },
  'froslass-mega': { item: 'Froslassite', badge: 'mega' },
  'heatran-mega': { item: 'Heatranite', badge: 'mega' },
  'darkrai-mega': { item: 'Darkranite', badge: 'mega' },
  'emboar-mega': { item: 'Emboarite', badge: 'mega' },
  'excadrill-mega': { item: 'Excadrite', badge: 'mega' },
  'scolipede-mega': { item: 'Scolipite', badge: 'mega' },
  'scrafty-mega': { item: 'Scraftinite', badge: 'mega' },
  'eelektross-mega': { item: 'Eelektrossite', badge: 'mega' },
  'chandelure-mega': { item: 'Chandelurite', badge: 'mega' },
  'golurk-mega': { item: 'Golurkite', badge: 'mega' },
  'chesnaught-mega': { item: 'Chesnaughtite', badge: 'mega' },
  'delphox-mega': { item: 'Delphoxite', badge: 'mega' },
  'greninja-mega': { item: 'Greninjite', badge: 'mega' },
  'pyroar-mega': { item: 'Pyroarite', badge: 'mega' },
  'floette-mega': { item: 'Floettite', badge: 'mega' },
  'meowstic-male-mega': { item: 'Meowsticite', badge: 'mega' },
  'meowstic-female-mega': { item: 'Meowsticite', badge: 'mega' },
  'malamar-mega': { item: 'Malamarite', badge: 'mega' },
  'barbaracle-mega': { item: 'Barbaracite', badge: 'mega' },
  'dragalge-mega': { item: 'Dragalgite', badge: 'mega' },
  'hawlucha-mega': { item: 'Hawluchanite', badge: 'mega' },
  'zygarde-mega': { item: 'Zygardite', badge: 'mega' },
  'crabominable-mega': { item: 'Crabominite', badge: 'mega' },
  'golisopod-mega': { item: 'Golisopite', badge: 'mega' },
  'drampa-mega': { item: 'Drampanite', badge: 'mega' },
  'magearna-mega': { item: 'Magearnite', badge: 'mega' },
  'magearna-original-mega': { item: 'Magearnite', badge: 'mega' },
  'zeraora-mega': { item: 'Zeraorite', badge: 'mega' },
  'falinks-mega': { item: 'Falinksite', badge: 'mega' },
  'scovillain-mega': { item: 'Scovillainite', badge: 'mega' },
  'glimmora-mega': { item: 'Glimmoranite', badge: 'mega' },
  'tatsugiri-curly-mega': { item: 'Tatsugirinite', badge: 'mega' },
  'tatsugiri-droopy-mega': { item: 'Tatsugirinite', badge: 'mega' },
  'tatsugiri-stretchy-mega': { item: 'Tatsugirinite', badge: 'mega' },
  'baxcalibur-mega': { item: 'Baxcalibrite', badge: 'mega' },

  // Primal Reversion & Ultra Burst
  'kyogre-primal': { item: 'Blue Orb', badge: 'primal' },
  'groudon-primal': { item: 'Red Orb', badge: 'primal' },
  'necrozma-ultra': { item: 'Ultranecrozium Z', badge: 'ultra' },
}

export const CURATED_ITEMS = [
  'Leftovers',
  'Life Orb',
  'Focus Sash',
  'Choice Band',
  'Choice Scarf',
  'Choice Specs',
  'Rocky Helmet',
  'Assault Vest',
  'Heavy-Duty Boots',
  'Sitrus Berry',
  'Lum Berry',
  'Yache Berry',
  'Light Ball',
  'Flame Orb',
  'Toxic Orb',
  'Eviolite',
  'Weakness Policy',
  'Air Balloon',
  'Expert Belt',
  'Black Sludge',
  'Shell Bell',
  'Quick Claw',
  'Scope Lens',
  'Bright Powder',
  'Damp Rock',
  'Heat Rock',
  'Smooth Rock',
  'Icy Rock',
  'Utility Umbrella',
  "King's Rock",
  'Red Orb',
  'Blue Orb',
  'Ultranecrozium Z',
]

function resolveBaseFromStem(formSlug, suffixPattern, fallbackSpeciesSlug) {
  const stem = formSlug.replace(suffixPattern, '')
  if (stem && stem !== formSlug && getEntryBySlug(stem)) {
    return stem
  }
  return fallbackSpeciesSlug
}

// Derived once from pokemonIndex.json so G-Max eligibility and per-base rules stay exact
const GMAX_BASE_SLUGS = new Set()
const RULES_BY_BASE = new Map()

function addBaseRule(baseSlug, rule) {
  const list = RULES_BY_BASE.get(baseSlug) ?? []
  if (!list.some((r) => r.item === rule.item && r.move === rule.move)) {
    list.push(rule)
    RULES_BY_BASE.set(baseSlug, list)
  }
}

for (const species of pokemonIndex) {
  if (!Array.isArray(species.forms)) continue
  for (const form of species.forms) {
    if (form.slug.endsWith('-gmax')) {
      const baseSlug = resolveBaseFromStem(form.slug, /-gmax$/, species.slug)
      GMAX_BASE_SLUGS.add(baseSlug)
      continue
    }
    const rule = BATTLE_FORM_RULES[form.slug]
    if (!rule) continue
    const baseSlug = resolveBaseFromStem(
      form.slug,
      /-(mega(-[xyz])?|primal|ultra)$/,
      species.slug,
    )
    addBaseRule(baseSlug, rule)
  }
}

// Dusk Mane & Dawn Wings Necrozma can also trigger Ultra Burst with Ultranecrozium Z
addBaseRule('necrozma-dusk', BATTLE_FORM_RULES['necrozma-ultra'])
addBaseRule('necrozma-dawn', BATTLE_FORM_RULES['necrozma-ultra'])

// Species-locked held items: item (lowercase English name) -> slugs allowed to hold it.
// Built from the Mega Stone / Orb rules; Ultranecrozium Z only works on the fused formes.
const ITEM_USERS = new Map()
for (const [baseSlug, rules] of RULES_BY_BASE) {
  for (const rule of rules) {
    if (!rule.item) continue
    const key = rule.item.toLowerCase()
    if (!ITEM_USERS.has(key)) ITEM_USERS.set(key, new Set())
    ITEM_USERS.get(key).add(baseSlug)
  }
}
ITEM_USERS.get('ultranecrozium z')?.delete('necrozma')

/**
 * False when an item is species-locked (Mega Stone, Red/Blue Orb, Ultranecrozium Z)
 * and this Pokémon/form cannot use it. Generic items are always allowed.
 */
export function canHoldItem(memberSlug, item) {
  const users = ITEM_USERS.get(
    String(item ?? '')
      .trim()
      .toLowerCase(),
  )
  return !users || users.has(memberSlug)
}

/**
 * If anySlug is a battle-only transformation (Mega, Primal, Ultra, G-Max),
 * returns its base species/form slug plus the pre-equipped item, move, or gmax flag.
 * Returns null for normal, regional, and permanent forms.
 */
export function resolveBattleForm(anySlug) {
  if (!anySlug || typeof anySlug !== 'string') return null
  const entry = getEntryBySlug(anySlug)
  if (!entry) return null
  const species = getSpeciesById(entry.id)
  if (!species) return null

  if (anySlug.endsWith('-gmax')) {
    return {
      baseSlug: resolveBaseFromStem(anySlug, /-gmax$/, species.slug),
      gmax: true,
    }
  }

  const rule = BATTLE_FORM_RULES[anySlug]
  if (!rule) return null

  const baseSlug = resolveBaseFromStem(
    anySlug,
    /-(mega(-[xyz])?|primal|ultra)$/,
    species.slug,
  )
  return {
    baseSlug,
    item: rule.item ?? null,
    move: rule.move ?? null,
    badge: rule.badge,
  }
}

export function isGmaxEligible(slug) {
  return GMAX_BASE_SLUGS.has(slug)
}

/**
 * Returns the active battle-transformation badge key ('mega' | 'megaX' | 'megaY' |
 * 'megaZ' | 'primal' | 'ultra') when a member meets its transformation condition.
 */
export function getActiveBattleBadge(member) {
  if (!member) return null
  const slug = member.formSlug || member.slug
  const rules = RULES_BY_BASE.get(slug)
  if (!rules) return null

  const itemNorm = String(member.item ?? '')
    .trim()
    .toLowerCase()
  const moves = Array.isArray(member.moves) ? member.moves : []

  for (const rule of rules) {
    if (rule.move && moves.includes(rule.move)) return rule.badge
    if (rule.item && itemNorm === rule.item.toLowerCase()) return rule.badge
  }
  return null
}

/**
 * Returns datalist suggestions for a slot's Held Item input,
 * putting that species' Mega Stone / Orb / Z-Crystal first if applicable.
 */
export function getItemSuggestions(memberSlug) {
  const rules = RULES_BY_BASE.get(memberSlug) ?? []
  const special = rules
    .map((r) => r.item)
    .filter((item) => item && canHoldItem(memberSlug, item))
  const seen = new Set(special)
  // Hide species-locked items (orbs, Ultranecrozium Z) this Pokémon cannot use
  return [
    ...special,
    ...CURATED_ITEMS.filter(
      (item) => !seen.has(item) && canHoldItem(memberSlug, item),
    ),
  ]
}

/**
 * Mega Evolve button state for the active P1 Pokémon:
 * 'ready' when the sim allows Mega Evolution, 'used' when it is blocked only because
 * P1 already Mega Evolved this battle (show the greyed-out reminder), else 'hidden'.
 */
export function getMegaButtonState({ canMegaEvo, p1UsedMega, mon, moves }) {
  if (canMegaEvo) return 'ready'
  if (!p1UsedMega || !mon || mon.fainted) return 'hidden'
  // Already transformed Pokémon cannot Mega Evolve again
  if (/-(mega|primal)/i.test(mon.speciesName || '')) return 'hidden'
  const slug = mon.slug || ''
  const rules = RULES_BY_BASE.get(slug) ?? []
  const item = String(mon.item?.name ?? '')
    .trim()
    .toLowerCase()
  const knowsDragonAscent = (moves ?? []).some(
    (m) => (m.id || m) === 'dragonascent' || m === 'dragon-ascent',
  )
  const eligible = rules.some((rule) => {
    if (!String(rule.badge).startsWith('mega')) return false
    if (rule.move) return knowsDragonAscent
    return Boolean(rule.item) && item === rule.item.toLowerCase()
  })
  return eligible ? 'used' : 'hidden'
}
