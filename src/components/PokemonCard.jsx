import { useState } from 'react'
import { formatSlug } from '../services/pokeapi'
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
 * Picks the best available sprite for the current hover + shiny state,
 * falling back to official artwork if pixel sprites are missing or fail to load.
 */
function pickSprite(sprites, { isShiny, isHovered, forceArtwork }) {
  if (!forceArtwork) {
    if (isShiny) {
      if (isHovered && sprites.backShiny)
        return { src: sprites.backShiny, isPixel: true }
      if (sprites.frontShiny) return { src: sprites.frontShiny, isPixel: true }
    } else {
      if (isHovered && sprites.back) return { src: sprites.back, isPixel: true }
      if (sprites.front) return { src: sprites.front, isPixel: true }
    }
  }

  if (isShiny && sprites.artworkShiny) {
    return { src: sprites.artworkShiny, isPixel: false }
  }
  if (sprites.artwork) {
    return { src: sprites.artwork, isPixel: false }
  }

  return { src: null, isPixel: false }
}

/**
 * Displays a single Pokémon's Pokédex entry: number, localized name, type pills,
 * interactive front/back/shiny sprite, base stat bars, and abilities.
 */
export function PokemonCard({ pokemon, lang, t }) {
  const [isShiny, setIsShiny] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [pixelFailed, setPixelFailed] = useState(false)

  // Localized name for the active language; updates instantly when switching language
  const displayName = pokemon.names[lang] || formatSlug(pokemon.slug)
  // National Pokédex number, padded to three digits (#025)
  const dexNumber = `#${String(pokemon.id).padStart(3, '0')}`

  const { src, isPixel } = pickSprite(pokemon.sprites, {
    isShiny,
    isHovered,
    forceArtwork: pixelFailed,
  })

  return (
    <article className={styles.card} aria-label={displayName}>
      <header className={styles.header}>
        <div className={styles.identity}>
          <span className={styles.dexNumber}>{dexNumber}</span>
          <h2 className={styles.name}>{displayName}</h2>
        </div>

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

      <div className={styles.stageWrap}>
        {/* Sprite stage: hover shows the back sprite, click toggles the shiny form */}
        <button
          type="button"
          className={`${styles.stage} ${isShiny ? styles.stageShiny : ''}`}
          aria-pressed={isShiny}
          aria-label={t.shinyToggleAria}
          onClick={() => setIsShiny((prev) => !prev)}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <span
            className={`${styles.shinyBadge} ${isShiny ? styles.shinyBadgeActive : ''}`}
            aria-hidden="true"
          >
            <span>✦</span>
            <span>{isShiny ? t.shinyActive : t.shinyHint}</span>
          </span>

          {src ? (
            <img
              src={src}
              alt={isShiny ? `${displayName} (${t.shinyActive})` : displayName}
              className={isPixel ? styles.spritePixel : styles.spriteArtwork}
              onError={() => {
                if (isPixel) setPixelFailed(true)
              }}
            />
          ) : (
            <span className={styles.noSprite}>{t.noSprite}</span>
          )}
        </button>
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
              <span>{ability.label}</span>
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
