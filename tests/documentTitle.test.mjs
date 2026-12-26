import './vite-compat.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { buildDocumentTitle } = await import('../src/utils/documentTitle.js')
const { TRANSLATIONS } = await import('../src/i18n/translations.js')

const golett = {
  id: 622,
  slug: 'golett',
  names: { en: 'Golett', de: 'Golbit', ja: 'ゴビット' },
}

test('Pokédex tab shows the localized Pokémon while open', () => {
  assert.equal(
    buildDocumentTitle({
      mode: 'pokedex',
      isOpen: true,
      pokemon: golett,
      lang: 'en',
      t: TRANSLATIONS.en,
    }),
    'Golett (#622) — Grand Pokédex',
  )
  assert.equal(
    buildDocumentTitle({
      mode: 'pokedex',
      isOpen: true,
      pokemon: golett,
      lang: 'de',
      t: TRANSLATIONS.de,
    }),
    'Golbit (#622) — Grand Pokédex',
  )
  assert.equal(
    buildDocumentTitle({
      mode: 'pokedex',
      isOpen: true,
      pokemon: golett,
      lang: 'ja',
      t: TRANSLATIONS.ja,
    }),
    'ゴビット (#622) — Grand Pokédex',
  )
})

test('closed, reset or empty Pokédex falls back to the brand', () => {
  // Closing keeps the last Pokémon rendered, so isOpen decides
  assert.equal(
    buildDocumentTitle({
      mode: 'pokedex',
      isOpen: false,
      pokemon: golett,
      lang: 'en',
      t: TRANSLATIONS.en,
    }),
    'Grand Pokédex',
  )
  assert.equal(
    buildDocumentTitle({
      mode: 'pokedex',
      isOpen: false,
      pokemon: null,
      lang: 'ja',
      t: TRANSLATIONS.ja,
    }),
    'Grand Pokédex',
  )
})

test('Team Lab and Battle Arena use their localized labels in every language', () => {
  const expected = {
    en: ['Team Lab — Grand Pokédex', 'Battle Arena — Grand Pokédex'],
    de: ['Team-Labor — Grand Pokédex', 'Kampfarena — Grand Pokédex'],
    ja: ['チームラボ — Grand Pokédex', 'バトルアリーナ — Grand Pokédex'],
  }
  for (const [lang, [lab, arena]] of Object.entries(expected)) {
    const t = TRANSLATIONS[lang]
    // A loaded Pokémon must not leak into the other modes' titles
    assert.equal(
      buildDocumentTitle({
        mode: 'teamLab',
        isOpen: true,
        pokemon: golett,
        lang,
        t,
      }),
      lab,
    )
    assert.equal(
      buildDocumentTitle({
        mode: 'battleArena',
        isOpen: true,
        pokemon: golett,
        lang,
        t,
      }),
      arena,
    )
  }
})
