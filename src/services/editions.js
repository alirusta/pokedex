/*
 * Curated per-team game editions covering National Dex + Gen 1–9 PokéAPI version groups.
 * Drives picker filtering, edition-authentic sprites, legacy/latest cries, and learnset filtering.
 */
export const DEFAULT_EDITION = 'national'

export const EDITIONS = [
  {
    id: 'national',
    gen: 9,
    maxDex: 1025,
    cry: 'latest',
    spriteVersionIds: null,
    names: {
      en: 'All Generations (National Dex)',
      de: 'Alle Generationen (Nationaler Dex)',
      ja: '全世代（全国図鑑）',
    },
  },
  {
    id: 'red-blue',
    gen: 1,
    maxDex: 151,
    cry: 'legacy',
    spriteVersionIds: ['generation-i/red-blue'],
    names: {
      en: 'Gen 1 · Red / Blue',
      de: 'Gen 1 · Rot / Blau',
      ja: '第1世代・赤・緑・青',
    },
  },
  {
    id: 'yellow',
    gen: 1,
    maxDex: 151,
    cry: 'legacy',
    spriteVersionIds: ['generation-i/yellow', 'generation-i/red-blue'],
    names: {
      en: 'Gen 1 · Yellow',
      de: 'Gen 1 · Gelb',
      ja: '第1世代・ピカチュウ',
    },
  },
  {
    id: 'gold-silver',
    gen: 2,
    maxDex: 251,
    cry: 'legacy',
    spriteVersionIds: ['generation-ii/gold', 'generation-ii/silver'],
    names: {
      en: 'Gen 2 · Gold / Silver',
      de: 'Gen 2 · Gold / Silber',
      ja: '第2世代・金・銀',
    },
  },
  {
    id: 'crystal',
    gen: 2,
    maxDex: 251,
    cry: 'legacy',
    spriteVersionIds: ['generation-ii/crystal', 'generation-ii/gold'],
    names: {
      en: 'Gen 2 · Crystal',
      de: 'Gen 2 · Kristall',
      ja: '第2世代・クリスタル',
    },
  },
  {
    id: 'ruby-sapphire',
    gen: 3,
    maxDex: 386,
    cry: 'legacy',
    spriteVersionIds: ['generation-iii/ruby-sapphire'],
    names: {
      en: 'Gen 3 · Ruby / Sapphire',
      de: 'Gen 3 · Rubin / Saphir',
      ja: '第3世代・ルビー・サファイア',
    },
  },
  {
    id: 'emerald',
    gen: 3,
    maxDex: 386,
    cry: 'legacy',
    spriteVersionIds: [
      'generation-iii/emerald',
      'generation-iii/ruby-sapphire',
    ],
    names: {
      en: 'Gen 3 · Emerald',
      de: 'Gen 3 · Smaragd',
      ja: '第3世代・エメラルド',
    },
  },
  {
    id: 'firered-leafgreen',
    gen: 3,
    maxDex: 386,
    cry: 'legacy',
    spriteVersionIds: [
      'generation-iii/firered-leafgreen',
      'generation-iii/ruby-sapphire',
    ],
    names: {
      en: 'Gen 3 · FireRed / LeafGreen',
      de: 'Gen 3 · Feuerrot / Blattgrün',
      ja: '第3世代・ファイアレッド・リーフグリーン',
    },
  },
  {
    id: 'diamond-pearl',
    gen: 4,
    maxDex: 493,
    cry: 'legacy',
    spriteVersionIds: ['generation-iv/diamond-pearl'],
    names: {
      en: 'Gen 4 · Diamond / Pearl',
      de: 'Gen 4 · Diamant / Perl',
      ja: '第4世代・ダイヤモンド・パール',
    },
  },
  {
    id: 'platinum',
    gen: 4,
    maxDex: 493,
    cry: 'legacy',
    spriteVersionIds: ['generation-iv/platinum', 'generation-iv/diamond-pearl'],
    names: {
      en: 'Gen 4 · Platinum',
      de: 'Gen 4 · Platin',
      ja: '第4世代・プラチナ',
    },
  },
  {
    id: 'heartgold-soulsilver',
    gen: 4,
    maxDex: 493,
    cry: 'legacy',
    spriteVersionIds: [
      'generation-iv/heartgold-soulsilver',
      'generation-iv/platinum',
    ],
    names: {
      en: 'Gen 4 · HeartGold / SoulSilver',
      de: 'Gen 4 · HeartGold / SoulSilver',
      ja: '第4世代・ハートゴールド・ソウルシルバー',
    },
  },
  {
    id: 'black-white',
    gen: 5,
    maxDex: 649,
    cry: 'legacy',
    spriteVersionIds: ['generation-v/black-white'],
    names: {
      en: 'Gen 5 · Black / White',
      de: 'Gen 5 · Schwarz / Weiß',
      ja: '第5世代・ブラック・ホワイト',
    },
  },
  {
    id: 'black-2-white-2',
    gen: 5,
    maxDex: 649,
    cry: 'legacy',
    spriteVersionIds: ['generation-v/black-white'],
    names: {
      en: 'Gen 5 · Black 2 / White 2',
      de: 'Gen 5 · Schwarz 2 / Weiß 2',
      ja: '第5世代・ブラック2・ホワイト2',
    },
  },
  {
    id: 'x-y',
    gen: 6,
    maxDex: 721,
    cry: 'latest',
    spriteVersionIds: ['generation-vi/x-y'],
    names: {
      en: 'Gen 6 · X / Y',
      de: 'Gen 6 · X / Y',
      ja: '第6世代・X・Y',
    },
  },
  {
    id: 'omega-ruby-alpha-sapphire',
    gen: 6,
    maxDex: 721,
    cry: 'latest',
    spriteVersionIds: [
      'generation-vi/omegaruby-alphasapphire',
      'generation-vi/omega-ruby-alpha-sapphire',
      'generation-vi/x-y',
    ],
    names: {
      en: 'Gen 6 · Omega Ruby / Alpha Sapphire',
      de: 'Gen 6 · Omega Rubin / Alpha Saphir',
      ja: '第6世代・オメガルビー・アルファサファイア',
    },
  },
  {
    id: 'sun-moon',
    gen: 7,
    maxDex: 809,
    cry: 'latest',
    spriteVersionIds: ['generation-vii/ultra-sun-ultra-moon'],
    names: {
      en: 'Gen 7 · Sun / Moon',
      de: 'Gen 7 · Sonne / Mond',
      ja: '第7世代・サン・ムーン',
    },
  },
  {
    id: 'ultra-sun-ultra-moon',
    gen: 7,
    maxDex: 809,
    cry: 'latest',
    spriteVersionIds: ['generation-vii/ultra-sun-ultra-moon'],
    names: {
      en: 'Gen 7 · Ultra Sun / Ultra Moon',
      de: 'Gen 7 · Ultrasonne / Ultramond',
      ja: '第7世代・ウルトラサン・ウルトラムーン',
    },
  },
  {
    id: 'sword-shield',
    gen: 8,
    maxDex: 905,
    cry: 'latest',
    spriteVersionIds: null,
    names: {
      en: 'Gen 8 · Sword / Shield',
      de: 'Gen 8 · Schwert / Schild',
      ja: '第8世代・ソード・シールド',
    },
  },
  {
    id: 'scarlet-violet',
    gen: 9,
    maxDex: 1025,
    cry: 'latest',
    spriteVersionIds: null,
    names: {
      en: 'Gen 9 · Scarlet / Violet',
      de: 'Gen 9 · Karmesin / Purpur',
      ja: '第9世代・スカーレット・バイオレット',
    },
  },
]

