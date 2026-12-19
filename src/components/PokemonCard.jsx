import { useState } from 'react'
import { formatSlug } from '../services/pokeapi'
import FormSwitcher from './FormSwitcher'
import styles from './PokemonCard.module.css'

// Background + high-contrast text color for every Pokémon type
const TYPE_COLORS = {
  normal: { bg: '#a8a77a', text: '#1c1917' },
  fire: { bg: '#dc2626', text: '#ffffff' },
  water: { bg: '#2563eb', text: '#ffffff' },
  electric: { bg: '#eab308', text: '#1c1917' },
  grass: { bg: '#16a34a', text: '#ffffff' },
  ice: { bg: '#67e8f9', text: '#083344' },
  fighting: { bg: '#b91c1c', text: '#ffffff' },
  poison: { bg: '#9333ea', text: '#ffffff' },
  ground: { bg: '#d97706', text: '#1c1917' },
  flying: { bg: '#6366f1', text: '#ffffff' },
  psychic: { bg: '#db2777', text: '#ffffff' },
  bug: { bg: '#84cc16', text: '#1a2e05' },
  rock: { bg: '#a16207', text: '#ffffff' },
  ghost: { bg: '#6d28d9', text: '#ffffff' },
  dragon: { bg: '#4f46e5', text: '#ffffff' },
  dark: { bg: '#374151', text: '#ffffff' },
  steel: { bg: '#94a3b8', text: '#0f172a' },
  fairy: { bg: '#f472b6', text: '#4a044e' },
}

const MAX_BASE_STAT = 255

// Stat bar color by strength: low red, medium orange, good green, great blue
function getStatBarColor(value) {
  if (value < 50) return '#ef4444'
  if (value < 90) return '#f59e0b'
  if (value < 120) return '#10b981'
  return '#0ea5e9'
}

/**
 * Picks the best available sprite for the active version + front/back + shiny state.
 * Falls back to official artwork (normal or shiny) when default pixel sprites are missing.
 */
function pickSprite(
  activeSprites,
  fallbackSprites,
  { isShiny, isBack, isCustomVersion, forceArtwork },
) {
  if (!forceArtwork) {
    if (isShiny) {
      if (isBack && activeSprites.backShiny) {
        return { src: activeSprites.backShiny, isPixel: true }
      }
      if (activeSprites.frontShiny) {
        return { src: activeSprites.frontShiny, isPixel: true }
      }
    } else {
      if (isBack && activeSprites.back) {
        return { src: activeSprites.back, isPixel: true }
      }
      if (activeSprites.front) {
        return { src: activeSprites.front, isPixel: true }
      }
    }
  }

  // Only fall back to official artwork on the Default / Latest view
  if (!isCustomVersion) {
    if (isShiny && fallbackSprites.artworkShiny) {
      return { src: fallbackSprites.artworkShiny, isPixel: false }
    }
    if (fallbackSprites.artwork) {
      return { src: fallbackSprites.artwork, isPixel: false }
    }
  }

  return { src: null, isPixel: false }
}

/**
 * Displays a single Pokémon's Pokédex entry: number, localized name, type pills,
 * special-form switcher, sprite stage with Front/Back, Shiny, Cry & Version controls,
 * base stat bars, and abilities.
 */
