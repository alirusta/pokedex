import { formatSlug } from './pokeapi'
import { DEFAULT_EDITION, getEditionName, normalizeEdition } from './editions'

// Chronological PokéAPI version_group order so "National Dex" picks the Pokémon's latest learnset
const VERSION_GROUP_ORDER = [
  'red-blue',
  'yellow',
  'gold-silver',
  'crystal',
  'ruby-sapphire',
  'emerald',
  'firered-leafgreen',
  'colosseum',
  'xd',
  'diamond-pearl',
  'platinum',
  'heartgold-soulsilver',
  'black-white',
  'black-2-white-2',
  'x-y',
  'omega-ruby-alpha-sapphire',
  'sun-moon',
  'ultra-sun-ultra-moon',
  'lets-go-pikachu-lets-go-eevee',
  'sword-shield',
  'the-isle-of-armor',
  'the-crown-tundra',
  'brilliant-diamond-shining-pearl',
  'legends-arceus',
  'scarlet-violet',
  'the-teal-mask',
  'the-indigo-disk',
]

const VG_RANK = new Map(VERSION_GROUP_ORDER.map((vg, i) => [vg, i]))

function rankVersionGroup(vg) {
  return VG_RANK.has(vg) ? VG_RANK.get(vg) : -1
}

export function formatVersionGroupLabel(vg, lang = 'en') {
  if (!vg) return ''
  if (normalizeEdition(vg) !== DEFAULT_EDITION) {
    return getEditionName(vg, lang)
  }
  return formatSlug(vg)
}

/**
 * Extracts a Pokémon's learnset for a specific learn method ('level-up' | 'machine')
 * filtered to the active team edition (or the Pokémon's latest version group on National Dex).
 */
export function getEditionLearnset(moves, editionId, method) {
  if (!Array.isArray(moves) || moves.length === 0) {
    return { moves: [], usedVersionGroup: null }
  }

  let targetVg = editionId && editionId !== DEFAULT_EDITION ? editionId : null

  if (!targetVg) {
    // Pick the newest version_group where this Pokémon has entries for this method
    let bestRank = -2
    let bestVg = null
    for (const move of moves) {
      for (const d of move.versionGroups ?? []) {
        if (d.method !== method) continue
        const r = rankVersionGroup(d.vg)
        if (r > bestRank) {
          bestRank = r
          bestVg = d.vg
        }
      }
    }
    targetVg = bestVg
  }

  if (!targetVg) {
    return { moves: [], usedVersionGroup: null }
  }

  const bySlug = new Map()
  for (const move of moves) {
    for (const d of move.versionGroups ?? []) {
      if (d.vg !== targetVg || d.method !== method) continue
      const existing = bySlug.get(move.slug)
      if (!existing || d.level < existing.level) {
        bySlug.set(move.slug, {
          slug: move.slug,
          url: move.url,
          label: move.label,
          level: d.level ?? 0,
        })
      }
    }
  }

  const list = [...bySlug.values()].sort((a, b) => {
    if (method === 'level-up') {
      return a.level - b.level || a.slug.localeCompare(b.slug)
    }
    return a.slug.localeCompare(b.slug)
  })

  return { moves: list, usedVersionGroup: targetVg }
}

/**
 * Finds the immediate next evolution(s) for a species inside a parsed evolution chain tree.
 */
export function findNextEvolutions(node, speciesSlug, speciesId) {
  if (!node) return []
  if (
    (speciesId != null && node.id === Number(speciesId)) ||
    (speciesSlug && node.slug === speciesSlug)
  ) {
    return node.evolvesTo ?? []
  }
  for (const child of node.evolvesTo ?? []) {
    const found = findNextEvolutions(child, speciesSlug, speciesId)
    if (found.length > 0) return found
  }
  return []
}