const EDITION_MAP = new Map(EDITIONS.map((ed) => [ed.id, ed]))

export function normalizeEdition(raw) {
  return typeof raw === 'string' && EDITION_MAP.has(raw) ? raw : DEFAULT_EDITION
}

export function getEdition(id) {
  return EDITION_MAP.get(id) ?? EDITION_MAP.get(DEFAULT_EDITION)
}

export function getEditionName(edition, lang = 'en') {
  const ed = typeof edition === 'string' ? getEdition(edition) : edition
  return ed?.names?.[lang] || ed?.names?.en || DEFAULT_EDITION
}

/**
 * Checks whether a species or form entry existed in the given edition's generation.
 */
export function isEntryAvailableInEdition(entry, edition) {
  if (!entry || !edition || edition.id === DEFAULT_EDITION) return true
  if (entry.id > edition.maxDex) return false

  const slug = entry.slug || ''
  if (/-mega($|-)|-primal($|-)/.test(slug) && edition.gen < 6) return false
  if (/-alola($|-)/.test(slug) && edition.gen < 7) return false
  if (/-(galar|hisui|gmax)($|-)/.test(slug) && edition.gen < 8) return false
  if (/-paldea($|-)/.test(slug) && edition.gen < 9) return false
  return true
}

export function isMemberAvailableInEdition(member, edition) {
  if (!member || !edition || edition.id === DEFAULT_EDITION) return true
  return isEntryAvailableInEdition(
    { id: member.speciesId, slug: member.formSlug || member.slug },
    edition,
  )
}

/**
 * Picks the authentic edition sprite when available, falling back cleanly
 * to HOME / Official Artwork / front_default with the right pixel rendering mode.
 */
export function resolveEditionSprite(
  info,
  edition,
  fallbackUrl,
  shiny = false,
) {
  const versions = info?.status === 'ok' ? (info.versions ?? []) : []
  if (shiny) {
    // Same preference order as the normal sprite, but shiny variants; fall back to normal art
    const shinyOf = (v) => v.sprites?.frontShiny
    if (edition?.spriteVersionIds) {
      for (const verId of edition.spriteVersionIds) {
        const match = versions.find((v) => v.id === verId && shinyOf(v))
        if (match) return { src: shinyOf(match), pixelated: !match.isHighRes }
      }
    }
    if (
      versions.length > 0 &&
      (!edition || edition.id === DEFAULT_EDITION || edition.gen >= 8)
    ) {
      const home = versions.find((v) => v.id === 'other/home' && shinyOf(v))
      if (home) return { src: shinyOf(home), pixelated: false }
      const art = versions.find(
        (v) => v.id === 'other/official-artwork' && shinyOf(v),
      )
      if (art) return { src: shinyOf(art), pixelated: false }
    }
    const any = versions.find((v) => shinyOf(v))
    if (any) return { src: shinyOf(any), pixelated: !any.isHighRes }
    // No shiny art available: fall back to the normal sprite
  }

  if (edition?.spriteVersionIds) {
    for (const verId of edition.spriteVersionIds) {
      const match = versions.find((v) => v.id === verId && v.sprites?.front)
      if (match) {
        return { src: match.sprites.front, pixelated: !match.isHighRes }
      }
    }
  }

  if (
    versions.length > 0 &&
    (!edition || edition.id === DEFAULT_EDITION || edition.gen >= 8)
  ) {
    const home = versions.find((v) => v.id === 'other/home' && v.sprites?.front)
    if (home) return { src: home.sprites.front, pixelated: false }
    const art = versions.find(
      (v) => v.id === 'other/official-artwork' && v.sprites?.front,
    )
    if (art) return { src: art.sprites.front, pixelated: false }
  }

  if (info?.sprite) {
    return { src: info.sprite, pixelated: true }
  }
  return { src: fallbackUrl, pixelated: true }
}
