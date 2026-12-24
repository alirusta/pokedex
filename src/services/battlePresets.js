import { getEntryBySlug, getSpeciesById } from './pokemonSearch'

const SPRITE_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon'
const SHOWDOWN_SPRITE_BASE = 'https://play.pokemonshowdown.com/sprites'

export function frontSpriteUrl(dexId, shiny = false) {
  return `${SPRITE_BASE}/${shiny ? 'shiny/' : ''}${dexId}.png`
}

export function backSpriteUrl(dexId, shiny = false) {
  return `${SPRITE_BASE}/back/${shiny ? 'shiny/' : ''}${dexId}.png`
}

export function showdownSpriteUrl(spriteSlug, back = false, shiny = false) {
  const dir = `gen5${back ? '-back' : ''}${shiny ? '-shiny' : ''}`
  return `${SHOWDOWN_SPRITE_BASE}/${dir}/${spriteSlug}.png`
}

// Resolves a localized Pokémon name from pokemonIndex.json, preferring exact form slugs
// (e.g. "Charizard-Mega-X") over the base species dex id so Mega/Primal/regional forms localize cleanly.
export function getLocalizedSpeciesName(dexId, fallbackName, lang) {
  if (fallbackName) {
    const slug = fallbackName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const bySlug = getEntryBySlug(slug)
    if (bySlug?.names?.[lang]) return bySlug.names[lang]
  }
  const byId = dexId ? getSpeciesById(dexId) : null
  if (byId?.names?.[lang]) return byId.names[lang]
  return fallbackName || byId?.names?.en || 'Pokémon'
}

