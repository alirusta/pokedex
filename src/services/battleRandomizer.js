import { loadSim } from './battleEngine'
import { getEntryBySlug, getSpeciesById } from './pokemonSearch'

const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
const LEGEND_TAGS = ['Restricted Legendary', 'Sub-Legendary', 'Mythical']

// Showdown names whose PokéAPI slug differs from a plain lowercase conversion
const SLUG_ALIASES = {
  Deoxys: 'deoxys-normal',
  Giratina: 'giratina-altered',
  Shaymin: 'shaymin-land',
  Basculin: 'basculin-red-striped',
  Tornadus: 'tornadus-incarnate',
  Thundurus: 'thundurus-incarnate',
  Landorus: 'landorus-incarnate',
  Enamorus: 'enamorus-incarnate',
  Keldeo: 'keldeo-ordinary',
  Meloetta: 'meloetta-aria',
  'Greninja-Bond': 'greninja-battle-bond',
  Pyroar: 'pyroar-male',
  Meowstic: 'meowstic-male',
  'Meowstic-F': 'meowstic-female',
  Oricorio: 'oricorio-baile',
  Lycanroc: 'lycanroc-midday',
  Minior: 'minior-red-meteor',
  Mimikyu: 'mimikyu-disguised',
  'Necrozma-Dusk-Mane': 'necrozma-dusk',
  'Necrozma-Dawn-Wings': 'necrozma-dawn',
  Toxtricity: 'toxtricity-amped',
  Eiscue: 'eiscue-ice',
  Indeedee: 'indeedee-male',
  'Indeedee-F': 'indeedee-female',
  Morpeko: 'morpeko-full-belly',
  Urshifu: 'urshifu-single-strike',
  Basculegion: 'basculegion-male',
  'Basculegion-F': 'basculegion-female',
  Oinkologne: 'oinkologne-male',
  'Oinkologne-F': 'oinkologne-female',
  Maushold: 'maushold-family-of-three',
  'Maushold-Four': 'maushold-family-of-four',
  Squawkabilly: 'squawkabilly-green-plumage',
  Palafin: 'palafin-zero',
  Tatsugiri: 'tatsugiri-curly',
  Dudunsparce: 'dudunsparce-two-segment',
  'Ogerpon-Wellspring': 'ogerpon-wellspring-mask',
  'Ogerpon-Hearthflame': 'ogerpon-hearthflame-mask',
  'Ogerpon-Cornerstone': 'ogerpon-cornerstone-mask',
}

function toSlug(name) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’.:]/g, '')
    .replace(/[^a-z0-9%]+/g, '-')
    .replace(/^-|-$/g, '')
}

function localEntry(sp) {
  const candidates = [SLUG_ALIASES[sp.name], toSlug(sp.name)]
  if (sp.name.startsWith('Tauros-Paldea')) {
    candidates.unshift(`${toSlug(sp.name)}-breed`)
  }
  if (sp.name.startsWith('Squawkabilly-')) {
    candidates.unshift(`${toSlug(sp.name)}-plumage`)
  }
  if (sp.name.startsWith('Pikachu-') && sp.forme) {
    candidates.unshift(
      sp.forme === 'Partner'
        ? 'pikachu-starter'
        : `pikachu-${toSlug(sp.forme)}-cap`,
    )
  }
  for (const slug of candidates) {
    const entry = slug && getEntryBySlug(slug)
    if (entry) return entry
  }
  // Cosmetic leftovers (Vivillon patterns, Alcremie creams...) fall back to the base species
  return getEntryBySlug(getSpeciesById(sp.num)?.slug)
}

