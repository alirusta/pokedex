import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { normalizeEvolutionDetail } = await import('../src/services/pokeapi.js')
const { formatEvolutionTriggers, getEvolutionInfo } =
  await import('../src/utils/evolutionFormat.js')
const { EVOLUTION_OVERRIDES } =
  await import('../src/data/evolutionOverrides.js')
const { TRANSLATIONS } = await import('../src/i18n/translations.js')
const { loadItemCatalog, getItemCategory } =
  await import('../src/services/itemdex.js')
await loadItemCatalog()

// Evolution chains are fetched at runtime; these are trimmed from real PokéAPI responses
const FIXTURES = {
  palafin: [
    {
      trigger: { name: 'level-up' },
      min_level: 38,
      needs_multiplayer: true,
    },
  ],
  annihilape: [
    {
      trigger: {
        name: 'use-move',
      },
      used_move: {
        name: 'rage-fist',
      },
      min_move_count: 20,
    },
  ],
  basculegion: [
    {
      trigger: {
        name: 'recoil-damage',
      },
      gender: 2,
      required_pokemon_form: {
        name: 'basculin-white-striped',
      },
      evolved_pokemon_form: {
        name: 'basculegion-male',
      },
      min_damage_taken: 294,
    },
    {
      trigger: {
        name: 'recoil-damage',
      },
      gender: 1,
      required_pokemon_form: {
        name: 'basculin-white-striped',
      },
      evolved_pokemon_form: {
        name: 'basculegion-female',
      },
      min_damage_taken: 294,
    },
  ],
  brambleghast: [
    {
      trigger: {
        name: 'level-up',
      },
      min_steps: 1000,
    },
  ],
  dudunsparce: [
    {
      trigger: {
        name: 'level-up',
      },
      known_move: {
        name: 'hyper-drill',
      },
      evolved_pokemon_form: {
        name: 'dudunsparce-two-segment',
      },
    },
    {
      trigger: {
        name: 'level-up',
      },
      known_move: {
        name: 'hyper-drill',
      },
      evolved_pokemon_form: {
        name: 'dudunsparce-three-segment',
      },
    },
  ],
  gholdengo: [
    {
      trigger: {
        name: 'gimmighoul-coins',
      },
    },
  ],
  kingambit: [
    {
      trigger: {
        name: 'three-defeated-bisharp',
      },
    },
  ],
  maushold: [
    {
      trigger: {
        name: 'in-battle-level-up',
      },
      min_level: 25,
      evolved_pokemon_form: {
        name: 'maushold-family-of-four',
      },
    },
    {
      trigger: {
        name: 'in-battle-level-up',
      },
      min_level: 25,
      evolved_pokemon_form: {
        name: 'maushold-family-of-three',
      },
    },
  ],
  melmetal: [
    {
      trigger: {
        name: 'meltan-candies',
      },
    },
  ],
  overqwil: [
    {
      trigger: {
        name: 'strong-style-move',
      },
      required_pokemon_form: {
        name: 'qwilfish-hisui',
      },
      used_move: {
        name: 'barb-barrage',
      },
      min_move_count: 20,
    },
    {
      trigger: {
        name: 'level-up',
      },
      known_move: {
        name: 'barb-barrage',
      },
      required_pokemon_form: {
        name: 'qwilfish-hisui',
      },
    },
    {
      trigger: {
        name: 'use-move',
      },
      required_pokemon_form: {
        name: 'qwilfish-hisui',
      },
      used_move: {
        name: 'barb-barrage',
      },
      min_move_count: 20,
    },
  ],
  pawmot: [
    {
      trigger: {
        name: 'level-up',
      },
      min_steps: 1000,
    },
  ],
  rabsca: [
    {
      trigger: {
        name: 'level-up',
      },
      min_steps: 1000,
    },
  ],
  runerigus: [
    {
      trigger: {
        name: 'take-damage',
      },
      location: {
        name: 'dusty-bowl',
      },
      required_pokemon_form: {
        name: 'yamask-galar',
      },
      min_damage_taken: 49,
    },
    {
      trigger: {
        name: 'take-damage',
      },
      location: {
        name: 'lumiose-city',
      },
      required_pokemon_form: {
        name: 'yamask-galar',
      },
      min_damage_taken: 49,
    },
  ],
  sirfetchd: [
    {
      trigger: {
        name: 'three-critical-hits',
      },
      required_pokemon_form: {
        name: 'farfetchd-galar',
      },
    },
  ],
  ursaluna: [
    {
      item: {
        name: 'peat-block',
      },
      trigger: {
        name: 'use-item',
      },
      time_of_day: 'full-moon',
    },
  ],
  urshifu: [
    {
      trigger: {
        name: 'tower-of-darkness',
      },
      evolved_pokemon_form: {
        name: 'urshifu-single-strike',
      },
    },
    {
      trigger: {
        name: 'tower-of-waters',
      },
      evolved_pokemon_form: {
        name: 'urshifu-rapid-strike',
      },
    },
    {
      item: {
        name: 'scroll-of-darkness',
      },
      trigger: {
        name: 'use-item',
      },
      evolved_pokemon_form: {
        name: 'urshifu-single-strike',
      },
    },
    {
      item: {
        name: 'scroll-of-waters',
      },
      trigger: {
        name: 'use-item',
      },
      evolved_pokemon_form: {
        name: 'urshifu-rapid-strike',
      },
    },
  ],
  wyrdeer: [
    {
      trigger: {
        name: 'agile-style-move',
      },
      used_move: {
        name: 'psyshield-bash',
      },
      min_move_count: 20,
    },
  ],
}

