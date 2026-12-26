// Lore-matched battle arenas: which stage backdrop fits which preset trainer.
// Names live here (not in src/i18n) because they are arena data, like trainer names.

export const DEFAULT_ARENA = 'meadow'

// dark marks arenas with a dark backdrop, used for contrast tweaks (ground pads)
export const BATTLE_ARENAS = [
  {
    id: 'meadow',
    names: { en: 'Classic Meadow', de: 'Klassische Wiese', ja: 'いつもの草原' },
  },
  {
    id: 'mt-silver',
    names: { en: 'Mt. Silver', de: 'Silberberg', ja: 'シロガネやま' },
  },
  {
    id: 'stadium',
    names: {
      en: 'Pokémon Stadium',
      de: 'Pokémon-Stadion',
      ja: 'ポケモンスタジアム',
    },
  },
  {
    id: 'champion-hall',
    dark: true,
    names: {
      en: 'Champion Hall',
      de: 'Champ-Halle',
      ja: 'チャンピオンの間',
    },
  },
  {
    id: 'dragon-shrine',
    dark: true,
    names: { en: 'Dragon Shrine', de: 'Drachenschrein', ja: '竜の祠' },
  },
  {
    id: 'rocket-hq',
    dark: true,
    names: {
      en: 'Team Rocket HQ',
      de: 'Rocket-Hauptquartier',
      ja: 'ロケット団アジト',
    },
  },
  {
    id: 'plasma-castle',
    dark: true,
    names: { en: 'Plasma Castle', de: 'Plasma-Schloss', ja: 'プラズマ団の城' },
  },
  {
    id: 'ice-chamber',
    names: { en: 'Ice Chamber', de: 'Eiskammer', ja: '氷の間' },
  },
  {
    id: 'rock-cavern',
    names: { en: 'Rock Cavern', de: 'Felshöhle', ja: '岩の洞窟' },
  },
  {
    id: 'shadow-sanctum',
    dark: true,
    names: {
      en: 'Shadow Sanctum',
      de: 'Schattenheiligtum',
      ja: '影の聖域',
    },
  },
  {
    id: 'water-pool',
    names: { en: 'Cerulean Pool', de: 'Azuria-Becken', ja: 'ハナダのプール' },
  },
  {
    id: 'electric-gym',
    names: {
      en: 'Vermilion Gym',
      de: 'Orania-Arena',
      ja: 'クチバジム',
    },
  },
  {
    id: 'garden-gym',
    names: {
      en: 'Celadon Garden',
      de: 'Prismania-Garten',
      ja: 'タマムシの庭園',
    },
  },
  {
    id: 'psychic-gym',
    dark: true,
    names: { en: 'Saffron Gym', de: 'Saffronia-Arena', ja: 'ヤマブキジム' },
  },
  {
    id: 'goldenrod-gym',
    names: { en: 'Goldenrod Gym', de: 'Dukatia-Arena', ja: 'コガネジム' },
  },
]

const ARENA_IDS = new Set(BATTLE_ARENAS.map((a) => a.id))

// Trainer id (without the "trainer:" prefix) -> arena id
const TRAINER_ARENAS = {
  red: 'mt-silver',
  leon: 'stadium',
  raihan: 'stadium',
  takuma: 'stadium',
  'giovanni-cischke': 'stadium',
  'luca-ceribelli': 'stadium',
  'shohei-kimura': 'stadium',
  sanesa8724: 'stadium',
  'steez-ibanez': 'stadium',
  blue: 'champion-hall',
  steven: 'champion-hall',
  cynthia: 'champion-hall',
  alder: 'champion-hall',
  diantha: 'champion-hall',
  lance: 'dragon-shrine',
  clair: 'dragon-shrine',
  giovanni: 'rocket-hq',
  rocketgrunt: 'rocket-hq',
  silver: 'rocket-hq',
  n: 'plasma-castle',
  'lorelei-gen3': 'ice-chamber',
  brock: 'rock-cavern',
  bruno: 'rock-cavern',
  'agatha-gen3': 'shadow-sanctum',
  karen: 'shadow-sanctum',
  misty: 'water-pool',
  ltsurge: 'electric-gym',
  erika: 'garden-gym',
  sabrina: 'psychic-gym',
  whitney: 'goldenrod-gym',
}

export function isDarkArena(id) {
  return Boolean(BATTLE_ARENAS.find((a) => a.id === id)?.dark)
}

export function getArenaName(id, lang) {
  const arena = BATTLE_ARENAS.find((a) => a.id === id)
  return arena ? arena.names[lang] || arena.names.en : ''
}

// Arena mapped to a trainer opponent; accepts "trainer:red" or "red".
// Non-trainer opponents (preset, saved or random teams) get the meadow.
export function arenaForOpponent(opponentId) {
  if (typeof opponentId !== 'string') return DEFAULT_ARENA
  const bare = opponentId.startsWith('trainer:')
  const key = bare ? opponentId.slice('trainer:'.length) : opponentId
  // A bare id only counts if it is a known trainer, so other team ids stay meadow
  if (!bare && !(key in TRAINER_ARENAS)) return DEFAULT_ARENA
  return TRAINER_ARENAS[key] ?? DEFAULT_ARENA
}

// 'auto' (or anything unknown) follows the opponent; a valid arena id overrides it
export function resolveBattleArena(selection, opponentId) {
  if (ARENA_IDS.has(selection)) return selection
  return arenaForOpponent(opponentId)
}