export function PokemonCard({
  pokemon,
  lang,
  t,
  isFormLoading,
  onSelectForm,
  onPlayCry,
}) {
  // Kept as a clean top-level state so it can drive future per-version moves,
  // Pokédex flavor text, and backend queries without restructuring the card.
  const [selectedVersion, setSelectedVersion] = useState('default')
  const [isBack, setIsBack] = useState(false)
  const [isShiny, setIsShiny] = useState(false)
  const [pixelFailed, setPixelFailed] = useState(false)

  // Localized name for the active language; updates instantly when switching language
  const displayName = pokemon.names[lang] || formatSlug(pokemon.slug)
  const genus = pokemon.genus[lang]
  const flavorText = pokemon.flavorText[lang]
  const measure = (value, unit) =>
    `${value.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0${unit}`
  // National Pokédex number, padded to three digits (#025)
  const dexNumber = `#${String(pokemon.id).padStart(3, '0')}`

  const versionEntry =
    selectedVersion === 'default'
      ? null
      : (pokemon.versions.find((v) => v.id === selectedVersion) ?? null)

  const activeSprites = versionEntry ? versionEntry.sprites : pokemon.sprites
  const isCustomVersion = Boolean(versionEntry)

  const hasBack = Boolean(activeSprites.back || activeSprites.backShiny)
  const hasShiny = Boolean(
    activeSprites.frontShiny ||
    activeSprites.backShiny ||
    (!isCustomVersion && pokemon.sprites.artworkShiny),
  )
  const hasCry = Boolean(pokemon.cries?.latest || pokemon.cries?.legacy)

  const { src, isPixel } = pickSprite(activeSprites, pokemon.sprites, {
    isShiny: isShiny && hasShiny,
    isBack: isBack && hasBack,
    isCustomVersion,
    forceArtwork: pixelFailed,
  })

  function handleVersionChange(event) {
    const nextId = event.target.value
    setSelectedVersion(nextId)
    setPixelFailed(false)

    const nextEntry =
      nextId === 'default'
        ? null
        : (pokemon.versions.find((v) => v.id === nextId) ?? null)
    const nextSprites = nextEntry ? nextEntry.sprites : pokemon.sprites

    // Cleanly reset active flags if the chosen game version lacks back or shiny sprites
    if (!nextSprites.back && !nextSprites.backShiny) {
      setIsBack(false)
    }
    const nextHasShiny = Boolean(
      nextSprites.frontShiny ||
      nextSprites.backShiny ||
      (!nextEntry && pokemon.sprites.artworkShiny),
    )
    if (!nextHasShiny) {
      setIsShiny(false)
    }
  }

  function handleToggleShiny() {
    if (!hasShiny) return
    setIsShiny((prev) => !prev)
  }

  const spriteAltParts = [displayName]
  if (isBack && hasBack) spriteAltParts.push(t.spriteBack)
  if (isShiny && hasShiny) spriteAltParts.push(t.shinyActive)
  const spriteAlt = spriteAltParts.join(' — ')

  return (
    <article className={styles.card} aria-label={displayName}>
      <header className={styles.header}>
        <div className={styles.identity}>
          <span className={styles.dexNumber}>{dexNumber}</span>
          <h2 className={styles.name}>{displayName}</h2>
        </div>
        {genus && <p className={styles.genus}>{genus}</p>}

        <div className={styles.types}>
          {pokemon.types.map((typeKey) => {
            const palette = TYPE_COLORS[typeKey] ?? {
              bg: '#64748b',
              text: '#ffffff',
            }
            const label = t.types[typeKey] ?? formatSlug(typeKey)
            return (
              <span
                key={typeKey}
                className={styles.typePill}
                style={{ backgroundColor: palette.bg, color: palette.text }}
              >
                {label}
              </span>
            )
          })}
        </div>
      </header>

      {/* Special-form switcher (Mega, Gigantamax, regional forms, etc.) */}
      {pokemon.varieties.length > 1 && (
        <FormSwitcher
          forms={pokemon.varieties.map((v) => ({
            slug: v.slug,
            label: v.isDefault ? t.baseForm : v.label,
          }))}
          activeSlug={pokemon.slug}
          disabled={isFormLoading}
          label={t.formsLabel}
          moreLabel={(count) => t.moreForms.replace('{count}', count)}
          onSelect={onSelectForm}
        />
      )}

      {/* Interactive sprite stage + compact controls */}
      <div
        className={`${styles.stage} ${isShiny && hasShiny ? styles.stageShiny : ''}`}
      >
        <button
          type="button"
          className={styles.spriteTrigger}
          onClick={handleToggleShiny}
          disabled={!hasShiny}
          aria-label={t.shinyToggleAria}
          aria-pressed={isShiny && hasShiny}
        >
          {src ? (
            <img
              src={src}
              alt={spriteAlt}
              className={isPixel ? styles.spritePixel : styles.spriteArtwork}
              onError={() => {
                if (isPixel && !isCustomVersion) setPixelFailed(true)
              }}
            />
          ) : (
            <span className={styles.noSprite}>{t.noSprite}</span>
          )}
        </button>

        <div className={styles.stageControls}>
          <div className={styles.stageButtons}>
            <button
              type="button"
              className={`${styles.ctrlBtn} ${isBack && hasBack ? styles.ctrlBtnActive : ''}`}
              aria-pressed={isBack && hasBack}
              aria-label={t.spriteViewAria}
              disabled={!hasBack}
              onClick={() => setIsBack((prev) => !prev)}
            >
              <span aria-hidden="true">⇄</span>
              <span>{isBack && hasBack ? t.spriteBack : t.spriteFront}</span>
            </button>

            <button
              type="button"
              className={`${styles.ctrlBtn} ${isShiny && hasShiny ? styles.ctrlBtnShiny : ''}`}
              aria-pressed={isShiny && hasShiny}
              aria-label={t.shinyToggleAria}
              disabled={!hasShiny}
              onClick={handleToggleShiny}
            >
              <span aria-hidden="true">✨</span>
              <span>{t.shinyLabel}</span>
            </button>

            <button
              type="button"
              className={styles.ctrlBtn}
              aria-label={t.cryAria}
              disabled={!hasCry}
              onClick={() => onPlayCry(pokemon.cries)}
            >
              <span aria-hidden="true">🔊</span>
              <span>{t.cryLabel}</span>
            </button>
          </div>

          {pokemon.versions.length > 0 && (
            <label className={styles.versionWrap}>
              <span className={styles.versionLabel}>{t.versionLabel}</span>
              <select
                className={styles.versionSelect}
                value={selectedVersion}
                onChange={handleVersionChange}
                aria-label={t.versionLabel}
              >
                <option value="default">{t.versionDefault}</option>
                {pokemon.versions.map((ver) => (
                  <option key={ver.id} value={ver.id}>
                    {ver.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {/* Pokédex entry (newest game) with height and weight */}
      <div className={styles.entry}>
        {flavorText && <p className={styles.flavor}>{flavorText}</p>}
        <dl className={styles.measures}>
          <div className={styles.measure}>
            <dt>{t.heightLabel}</dt>
            <dd>{measure(pokemon.heightM, 'm')}</dd>
          </div>
          <div className={styles.measure}>
            <dt>{t.weightLabel}</dt>
            <dd>{measure(pokemon.weightKg, 'kg')}</dd>
          </div>
        </dl>
      </div>

      {/* Base stats with a bar for each value (scaled to the maximum base stat of 255) */}
      <section aria-labelledby="pokedex-stats-heading">
        <h3 id="pokedex-stats-heading" className={styles.sectionTitle}>
          {t.statsHeading}
        </h3>
        <ul className={styles.statsList}>
          {pokemon.stats.map((stat) => {
            const label = t.stats[stat.key] ?? formatSlug(stat.key)
            const widthPct = Math.min(
              100,
              Math.round((stat.value / MAX_BASE_STAT) * 100),
            )
            return (
              <li key={stat.key} className={styles.statRow}>
                <span className={styles.statLabel}>{label}</span>
                <span className={styles.statValue}>{stat.value}</span>
                <div className={styles.barTrack} aria-hidden="true">
                  <div
                    className={styles.barFill}
                    style={{
                      width: `${widthPct}%`,
                      backgroundColor: getStatBarColor(stat.value),
                    }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      {/* Abilities, with a tag on the hidden ability */}
      <section aria-labelledby="pokedex-abilities-heading">
        <h3 id="pokedex-abilities-heading" className={styles.sectionTitle}>
          {t.abilitiesHeading}
        </h3>
        <ul className={styles.abilitiesList}>
          {pokemon.abilities.map((ability) => (
            <li key={ability.slug} className={styles.abilityPill}>
              <span>{ability.names?.[lang] || ability.label}</span>
              {ability.isHidden && (
                <span className={styles.hiddenTag}>{t.hiddenAbility}</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}