const normalized = Object.fromEntries(
  Object.entries(FIXTURES).map(([slug, rows]) => [
    slug,
    rows.map((row) => normalizeEvolutionDetail(row)),
  ]),
)

// Every checked evolution resolves to something more useful than "Special"
test('no fixture evolution falls back to Special in any language', () => {
  const offending = []
  for (const [lang, t] of Object.entries(TRANSLATIONS)) {
    for (const [slug, details] of Object.entries(normalized)) {
      const badges = formatEvolutionTriggers(details, lang, t, slug)
      if (
        badges.includes(t.evoTriggers.special) ||
        badges.some((b) => !b || /[{}]|undefined|null/.test(b))
      ) {
        offending.push(slug + ' (' + lang + ')')
      }
    }
  }
  assert.deepEqual(
    offending,
    [],
    'Unresolved evolutions: ' + offending.join(', '),
  )
})

test('generic formatter handles Gen 8/9 triggers without overrides', () => {
  const expected = {
    sirfetchd: ['3 critical hits', '3 Volltreffer', '急所に3回'],
    runerigus: ['49+ damage', '49+ Schaden', '49以上のダメージ'],
    basculegion: [
      '294+ recoil damage',
      '294+ Rückstoßschaden',
      '反動ダメージ294以上',
    ],
    wyrdeer: [
      'Agile Psyshield Bash ×20',
      'Tempotechnik: Barrierenstoß ×20',
      '早業 バリアーラッシュ ×20',
    ],
    annihilape: ['Rage Fist ×20', 'Zornesfaust ×20', 'ふんどのこぶし ×20'],
    pawmot: ['1,000 steps', '1.000 Schritte', '1,000歩'],
  }
  for (const [slug, values] of Object.entries(expected)) {
    ;['en', 'de', 'ja'].forEach((lang, i) => {
      assert.deepEqual(
        formatEvolutionTriggers(normalized[slug], lang, TRANSLATIONS[lang]),
        [values[i]],
        slug + ' (' + lang + ')',
      )
    })
  }

  const towers = ['towerDarkness', 'towerWaters']
  for (const [lang, t] of Object.entries(TRANSLATIONS)) {
    towers.forEach((key, i) => {
      assert.deepEqual(
        formatEvolutionTriggers([normalized.urshifu[i]], lang, t),
        [t.evoTriggers[key]],
      )
    })
    assert.deepEqual(
      formatEvolutionTriggers([normalized.overqwil[0]], lang, t),
      [
        t.evoTriggers.strongMove
          .replace(
            '{move}',
            {
              en: 'Barb Barrage',
              de: 'Giftstachelregen',
              ja: 'どくばりセンボン',
            }[lang],
          )
          .replace('{count}', '20'),
      ],
    )
    assert.equal(
      formatEvolutionTriggers(normalized.palafin, lang, t)[1],
      t.evoTriggers.multiplayer,
    )
  }
  // Existing supported methods keep their previous badge
  assert.deepEqual(
    formatEvolutionTriggers(normalized.overqwil, 'en', TRANSLATIONS.en),
    ['Barb Barrage'],
  )
})

test('overrides fill gaps and leave complete generic badges unchanged', () => {
  for (const [lang, t] of Object.entries(TRANSLATIONS)) {
    for (const [slug, override] of Object.entries(EVOLUTION_OVERRIDES)) {
      assert.ok(normalized[slug], 'Missing fixture for ' + slug)
      const [badge, description] = override[lang]
      assert.ok(badge && description && badge !== t.evoTriggers.special, slug)
      const info = getEvolutionInfo(normalized[slug], lang, t, slug)
      assert.equal(info.description, description)
      assert.ok(info.badges.length > 0)
    }

    assert.deepEqual(
      formatEvolutionTriggers(normalized.ursaluna, lang, t, 'ursaluna'),
      formatEvolutionTriggers(normalized.ursaluna, lang, t),
    )
    assert.deepEqual(
      formatEvolutionTriggers(normalized.urshifu, lang, t, 'urshifu'),
      EVOLUTION_OVERRIDES.urshifu.alternatives.map((alt) => alt.badge[lang]),
    )
  }

  // Unknown conditions still use the old fallback for species without an override
  const en = TRANSLATIONS.en
  assert.deepEqual(
    formatEvolutionTriggers(
      [normalizeEvolutionDetail({ trigger: { name: 'unclassified' } })],
      'en',
      en,
      'unknown',
    ),
    [en.evoTriggers.special],
  )
})

test('local default-form slugs use the same overrides', () => {
  const t = TRANSLATIONS.en
  for (const [form, slug] of [
    ['urshifu-single-strike', 'urshifu'],
    ['urshifu-rapid-strike', 'urshifu'],
    ['maushold-family-of-four', 'maushold'],
    ['dudunsparce-two-segment', 'dudunsparce'],
  ]) {
    assert.deepEqual(
      getEvolutionInfo(normalized[slug], 'en', t, form),
      getEvolutionInfo(normalized[slug], 'en', t, slug),
    )
  }
})

test('override items refer to existing Itemdex entries, except Gimmighoul Coins', () => {
  assert.equal(EVOLUTION_OVERRIDES.kingambit.itemSlug, 'leaders-crest')
  assert.equal(EVOLUTION_OVERRIDES.gholdengo.itemSlug, 'gimmighoul-coin')
  assert.equal(EVOLUTION_OVERRIDES.ursaluna.itemSlug, 'peat-block')
  for (const slug of [
    'leaders-crest',
    'peat-block',
    'scroll-of-darkness',
    'scroll-of-waters',
  ]) {
    assert.ok(getItemCategory(slug), slug)
  }
  assert.equal(getItemCategory('gimmighoul-coin'), null)
})