// Curated localized training, stat-boosting, and key held items (EN / DE / JA)
export const CURATED_TRAINING_ITEMS = [
  {
    id: 'rare-candy',
    names: { en: 'Rare Candy', de: 'Sonderbonbon', ja: 'ふしぎなアメ' },
  },
  {
    id: 'exp-candy-s',
    names: { en: 'Exp. Candy S', de: 'EP-Bonbon S', ja: 'けいけんアメS' },
  },
  {
    id: 'exp-candy-m',
    names: { en: 'Exp. Candy M', de: 'EP-Bonbon M', ja: 'けいけんアメM' },
  },
  {
    id: 'exp-candy-l',
    names: { en: 'Exp. Candy L', de: 'EP-Bonbon L', ja: 'けいけんアメL' },
  },
  {
    id: 'exp-candy-xl',
    names: { en: 'Exp. Candy XL', de: 'EP-Bonbon XL', ja: 'けいけんアメXL' },
  },
  { id: 'hp-up', names: { en: 'HP Up', de: 'KP-Plus', ja: 'マックスアップ' } },
  { id: 'protein', names: { en: 'Protein', de: 'Protein', ja: 'タウリン' } },
  { id: 'iron', names: { en: 'Iron', de: 'Eisen', ja: 'ブロムヘキシン' } },
  { id: 'calcium', names: { en: 'Calcium', de: 'Kalzium', ja: 'リゾチウム' } },
  { id: 'zinc', names: { en: 'Zinc', de: 'Zink', ja: 'キトサン' } },
  { id: 'carbos', names: { en: 'Carbos', de: 'Carbon', ja: 'インドメタシン' } },
  { id: 'pp-up', names: { en: 'PP Up', de: 'AP-Plus', ja: 'ポイントアップ' } },
  {
    id: 'pp-max',
    names: { en: 'PP Max', de: 'AP-Top', ja: 'ポイントマックス' },
  },
  {
    id: 'ability-capsule',
    names: {
      en: 'Ability Capsule',
      de: 'Fähigkeiten-Kapsel',
      ja: 'とくせいカプセル',
    },
  },
  {
    id: 'ability-patch',
    names: {
      en: 'Ability Patch',
      de: 'Fähigkeiten-Pflaster',
      ja: 'とくせいパッチ',
    },
  },
  {
    id: 'adamant-mint',
    names: { en: 'Adamant Mint', de: 'Hart-Minze', ja: 'いじっぱりミント' },
  },
  {
    id: 'modest-mint',
    names: { en: 'Modest Mint', de: 'Mäßig-Minze', ja: 'ひかえめミント' },
  },
  {
    id: 'jolly-mint',
    names: { en: 'Jolly Mint', de: 'Froh-Minze', ja: 'ようきミント' },
  },
  {
    id: 'timid-mint',
    names: { en: 'Timid Mint', de: 'Scheu-Minze', ja: 'おくびょうミント' },
  },
  {
    id: 'soothe-bell',
    names: { en: 'Soothe Bell', de: 'Sanftglocke', ja: 'やすらぎのすず' },
  },
  {
    id: 'lucky-egg',
    names: { en: 'Lucky Egg', de: 'Glücks-Ei', ja: 'しあわせタマゴ' },
  },
  {
    id: 'everstone',
    names: { en: 'Everstone', de: 'Ewigstein', ja: 'かわらずのいし' },
  },
  {
    id: 'destiny-knot',
    names: { en: 'Destiny Knot', de: 'Fatumknoten', ja: 'あかいいと' },
  },
  {
    id: 'leftovers',
    names: { en: 'Leftovers', de: 'Überreste', ja: 'たべのこし' },
  },
  {
    id: 'choice-scarf',
    names: { en: 'Choice Scarf', de: 'Wahlschal', ja: 'こだわりスカーフ' },
  },
  {
    id: 'choice-band',
    names: { en: 'Choice Band', de: 'Wahlband', ja: 'こだわりハチマキ' },
  },
  {
    id: 'choice-specs',
    names: { en: 'Choice Specs', de: 'Wahlglas', ja: 'こだわりメガネ' },
  },
  {
    id: 'focus-sash',
    names: { en: 'Focus Sash', de: 'Fokusgurt', ja: 'きあいのタスキ' },
  },
  {
    id: 'life-orb',
    names: { en: 'Life Orb', de: 'Leben-Orb', ja: 'いのちのたま' },
  },
  {
    id: 'heavy-duty-boots',
    names: {
      en: 'Heavy-Duty Boots',
      de: 'Plateauschuhe',
      ja: 'あつぞこブーツ',
    },
  },
  {
    id: 'assault-vest',
    names: { en: 'Assault Vest', de: 'Offensivweste', ja: 'とつげきチョッキ' },
  },
  {
    id: 'eviolite',
    names: { en: 'Eviolite', de: 'Evolith', ja: 'しんかのきせき' },
  },
  {
    id: 'rocky-helmet',
    names: { en: 'Rocky Helmet', de: 'Beulenhelm', ja: 'ゴツゴツメット' },
  },
  {
    id: 'sitrus-berry',
    names: { en: 'Sitrus Berry', de: 'Tsitrubeere', ja: 'オボンのみ' },
  },
  {
    id: 'lum-berry',
    names: { en: 'Lum Berry', de: 'Prunusbeere', ja: 'ラムのみ' },
  },
  {
    id: 'weakness-policy',
    names: {
      en: 'Weakness Policy',
      de: 'Schwächenschutz',
      ja: 'じゃくてんほけん',
    },
  },
  {
    id: 'air-balloon',
    names: { en: 'Air Balloon', de: 'Luftballon', ja: 'ふうせん' },
  },
]
