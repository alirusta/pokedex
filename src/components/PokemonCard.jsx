import { useState } from 'react'
import { formatSlug } from '../services/pokeapi'
import FormSwitcher from './FormSwitcher'
import { PokemonInspector } from './PokemonInspector'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import styles from './PokemonCard.module.css'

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
 * Displays a single Pokémon's Pokédex entry: persistent upper stage (number, name,
 * genus, types, form switcher, sprite & controls) plus the lower tabbed inspector.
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
            const palette = TYPE_COLORS[typeKey] ?? FALLBACK_TYPE_COLOR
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
            {hasBack && (
              <button
                type="button"
                className={`${styles.ctrlBtn} ${isBack ? styles.ctrlBtnActive : ''}`}
                onClick={() => setIsBack((prev) => !prev)}
                aria-pressed={isBack}
                aria-label={t.spriteViewAria}
              >
                {isBack ? t.spriteBack : t.spriteFront}
              </button>
            )}

            <button
              type="button"
              className={`${styles.ctrlBtn} ${isShiny && hasShiny ? styles.ctrlBtnShiny : ''}`}
              onClick={handleToggleShiny}
              disabled={!hasShiny}
              aria-pressed={isShiny && hasShiny}
              aria-label={t.shinyToggleAria}
            >
              <span aria-hidden="true">✨</span>
              <span>{t.shinyLabel}</span>
            </button>

            <button
              type="button"
              className={styles.ctrlBtn}
              onClick={() => onPlayCry(pokemon.cries)}
              disabled={!hasCry}
              aria-label={t.cryAria}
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
              >
                <option value="default">{t.versionDefault}</option>
                {pokemon.versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {/* Lower LCD tabbed inspector: Overview (stats + abilities) | Moves */}
      <PokemonInspector pokemon={pokemon} lang={lang} t={t} />
    </article>
  )
}