// Four curated starter demo teams so players can battle immediately even with an empty Team Lab
export const STARTER_TEAMS = [
  {
    id: 'preset:kanto-icons',
    preset: true,
    names: {
      en: 'Kanto Icons',
      de: 'Kanto-Ikonen',
      ja: 'カントーの象徴',
    },
    members: [
      {
        uid: 'kanto-1',
        slug: 'charizard',
        speciesId: 6,
        spriteId: 6,
        formSlug: null,
        abilitySlug: 'blaze',
        level: 50,
        item: 'Charizardite Y',
        moves: ['flamethrower', 'air-slash', 'solar-beam', 'roost'],
        gmax: false,
      },
      {
        uid: 'kanto-2',
        slug: 'blastoise',
        speciesId: 9,
        spriteId: 9,
        formSlug: null,
        abilitySlug: 'torrent',
        level: 50,
        item: 'Leftovers',
        moves: ['surf', 'ice-beam', 'dark-pulse', 'flash-cannon'],
        gmax: false,
      },
      {
        uid: 'kanto-3',
        slug: 'venusaur',
        speciesId: 3,
        spriteId: 3,
        formSlug: null,
        abilitySlug: 'overgrow',
        level: 50,
        item: 'Black Sludge',
        moves: ['giga-drain', 'sludge-bomb', 'earth-power', 'synthesis'],
        gmax: false,
      },
      {
        uid: 'kanto-4',
        slug: 'pikachu',
        speciesId: 25,
        spriteId: 25,
        formSlug: null,
        abilitySlug: 'lightning-rod',
        level: 50,
        item: 'Light Ball',
        moves: ['thunderbolt', 'quick-attack', 'surf', 'volt-switch'],
        gmax: false,
      },
      {
        uid: 'kanto-5',
        slug: 'gengar',
        speciesId: 94,
        spriteId: 94,
        formSlug: null,
        abilitySlug: 'cursed-body',
        level: 50,
        item: 'Focus Sash',
        moves: ['shadow-ball', 'sludge-bomb', 'focus-blast', 'thunderbolt'],
        gmax: false,
      },
      {
        uid: 'kanto-6',
        slug: 'dragonite',
        speciesId: 149,
        spriteId: 149,
        formSlug: null,
        abilitySlug: 'multiscale',
        level: 50,
        item: 'Heavy-Duty Boots',
        moves: ['dragon-claw', 'extreme-speed', 'earthquake', 'roost'],
        gmax: false,
      },
    ],
  },
  {
    id: 'preset:hoenn-stars',
    preset: true,
    names: {
      en: 'Hoenn Stars',
      de: 'Hoenn-Stars',
      ja: 'ホウエンの星',
    },
    members: [
      {
        uid: 'hoenn-1',
        slug: 'swampert',
        speciesId: 260,
        spriteId: 260,
        formSlug: null,
        abilitySlug: 'torrent',
        level: 50,
        item: 'Leftovers',
        moves: ['earthquake', 'liquidation', 'ice-punch', 'protect'],
        gmax: false,
      },
      {
        uid: 'hoenn-2',
        slug: 'blaziken',
        speciesId: 257,
        spriteId: 257,
        formSlug: null,
        abilitySlug: 'speed-boost',
        level: 50,
        item: 'Life Orb',
        moves: ['flare-blitz', 'close-combat', 'thunder-punch', 'protect'],
        gmax: false,
      },
      {
        uid: 'hoenn-3',
        slug: 'gardevoir',
        speciesId: 282,
        spriteId: 282,
        formSlug: null,
        abilitySlug: 'trace',
        level: 50,
        item: 'Gardevoirite',
        moves: ['hyper-voice', 'psychic', 'mystical-fire', 'calm-mind'],
        gmax: false,
      },
      {
        uid: 'hoenn-4',
        slug: 'metagross',
        speciesId: 376,
        spriteId: 376,
        formSlug: null,
        abilitySlug: 'clear-body',
        level: 50,
        item: 'Assault Vest',
        moves: ['meteor-mash', 'bullet-punch', 'earthquake', 'ice-punch'],
        gmax: false,
      },
      {
        uid: 'hoenn-5',
        slug: 'salamence',
        speciesId: 373,
        spriteId: 373,
        formSlug: null,
        abilitySlug: 'intimidate',
        level: 50,
        item: 'Heavy-Duty Boots',
        moves: ['dragon-claw', 'dual-wingbeat', 'earthquake', 'roost'],
        gmax: false,
      },
      {
        uid: 'hoenn-6',
        slug: 'milotic',
        speciesId: 350,
        spriteId: 350,
        formSlug: null,
        abilitySlug: 'marvel-scale',
        level: 50,
        item: 'Leftovers',
        moves: ['scald', 'ice-beam', 'recover', 'toxic'],
        gmax: false,
      },
    ],
  },
  {
    id: 'preset:sinnoh-titans',
    preset: true,
    names: {
      en: 'Sinnoh Titans',
      de: 'Sinnoh-Titanen',
      ja: 'シンオウの巨人',
    },
    members: [
      {
        uid: 'sinnoh-1',
        slug: 'garchomp',
        speciesId: 445,
        spriteId: 445,
        formSlug: null,
        abilitySlug: 'rough-skin',
        level: 50,
        item: 'Rocky Helmet',
        moves: ['earthquake', 'dragon-claw', 'iron-head', 'swords-dance'],
        gmax: false,
      },
      {
        uid: 'sinnoh-2',
        slug: 'lucario',
        speciesId: 448,
        spriteId: 448,
        formSlug: null,
        abilitySlug: 'inner-focus',
        level: 50,
        item: 'Lucarionite',
        moves: ['close-combat', 'bullet-punch', 'meteor-mash', 'swords-dance'],
        gmax: false,
      },
      {
        uid: 'sinnoh-3',
        slug: 'infernape',
        speciesId: 392,
        spriteId: 392,
        formSlug: null,
        abilitySlug: 'iron-fist',
        level: 50,
        item: 'Life Orb',
        moves: ['flare-blitz', 'close-combat', 'mach-punch', 'u-turn'],
        gmax: false,
      },
      {
        uid: 'sinnoh-4',
        slug: 'togekiss',
        speciesId: 468,
        spriteId: 468,
        formSlug: null,
        abilitySlug: 'serene-grace',
        level: 50,
        item: 'Leftovers',
        moves: ['air-slash', 'dazzling-gleam', 'flamethrower', 'roost'],
        gmax: false,
      },
      {
        uid: 'sinnoh-5',
        slug: 'rotom',
        speciesId: 479,
        spriteId: 10009,
        formSlug: 'rotom-wash',
        abilitySlug: 'levitate',
        level: 50,
        item: 'Leftovers',
        moves: ['hydro-pump', 'volt-switch', 'will-o-wisp', 'thunderbolt'],
        gmax: false,
      },
      {
        uid: 'sinnoh-6',
        slug: 'weavile',
        speciesId: 461,
        spriteId: 461,
        formSlug: null,
        abilitySlug: 'pressure',
        level: 50,
        item: 'Focus Sash',
        moves: ['triple-axel', 'knock-off', 'ice-shard', 'swords-dance'],
        gmax: false,
      },
    ],
  },
  {
    id: 'preset:paldea-aces',
    preset: true,
    names: {
      en: 'Paldea Aces',
      de: 'Paldea-Asse',
      ja: 'パルデアのエース',
    },
    members: [
      {
        uid: 'paldea-1',
        slug: 'meowscarada',
        speciesId: 908,
        spriteId: 908,
        formSlug: null,
        abilitySlug: 'protean',
        level: 50,
        item: 'Focus Sash',
        moves: ['flower-trick', 'knock-off', 'play-rough', 'u-turn'],
        gmax: false,
      },
      {
        uid: 'paldea-2',
        slug: 'skeledirge',
        speciesId: 911,
        spriteId: 911,
        formSlug: null,
        abilitySlug: 'unaware',
        level: 50,
        item: 'Heavy-Duty Boots',
        moves: ['torch-song', 'shadow-ball', 'earth-power', 'slack-off'],
        gmax: false,
      },
      {
        uid: 'paldea-3',
        slug: 'tinkaton',
        speciesId: 959,
        spriteId: 959,
        formSlug: null,
        abilitySlug: 'mold-breaker',
        level: 50,
        item: 'Leftovers',
        moves: ['gigaton-hammer', 'play-rough', 'knock-off', 'thunder-wave'],
        gmax: false,
      },
      {
        uid: 'paldea-4',
        slug: 'annihilape',
        speciesId: 979,
        spriteId: 979,
        formSlug: null,
        abilitySlug: 'defiant',
        level: 50,
        item: 'Leftovers',
        moves: ['rage-fist', 'drain-punch', 'bulk-up', 'ice-punch'],
        gmax: false,
      },
      {
        uid: 'paldea-5',
        slug: 'ceruledge',
        speciesId: 937,
        spriteId: 937,
        formSlug: null,
        abilitySlug: 'flash-fire',
        level: 50,
        item: 'Focus Sash',
        moves: ['bitter-blade', 'shadow-sneak', 'close-combat', 'swords-dance'],
        gmax: false,
      },
      {
        uid: 'paldea-6',
        slug: 'dragapult',
        speciesId: 887,
        spriteId: 887,
        formSlug: null,
        abilitySlug: 'infiltrator',
        level: 50,
        item: 'Choice Specs',
        moves: ['draco-meteor', 'shadow-ball', 'flamethrower', 'u-turn'],
        gmax: false,
      },
    ],
  },
]