const rand = (n) => Math.floor(Math.random() * n)
const pick = (list) => list[rand(list.length)]
function shuffle(list) {
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = rand(i + 1)
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

const isStandard = (sp) =>
  sp.exists && !sp.isNonstandard && !sp.battleOnly && sp.num > 0

const FIXED_DAMAGE = new Set([
  'seismictoss',
  'nightshade',
  'superfang',
  'naturesmadness',
  'ruination',
  'finalgambit',
  'endeavor',
])

function isDamaging(move) {
  if (FIXED_DAMAGE.has(move.id)) return true
  return (
    move.category !== 'Status' &&
    (move.basePower > 0 || Boolean(move.damage) || Boolean(move.ohko))
  )
}

// Moves a species can learn, walking prevo / base forme chains (formes often have no learnset of their own)
async function learnableMoves(dex, sp) {
  const ids = new Set()
  const queue = [sp]
  const seen = new Set()
  while (queue.length) {
    const cur = queue.shift()
    if (!cur?.exists || seen.has(cur.id)) continue
    seen.add(cur.id)
    const data = await dex.learnsets.get(cur.id)
    for (const id of Object.keys(data?.learnset ?? {})) ids.add(id)
    if (cur.prevo) queue.push(dex.species.get(cur.prevo))
    if (cur.baseSpecies && cur.baseSpecies !== cur.name) {
      queue.push(dex.species.get(cur.baseSpecies))
    }
    if (cur.changesFrom) queue.push(dex.species.get(cur.changesFrom))
  }
  return [...ids]
    .map((id) => dex.moves.get(id))
    .filter(
      (m) =>
        m.exists &&
        !m.isNonstandard &&
        !m.isZ &&
        !m.isMax &&
        m.id !== 'struggle' &&
        m.id !== 'terablast',
    )
}

function makeMember(dex, sp, set, uidPrefix, index) {
  const entry = localEntry(sp)
  const base = getSpeciesById(sp.num)
  return {
    uid: `${uidPrefix}-${index + 1}-${Math.random().toString(36).slice(2, 6)}`,
    // Default formes (Indeedee, Maushold...) use the form slug as the species slug
    slug: getEntryBySlug(base?.slug)?.slug ?? entry.slug,
    speciesId: sp.num,
    spriteId: sp.num,
    formSlug: entry.isForm ? entry.slug : null,
    simSpecies: sp.name,
    abilitySlug: dex.abilities.get(set.ability).id,
    level: 50,
    item: set.item || '',
    moves: set.moves,
    gmax: false,
    nature: set.nature,
    evs: set.evs,
    shiny: Boolean(set.shiny),
  }
}

function evSpread(kind) {
  if (kind === 'phys') return { hp: 4, atk: 252, spe: 252 }
  if (kind === 'spec') return { hp: 4, spa: 252, spe: 252 }
  if (kind === 'bulkPhys') return { hp: 252, atk: 252, spd: 4 }
  if (kind === 'bulkSpec') return { hp: 252, spa: 252, spd: 4 }
  if (kind === 'wall') return { hp: 252, def: 252, spd: 4 }
  if (kind === 'slowPhys') return { hp: 252, atk: 252, def: 4 }
  return { hp: 252, spa: 252, def: 4 }
}

function randomEvs() {
  const evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
  let total = 0
  for (const stat of shuffle(STATS)) {
    if (total >= 510) break
    const value = Math.min(252, 508 - total, rand(64) * 4)
    evs[stat] = Math.max(0, value)
    total += evs[stat]
  }
  return evs
}

// Mega stones / primal orbs / Ultra Necrozium Z keyed by the species that can use them
function gimmickItemsFor(dex, sp) {
  const found = []
  for (const item of dex.items.all()) {
    if (item.megaStone && Object.keys(item.megaStone).includes(sp.name)) {
      found.push(item.name)
    }
  }
  if (sp.name === 'Kyogre') found.push('Blue Orb')
  if (sp.name === 'Groudon') found.push('Red Orb')
  if (sp.name === 'Necrozma-Dusk-Mane' || sp.name === 'Necrozma-Dawn-Wings') {
    found.push('Ultranecrozium Z')
  }
  if (sp.name === 'Rayquaza') found.push('__dragonascent__')
  return found
}

const MAYHEM_ITEMS = [
  'Leftovers',
  'Life Orb',
  'Choice Band',
  'Choice Scarf',
  'Choice Specs',
  'Focus Sash',
  'Assault Vest',
  'Heavy-Duty Boots',
  'Rocky Helmet',
  'Sitrus Berry',
  'Lum Berry',
  'Expert Belt',
  'Muscle Band',
  'Wise Glasses',
  'Scope Lens',
  'Weakness Policy',
  'Air Balloon',
  'Black Sludge',
  'Eviolite',
  'Loaded Dice',
  'Clear Amulet',
  'Covert Cloak',
  'Shell Bell',
  'Quick Claw',
  'Bright Powder',
  'Wide Lens',
  'Zoom Lens',
  'Metronome',
  'Throat Spray',
  'Blunder Policy',
  'White Herb',
  'Mental Herb',
  'Power Herb',
  'Big Root',
  'Light Clay',
]

// ---------- Mode 1: Mayhem ----------
async function buildMayhemMon(dex, sp) {
  const learnable = await learnableMoves(dex, sp)
  const damaging = learnable.filter(isDamaging)
  if (!damaging.length) return null // e.g. Ditto only knows Transform
  const moves = []
  if (damaging.length) moves.push(pick(damaging).id)
  for (const m of shuffle(learnable)) {
    if (moves.length >= 4) break
    if (!moves.includes(m.id)) moves.push(m.id)
  }
  if (!moves.length) moves.push('tackle')
  return {
    ability: pick(Object.values(sp.abilities)),
    moves,
    nature: pick(dex.natures.all()).name,
    evs: randomEvs(),
    shiny: Math.random() < 0.125,
    learnable,
  }
}

async function generateMayhem(dex) {
  const pool = dex.species
    .all()
    .filter(
      (sp) =>
        isStandard(sp) &&
        sp.name !== 'Rockruff-Dusk' &&
        sp.name !== 'Cosmoem' &&
        isStandard(dex.species.get(sp.baseSpecies)),
    )
  const chosen = []
  const sets = []
  const usedNums = new Set()
  for (const sp of shuffle(pool)) {
    if (chosen.length >= 6) break
    if (usedNums.has(sp.num)) continue
    const set = await buildMayhemMon(dex, sp)
    if (!set) continue
    usedNums.add(sp.num)
    chosen.push(sp)
    sets.push(set)
  }

  // At most one Mega Stone / Primal Orb / Ultra Necrozium Z, only on a matching species
  const gimmickIdx = shuffle(chosen.map((_, i) => i)).find(
    (i) => gimmickItemsFor(dex, chosen[i]).length > 0,
  )
  chosen.forEach((sp, i) => {
    const gim = gimmickItemsFor(dex, sp)
    if (sp.requiredItem) {
      sets[i].item = sp.requiredItem
    } else if (i === gimmickIdx && Math.random() < 0.6) {
      const g = pick(gim)
      if (g === '__dragonascent__') {
        sets[i].item = pick(MAYHEM_ITEMS)
        if (!sets[i].moves.includes('dragonascent')) {
          sets[i].moves = ['dragonascent', ...sets[i].moves].slice(0, 4)
        }
      } else {
        sets[i].item = g
      }
    } else {
      let item = pick(MAYHEM_ITEMS)
      if (item === 'Eviolite' && !sp.nfe) item = 'Leftovers'
      if (item === 'Black Sludge' && !sp.types.includes('Poison'))
        item = 'Leftovers'
      sets[i].item = item
    }
  })
  return chosen.map((sp, i) => makeMember(dex, sp, sets[i], 'mayhem', i))
}

// ---------- Mode 2: Optimized archetypes ----------
// Compact set: [species, ability, item, moves, nature, evs]
const P = 'phys'
const S = 'spec'
const BP = 'bulkPhys'
const BS = 'bulkSpec'
const W = 'wall'
const SS = 'slowSpec'

export const ARCHETYPES = [
  {
    id: 'rain',
    names: { en: 'Rain', de: 'Regen', ja: 'あめ' },
    sets: [
      [
        'Politoed',
        'Drizzle',
        'Damp Rock',
        ['hydropump', 'weatherball', 'icebeam', 'encore'],
        'Bold',
        W,
      ],
      [
        'Basculegion',
        'Swift Swim',
        'Choice Band',
        ['wavecrash', 'shadowball', 'aquajet', 'flipturn'],
        'Adamant',
        P,
      ],
      [
        'Kingdra',
        'Swift Swim',
        'Life Orb',
        ['hydropump', 'dracometeor', 'hurricane', 'flipturn'],
        'Modest',
        S,
      ],
      [
        'Ludicolo',
        'Swift Swim',
        'Life Orb',
        ['hydropump', 'gigadrain', 'icebeam', 'surf'],
        'Modest',
        S,
      ],
      [
        'Goodra',
        'Sap Sipper',
        'Leftovers',
        ['dracometeor', 'fireblast', 'thunderbolt', 'sludgebomb'],
        'Relaxed',
        W,
      ],
      [
        'Zapdos',
        'Static',
        'Heavy-Duty Boots',
        ['thunderbolt', 'hurricane', 'roost', 'uturn'],
        'Timid',
        S,
      ],
    ],
  },
  {
    id: 'sun',
    names: { en: 'Sun', de: 'Sonne', ja: 'にほんばれ' },
    sets: [
      [
        'Torkoal',
        'Drought',
        'Heat Rock',
        ['lavaplume', 'stealthrock', 'bodypress', 'rapidspin'],
        'Bold',
        W,
      ],
      [
        'Venusaur',
        'Chlorophyll',
        'Life Orb',
        ['gigadrain', 'sludgebomb', 'earthpower', 'growth'],
        'Modest',
        S,
      ],
      [
        'Charizard',
        'Blaze',
        'Charizardite Y',
        ['fireblast', 'solarbeam', 'airslash', 'roost'],
        'Timid',
        S,
      ],
      [
        'Walking Wake',
        'Protosynthesis',
        'Choice Specs',
        ['hydrosteam', 'dracometeor', 'flamethrower', 'flipturn'],
        'Timid',
        S,
      ],
      [
        'Great Tusk',
        'Protosynthesis',
        'Booster Energy',
        ['headlongrush', 'closecombat', 'icespinner', 'rapidspin'],
        'Jolly',
        P,
      ],
      [
        'Cinderace',
        'Libero',
        'Heavy-Duty Boots',
        ['pyroball', 'uturn', 'suckerpunch', 'courtchange'],
        'Jolly',
        P,
      ],
    ],
  },
  {
    id: 'sand',
    names: { en: 'Sand', de: 'Sandsturm', ja: 'すなあらし' },
    sets: [
      [
        'Tyranitar',
        'Sand Stream',
        'Smooth Rock',
        ['stoneedge', 'crunch', 'earthquake', 'stealthrock'],
        'Adamant',
        BP,
      ],
      [
        'Excadrill',
        'Sand Rush',
        'Life Orb',
        ['earthquake', 'ironhead', 'rockslide', 'swordsdance'],
        'Adamant',
        P,
      ],
      [
        'Garchomp',
        'Rough Skin',
        'Rocky Helmet',
        ['earthquake', 'outrage', 'stoneedge', 'stealthrock'],
        'Jolly',
        P,
      ],
      [
        'Landorus-Therian',
        'Intimidate',
        'Leftovers',
        ['earthquake', 'uturn', 'stoneedge', 'stealthrock'],
        'Jolly',
        P,
      ],
      [
        'Corviknight',
        'Pressure',
        'Leftovers',
        ['bravebird', 'uturn', 'roost', 'defog'],
        'Impish',
        W,
      ],
      [
        'Rotom-Wash',
        'Levitate',
        'Leftovers',
        ['hydropump', 'voltswitch', 'thunderbolt', 'painsplit'],
        'Bold',
        W,
      ],
    ],
  },
  {
    id: 'snow',
    names: { en: 'Snow', de: 'Schnee', ja: 'ゆき' },
    sets: [
      [
        'Ninetales-Alola',
        'Snow Warning',
        'Light Clay',
        ['blizzard', 'auroraveil', 'freezedry', 'moonblast'],
        'Timid',
        S,
      ],
      [
        'Beartic',
        'Slush Rush',
        'Life Orb',
        ['iciclecrash', 'superpower', 'aquajet', 'swordsdance'],
        'Naive',
        P,
      ],
      [
        'Baxcalibur',
        'Thermal Exchange',
        'Loaded Dice',
        ['iciclespear', 'glaiverush', 'earthquake', 'iceshard'],
        'Adamant',
        P,
      ],
      [
        'Kyurem',
        'Pressure',
        'Choice Specs',
        ['freezedry', 'dracometeor', 'icebeam', 'earthpower'],
        'Timid',
        S,
      ],
      [
        'Slowking-Galar',
        'Regenerator',
        'Heavy-Duty Boots',
        ['sludgebomb', 'psychic', 'icebeam', 'slackoff'],
        'Sassy',
        BS,
      ],
      [
        'Weavile',
        'Pressure',
        'Heavy-Duty Boots',
        ['tripleaxel', 'knockoff', 'iceshard', 'swordsdance'],
        'Jolly',
        P,
      ],
    ],
  },
  {
    id: 'trickroom',
    names: { en: 'Trick Room', de: 'Bizarroraum', ja: 'トリックルーム' },
    sets: [
      [
        'Hatterene',
        'Magic Bounce',
        'Life Orb',
        ['trickroom', 'psychic', 'dazzlinggleam', 'mysticalfire'],
        'Quiet',
        SS,
      ],
      [
        'Torkoal',
        'Drought',
        'Charcoal',
        ['eruption', 'heatwave', 'earthpower', 'stealthrock'],
        'Quiet',
        SS,
      ],
      [
        'Ursaluna',
        'Guts',
        'Flame Orb',
        ['facade', 'headlongrush', 'earthquake', 'crunch'],
        'Brave',
        BP,
      ],
      [
        'Cresselia',
        'Levitate',
        'Mental Herb',
        ['trickroom', 'moonblast', 'moonlight', 'psychic'],
        'Relaxed',
        W,
      ],
      [
        'Kingambit',
        'Supreme Overlord',
        'Black Glasses',
        ['kowtowcleave', 'suckerpunch', 'ironhead', 'swordsdance'],
        'Brave',
        BP,
      ],
      [
        'Azumarill',
        'Huge Power',
        'Sitrus Berry',
        ['aquajet', 'playrough', 'liquidation', 'bellydrum'],
        'Brave',
        BP,
      ],
    ],
  },
  {
    id: 'hyperoffense',
    names: {
      en: 'Hyper Offense',
      de: 'Hyperoffensive',
      ja: 'ハイパーオフェンス',
    },
    sets: [
      [
        'Dragapult',
        'Infiltrator',
        'Choice Specs',
        ['dracometeor', 'shadowball', 'flamethrower', 'uturn'],
        'Timid',
        S,
      ],
      [
        'Garchomp',
        'Rough Skin',
        'Life Orb',
        ['earthquake', 'outrage', 'stoneedge', 'swordsdance'],
        'Jolly',
        P,
      ],
      [
        'Weavile',
        'Pressure',
        'Heavy-Duty Boots',
        ['tripleaxel', 'knockoff', 'iceshard', 'swordsdance'],
        'Jolly',
        P,
      ],
      [
        'Volcarona',
        'Flame Body',
        'Heavy-Duty Boots',
        ['quiverdance', 'fireblast', 'bugbuzz', 'gigadrain'],
        'Timid',
        S,
      ],
      [
        'Iron Valiant',
        'Quark Drive',
        'Booster Energy',
        ['moonblast', 'closecombat', 'knockoff', 'thunderbolt'],
        'Naive',
        P,
      ],
      [
        'Gholdengo',
        'Good as Gold',
        'Choice Scarf',
        ['makeitrain', 'shadowball', 'recover', 'trick'],
        'Timid',
        S,
      ],
    ],
  },
  {
    id: 'voltturn',
    names: { en: 'Volt-Turn', de: 'Volt-Turn', ja: 'ボルトチェンジ' },
    sets: [
      [
        'Rotom-Wash',
        'Levitate',
        'Leftovers',
        ['hydropump', 'voltswitch', 'thunderbolt', 'willowisp'],
        'Bold',
        W,
      ],
      [
        'Landorus-Therian',
        'Intimidate',
        'Choice Scarf',
        ['earthquake', 'uturn', 'stoneedge', 'knockoff'],
        'Jolly',
        P,
      ],
      [
        'Tornadus-Therian',
        'Regenerator',
        'Heavy-Duty Boots',
        ['hurricane', 'uturn', 'knockoff', 'heatwave'],
        'Timid',
        S,
      ],
      [
        'Scizor',
        'Technician',
        'Scizorite',
        ['bulletpunch', 'uturn', 'roost', 'swordsdance'],
        'Adamant',
        BP,
      ],
      [
        'Magnezone',
        'Magnet Pull',
        'Choice Specs',
        ['thunderbolt', 'flashcannon', 'voltswitch', 'bodypress'],
        'Modest',
        S,
      ],
      [
        'Meowscarada',
        'Protean',
        'Choice Band',
        ['flowertrick', 'knockoff', 'uturn', 'tripleaxel'],
        'Jolly',
        P,
      ],
    ],
  },
  {
    id: 'stickyweb',
    names: { en: 'Sticky Web', de: 'Klebenetz', ja: 'ねばねばネット' },
    sets: [
      [
        'Galvantula',
        'Compound Eyes',
        'Focus Sash',
        ['stickyweb', 'thunder', 'bugbuzz', 'voltswitch'],
        'Timid',
        S,
      ],
      [
        'Forretress',
        'Sturdy',
        'Leftovers',
        ['spikes', 'stealthrock', 'voltswitch', 'gyroball'],
        'Bold',
        W,
      ],
      [
        'Chandelure',
        'Flash Fire',
        'Choice Scarf',
        ['shadowball', 'fireblast', 'energyball', 'psychic'],
        'Timid',
        S,
      ],
      [
        'Kingambit',
        'Supreme Overlord',
        'Black Glasses',
        ['kowtowcleave', 'ironhead', 'suckerpunch', 'swordsdance'],
        'Jolly',
        P,
      ],
      [
        'Hawlucha',
        'Unburden',
        'Psychic Seed',
        ['acrobatics', 'closecombat', 'swordsdance', 'stoneedge'],
        'Adamant',
        P,
      ],
      [
        'Serperior',
        'Contrary',
        'Leftovers',
        ['leafstorm', 'gigadrain', 'dragontail', 'substitute'],
        'Timid',
        S,
      ],
    ],
  },
  {
    id: 'balance',
    names: { en: 'Balance', de: 'Balance', ja: 'バランス' },
    sets: [
      [
        'Toxapex',
        'Regenerator',
        'Black Sludge',
        ['scald', 'recover', 'haze', 'toxic'],
        'Bold',
        W,
      ],
      [
        'Corviknight',
        'Pressure',
        'Leftovers',
        ['bravebird', 'uturn', 'roost', 'defog'],
        'Impish',
        W,
      ],
      [
        'Slowbro',
        'Regenerator',
        'Heavy-Duty Boots',
        ['scald', 'slackoff', 'psychic', 'teleport'],
        'Bold',
        W,
      ],
      [
        'Clefable',
        'Magic Guard',
        'Leftovers',
        ['moonblast', 'softboiled', 'knockoff', 'thunderwave'],
        'Bold',
        W,
      ],
      [
        'Heatran',
        'Flash Fire',
        'Leftovers',
        ['magmastorm', 'earthpower', 'flashcannon', 'stealthrock'],
        'Calm',
        BS,
      ],
      [
        'Rillaboom',
        'Grassy Surge',
        'Choice Band',
        ['grassyglide', 'woodhammer', 'uturn', 'knockoff'],
        'Adamant',
        BP,
      ],
    ],
  },
  {
    id: 'dfs',
    names: {
      en: 'Dragon-Fairy-Steel',
      de: 'Drache-Fee-Stahl',
      ja: 'ドラゴン・フェアリー・はがね',
    },
    sets: [
      [
        'Garchomp',
        'Rough Skin',
        'Rocky Helmet',
        ['earthquake', 'dragonclaw', 'stoneedge', 'stealthrock'],
        'Jolly',
        P,
      ],
      [
        'Clefable',
        'Magic Guard',
        'Leftovers',
        ['moonblast', 'softboiled', 'knockoff', 'calmmind'],
        'Bold',
        W,
      ],
      [
        'Magnezone',
        'Magnet Pull',
        'Choice Specs',
        ['thunderbolt', 'flashcannon', 'voltswitch', 'bodypress'],
        'Modest',
        S,
      ],
      [
        'Dragapult',
        'Clear Body',
        'Choice Specs',
        ['dracometeor', 'shadowball', 'flamethrower', 'uturn'],
        'Timid',
        S,
      ],
      [
        'Primarina',
        'Liquid Voice',
        'Leftovers',
        ['moonblast', 'surf', 'icebeam', 'energyball'],
        'Timid',
        S,
      ],
      [
        'Excadrill',
        'Mold Breaker',
        'Focus Sash',
        ['earthquake', 'ironhead', 'rockslide', 'rapidspin'],
        'Jolly',
        P,
      ],
    ],
  },
  {
    id: 'bulkyoffense',
    names: {
      en: 'Bulky Offense',
      de: 'Bulky Offense',
      ja: 'バルキーオフェンス',
    },
    sets: [
      [
        'Dragonite',
        'Multiscale',
        'Heavy-Duty Boots',
        ['dragondance', 'earthquake', 'extremespeed', 'icespinner'],
        'Adamant',
        P,
      ],
      [
        'Rotom-Wash',
        'Levitate',
        'Leftovers',
        ['hydropump', 'voltswitch', 'willowisp', 'painsplit'],
        'Bold',
        W,
      ],
      [
        'Slowking',
        'Regenerator',
        'Heavy-Duty Boots',
        ['scald', 'psychic', 'slackoff', 'thunderwave'],
        'Bold',
        W,
      ],
      [
        'Gliscor',
        'Poison Heal',
        'Toxic Orb',
        ['earthquake', 'roost', 'toxic', 'knockoff'],
        'Impish',
        W,
      ],
      [
        'Scizor',
        'Technician',
        'Choice Band',
        ['bulletpunch', 'uturn', 'closecombat', 'knockoff'],
        'Adamant',
        BP,
      ],
      [
        'Kyurem',
        'Pressure',
        'Choice Specs',
        ['freezedry', 'dracometeor', 'icebeam', 'earthpower'],
        'Timid',
        S,
      ],
    ],
  },
  {
    id: 'screens',
    names: {
      en: 'Dual Screens HO',
      de: 'Dual-Screens HO',
      ja: 'デュアルウォール HO',
    },
    sets: [
      [
        'Grimmsnarl',
        'Prankster',
        'Light Clay',
        ['reflect', 'lightscreen', 'spiritbreak', 'thunderwave'],
        'Careful',
        W,
      ],
      [
        'Azumarill',
        'Huge Power',
        'Sitrus Berry',
        ['aquajet', 'playrough', 'liquidation', 'bellydrum'],
        'Adamant',
        BP,
      ],
      [
        'Volcarona',
        'Flame Body',
        'Heavy-Duty Boots',
        ['quiverdance', 'fireblast', 'bugbuzz', 'gigadrain'],
        'Timid',
        S,
      ],
      [
        'Haxorus',
        'Mold Breaker',
        'Lum Berry',
        ['dragondance', 'outrage', 'earthquake', 'poisonjab'],
        'Jolly',
        P,
      ],
      [
        'Lucario',
        'Inner Focus',
        'Lucarionite',
        ['closecombat', 'meteormash', 'extremespeed', 'swordsdance'],
        'Jolly',
        P,
      ],
      [
        'Armarouge',
        'Flash Fire',
        'Choice Specs',
        ['psychic', 'armorcannon', 'psyshock', 'focusblast'],
        'Timid',
        S,
      ],
    ],
  },
  {
    id: 'hazards',
    names: { en: 'Hazard Stack', de: 'Hazard-Stack', ja: '設置技スタック' },
    sets: [
      [
        'Skarmory',
        'Sturdy',
        'Rocky Helmet',
        ['stealthrock', 'spikes', 'roost', 'bravebird'],
        'Impish',
        W,
      ],
      [
        'Samurott-Hisui',
        'Sharpness',
        'Focus Sash',
        ['ceaselessedge', 'razorshell', 'knockoff', 'sacredsword'],
        'Jolly',
        P,
      ],
      [
        'Ting-Lu',
        'Vessel of Ruin',
        'Leftovers',
        ['stealthrock', 'earthquake', 'ruination', 'whirlwind'],
        'Careful',
        W,
      ],
      [
        'Glimmora',
        'Toxic Debris',
        'Focus Sash',
        ['mortalspin', 'powergem', 'earthpower', 'sludgebomb'],
        'Timid',
        S,
      ],
      [
        'Garchomp',
        'Rough Skin',
        'Rocky Helmet',
        ['earthquake', 'stealthrock', 'dragontail', 'stoneedge'],
        'Jolly',
        P,
      ],
      [
        'Blissey',
        'Natural Cure',
        'Heavy-Duty Boots',
        ['seismictoss', 'softboiled', 'toxic', 'teleport'],
        'Bold',
        W,
      ],
    ],
  },
  {
    id: 'ghostfighting',
    names: {
      en: 'Ghost-Fighting',
      de: 'Geist-Kampf',
      ja: 'ゴースト・かくとう',
    },
    sets: [
      [
        'Gengar',
        'Cursed Body',
        'Gengarite',
        ['shadowball', 'sludgebomb', 'focusblast', 'nastyplot'],
        'Timid',
        S,
      ],
      [
        'Annihilape',
        'Defiant',
        'Leftovers',
        ['ragefist', 'drainpunch', 'bulkup', 'rockslide'],
        'Adamant',
        BP,
      ],
      [
        'Dragapult',
        'Infiltrator',
        'Choice Specs',
        ['dracometeor', 'shadowball', 'flamethrower', 'uturn'],
        'Timid',
        S,
      ],
      [
        'Great Tusk',
        'Protosynthesis',
        'Booster Energy',
        ['headlongrush', 'closecombat', 'icespinner', 'rapidspin'],
        'Jolly',
        P,
      ],
      [
        'Blaziken',
        'Speed Boost',
        'Life Orb',
        ['flareblitz', 'closecombat', 'knockoff', 'protect'],
        'Adamant',
        P,
      ],
      [
        'Ceruledge',
        'Flash Fire',
        'Focus Sash',
        ['bitterblade', 'shadowsneak', 'swordsdance', 'closecombat'],
        'Adamant',
        P,
      ],
    ],
  },
  {
    id: 'psychicterrain',
    names: { en: 'Psychic Terrain', de: 'Psychofeld', ja: 'サイコフィールド' },
    sets: [
      [
        'Indeedee',
        'Psychic Surge',
        'Terrain Extender',
        ['psychic', 'hypervoice', 'dazzlinggleam', 'encore'],
        'Timid',
        S,
      ],
      [
        'Armarouge',
        'Flash Fire',
        'Choice Specs',
        ['psychic', 'armorcannon', 'psyshock', 'focusblast'],
        'Timid',
        S,
      ],
      [
        'Hatterene',
        'Magic Bounce',
        'Leftovers',
        ['psychic', 'dazzlinggleam', 'trickroom', 'mysticalfire'],
        'Quiet',
        SS,
      ],
      [
        'Iron Crown',
        'Quark Drive',
        'Booster Energy',
        ['tachyoncutter', 'psychic', 'focusblast', 'voltswitch'],
        'Timid',
        S,
      ],
      [
        'Slowking-Galar',
        'Regenerator',
        'Heavy-Duty Boots',
        ['sludgebomb', 'psychic', 'icebeam', 'slackoff'],
        'Sassy',
        BS,
      ],
      [
        'Gallade',
        'Sharpness',
        'Choice Scarf',
        ['sacredsword', 'psychocut', 'knockoff', 'shadowsneak'],
        'Jolly',
        P,
      ],
    ],
  },
  {
    id: 'grassyterrain',
    names: { en: 'Grassy Terrain', de: 'Grasfeld', ja: 'グラスフィールド' },
    sets: [
      [
        'Rillaboom',
        'Grassy Surge',
        'Choice Band',
        ['grassyglide', 'woodhammer', 'uturn', 'knockoff'],
        'Adamant',
        BP,
      ],
      [
        'Arboliva',
        'Seed Sower',
        'Leftovers',
        ['gigadrain', 'energyball', 'earthpower', 'leechseed'],
        'Adamant',
        BP,
      ],
      [
        'Sinistcha',
        'Hospitality',
        'Leftovers',
        ['matchagotcha', 'shadowball', 'strengthsap', 'calmmind'],
        'Bold',
        W,
      ],
      [
        'Venusaur',
        'Chlorophyll',
        'Life Orb',
        ['gigadrain', 'sludgebomb', 'earthpower', 'sleeppowder'],
        'Modest',
        S,
      ],
      [
        'Landorus-Therian',
        'Intimidate',
        'Leftovers',
        ['earthquake', 'uturn', 'stoneedge', 'stealthrock'],
        'Jolly',
        P,
      ],
      [
        'Heatran',
        'Flash Fire',
        'Leftovers',
        ['magmastorm', 'earthpower', 'flashcannon', 'stealthrock'],
        'Calm',
        BS,
      ],
    ],
  },
  {
    id: 'electricterrain',
    names: {
      en: 'Electric Terrain',
      de: 'Elektrofeld',
      ja: 'エレキフィールド',
    },
    sets: [
      [
        'Pawmot',
        'Iron Fist',
        'Life Orb',
        ['thunderbolt', 'closecombat', 'voltswitch', 'icepunch'],
        'Timid',
        S,
      ],
      [
        'Pincurchin',
        'Electric Surge',
        'Terrain Extender',
        ['risingvoltage', 'recover', 'spikes', 'thunderbolt'],
        'Modest',
        BS,
      ],
      [
        'Iron Hands',
        'Quark Drive',
        'Booster Energy',
        ['drainpunch', 'wildcharge', 'earthquake', 'swordsdance'],
        'Adamant',
        BP,
      ],
      [
        'Regieleki',
        'Transistor',
        'Magnet',
        ['thunderbolt', 'voltswitch', 'rapidspin', 'explosion'],
        'Timid',
        S,
      ],
      [
        'Raging Bolt',
        'Protosynthesis',
        'Booster Energy',
        ['thunderbolt', 'thunderclap', 'dracometeor', 'calmmind'],
        'Modest',
        S,
      ],
      [
        'Landorus-Therian',
        'Intimidate',
        'Rocky Helmet',
        ['earthquake', 'uturn', 'stealthrock', 'stoneedge'],
        'Impish',
        W,
      ],
    ],
  },
  {
    id: 'stall',
    names: { en: 'Stall', de: 'Stall', ja: '受けループ' },
    sets: [
      [
        'Toxapex',
        'Regenerator',
        'Black Sludge',
        ['scald', 'recover', 'haze', 'toxic'],
        'Bold',
        W,
      ],
      [
        'Blissey',
        'Natural Cure',
        'Heavy-Duty Boots',
        ['seismictoss', 'softboiled', 'toxic', 'teleport'],
        'Bold',
        W,
      ],
      [
        'Corviknight',
        'Pressure',
        'Leftovers',
        ['bravebird', 'uturn', 'roost', 'defog'],
        'Impish',
        W,
      ],
      [
        'Clodsire',
        'Unaware',
        'Black Sludge',
        ['earthquake', 'recover', 'toxic', 'stealthrock'],
        'Careful',
        W,
      ],
      [
        'Dondozo',
        'Unaware',
        'Leftovers',
        ['liquidation', 'rest', 'sleeptalk', 'curse'],
        'Careful',
        W,
      ],
      [
        'Alomomola',
        'Regenerator',
        'Leftovers',
        ['scald', 'wish', 'protect', 'flipturn'],
        'Bold',
        W,
      ],
    ],
  },
]

// Past-gen species missing from SV can still be used in the custom format, but
// check legality below and swap if the validator complains.

const dexNumOf = (dex, name) => dex.species.get(name).num

function archetypeMembers(dex, archetype, shinyRate) {
  return archetype.sets.map(([species, ability, item, moves, nature, evs], i) =>
    makeMember(
      dex,
      dex.species.get(species),
      {
        ability,
        item,
        moves,
        nature,
        evs: evSpread(evs),
        shiny: Math.random() < shinyRate,
      },
      `opt-${archetype.id}`,
      i,
    ),
  )
}

function generateOptimized(dex, avoid) {
  const avoidArch = avoid?.mode === 'optimized' ? avoid.archetype : null
  const avoidNums =
    avoid?.mode === 'optimized'
      ? new Set(avoid.members.map((m) => m.speciesId))
      : new Set()
  const candidates = shuffle(ARCHETYPES.filter((a) => a.id !== avoidArch))
  // Prefer an archetype sharing no species; fall back to the first different one
  const chosen =
    candidates.find((a) =>
      a.sets.every(([sp]) => !avoidNums.has(dexNumOf(dex, sp))),
    ) ?? candidates[0]
  return {
    archetype: chosen.id,
    archetypeNames: chosen.names,
    members: archetypeMembers(dex, chosen, 0.11),
  }
}

// ---------- Mode 3: Legendaries ----------
const WEAK_LEGENDS = new Set(['Cosmog', 'Cosmoem', 'Kubfu', 'Phione'])

function legendaryPool(dex) {
  return dex.species
    .all()
    .filter(
      (sp) =>
        isStandard(sp) &&
        (sp.tags ?? []).some((t) => LEGEND_TAGS.includes(t)) &&
        !WEAK_LEGENDS.has(sp.name),
    )
}

const SETUP_MOVES = [
  'swordsdance',
  'nastyplot',
  'dragondance',
  'calmmind',
  'quiverdance',
  'bulkup',
  'shellsmash',
  'agility',
  'irondefense',
  'geomancy',
  'tailglow',
  'clangoroussoul',
  'tidyup',
  'victorydance',
  'filletaway',
  'noretreat',
  'workup',
  'curse',
  'shiftgear',
]
const SUPPORT_MOVES = [
  'recover',
  'roost',
  'softboiled',
  'moonlight',
  'morningsun',
  'slackoff',
  'synthesis',
  'shoreup',
  'strengthsap',
  'rest',
  'willowisp',
  'thunderwave',
  'toxic',
  'stealthrock',
  'spikes',
  'uturn',
  'voltswitch',
  'flipturn',
  'partingshot',
  'substitute',
  'taunt',
  'haze',
  'defog',
  'wish',
  'leechseed',
  'glare',
  'spore',
]

const TYPE_BOOST_ITEMS = {
  Normal: 'Silk Scarf',
  Fire: 'Charcoal',
  Water: 'Mystic Water',
  Electric: 'Magnet',
  Grass: 'Miracle Seed',
  Ice: 'Never-Melt Ice',
  Fighting: 'Black Belt',
  Poison: 'Poison Barb',
  Ground: 'Soft Sand',
  Flying: 'Sharp Beak',
  Psychic: 'Twisted Spoon',
  Bug: 'Silver Powder',
  Rock: 'Hard Stone',
  Ghost: 'Spell Tag',
  Dragon: 'Dragon Fang',
  Dark: 'Black Glasses',
  Steel: 'Metal Coat',
  Fairy: 'Fairy Feather',
}

async function buildLegendMon(dex, sp) {
  const learnable = await learnableMoves(dex, sp)
  const byId = new Map(learnable.map((m) => [m.id, m]))
  const stats = sp.baseStats
  const physical = stats.atk >= stats.spa
  const damaging = learnable
    .filter(isDamaging)
    .filter((m) => m.basePower >= 60 || FIXED_DAMAGE.has(m.id) || m.multihit)
    .filter(
      (m) => (m.category === 'Physical') === physical || FIXED_DAMAGE.has(m.id),
    )

  const score = (m) => {
    const stab = sp.types.includes(m.type) ? 1.5 : 1
    const power = m.multihit ? m.basePower * 3 : m.basePower || 70
    const acc = m.accuracy === true ? 100 : m.accuracy
    const recoil = m.recoil ? 0.7 : 1
    return power * stab * (acc / 100) * recoil
  }
  // Skip recharge / charge / self-KO / crash moves so bosses keep attacking
  const usable = damaging.filter(
    (m) =>
      !m.flags?.recharge &&
      !m.flags?.charge &&
      !m.selfdestruct &&
      !m.hasCrashDamage &&
      ![
        'focuspunch',
        'dreameater',
        'lastresort',
        'belch',
        'synchronoise',
        'futuresight',
        'doomdesire',
      ].includes(m.id),
  )
  const ranked = [...(usable.length ? usable : damaging)].sort(
    (a, b) => score(b) - score(a),
  )
  const moves = []
  // One STAB per type first, then best coverage
  for (const type of sp.types) {
    const stab = ranked.find((m) => m.type === type && !moves.includes(m.id))
    if (stab) moves.push(stab.id)
  }
  for (const m of ranked) {
    if (moves.length >= 3) break
    if (
      !moves.includes(m.id) &&
      !moves.some((id) => byId.get(id)?.type === m.type)
    ) {
      moves.push(m.id)
    }
  }
  for (const m of ranked) {
    if (moves.length >= 3) break
    if (!moves.includes(m.id)) moves.push(m.id)
  }
  if (!moves.length) {
    const any = learnable.find(isDamaging)
    moves.push(any ? any.id : 'tackle')
  }

  const setup = SETUP_MOVES.find(
    (id) =>
      byId.has(id) &&
      (!['swordsdance', 'dragondance', 'bulkup'].includes(id) || physical) &&
      (!['nastyplot', 'calmmind', 'quiverdance', 'geomancy'].includes(id) ||
        !physical),
  )
  const support = SUPPORT_MOVES.find((id) => byId.has(id))
  const bulky = stats.hp + stats.def + stats.spd >= 280
  const fourth = bulky && support ? support : setup || support
  if (fourth && !moves.includes(fourth)) moves.push(fourth)
  for (const m of ranked) {
    if (moves.length >= 4) break
    if (!moves.includes(m.id)) moves.push(m.id)
  }

  const fast = stats.spe >= 90
  const nature = physical
    ? fast
      ? 'Jolly'
      : 'Adamant'
    : fast
      ? 'Timid'
      : 'Modest'
  const evs = physical
    ? fast
      ? evSpread('phys')
      : evSpread('bulkPhys')
    : fast
      ? evSpread('spec')
      : evSpread('bulkSpec')

  const abilities = Object.values(sp.abilities)
  const ability =
    abilities.includes(sp.abilities.H) && Math.random() < 0.5
      ? sp.abilities.H
      : abilities[0]

  let item = 'Leftovers'
  if (sp.requiredItem) item = sp.requiredItem
  else if (fast && !fourth) item = physical ? 'Choice Band' : 'Choice Specs'
  else if (!bulky) item = 'Life Orb'
  else if (!support) item = TYPE_BOOST_ITEMS[sp.types[0]] || 'Leftovers'
  if (sp.name === 'Pikachu') item = 'Light Ball'

  return {
    ability,
    item,
    moves: moves.slice(0, 4),
    nature,
    evs,
    shiny: Math.random() < 0.12,
  }
}

async function generateLegendaries(dex, avoid) {
  const avoidNums =
    avoid?.mode === 'legendaries'
      ? new Set(avoid.members.map((m) => m.speciesId))
      : new Set()
  const chosen = []
  const used = new Set(avoidNums)
  for (const sp of shuffle(legendaryPool(dex))) {
    if (chosen.length >= 6) break
    if (used.has(sp.num)) continue
    used.add(sp.num)
    chosen.push(sp)
  }

  const sets = []
  for (const sp of chosen) sets.push(await buildLegendMon(dex, sp))

  // Signature gimmick on at most one member
  const gimIdx = shuffle(chosen.map((_, i) => i)).find((i) =>
    gimmickItemsFor(dex, chosen[i]).some((g) => g !== '__dragonascent__'),
  )
  if (gimIdx !== undefined && Math.random() < 0.7) {
    const gim = gimmickItemsFor(dex, chosen[gimIdx]).filter(
      (g) => g !== '__dragonascent__',
    )
    sets[gimIdx].item = pick(gim)
  }
  // Required items (Ogerpon masks, origin formes) win over gimmicks
  chosen.forEach((sp, i) => {
    if (sp.requiredItem) sets[i].item = sp.requiredItem
  })
  return chosen.map((sp, i) => makeMember(dex, sp, sets[i], 'legend', i))
}

/**
 * Builds a random 6-Pokémon team for the Battle Setup.
 * `avoid` is the other side's random team ({ mode, archetype, members }) for anti-mirror rolls.
 */
export async function generateRandomTeam(mode, avoid = null) {
  const sim = await loadSim()
  const dex = sim.Dex
  if (mode === 'optimized') {
    const team = generateOptimized(dex, avoid)
    return { mode, ...team }
  }
  if (mode === 'legendaries') {
    return {
      mode,
      archetype: null,
      members: await generateLegendaries(dex, avoid),
    }
  }
  return { mode: 'mayhem', archetype: null, members: await generateMayhem(dex) }
}
