import { useEffect, useRef, useState } from 'react'
import {
  isSpriteLoaded,
  markSpriteLoaded,
  preloadSprites,
} from '../services/spriteCache'
import { formatSlug } from '../services/pokeapi'
import FormSwitcher from './FormSwitcher'
import { PokemonInspector } from './PokemonInspector'
import { SpriteViewer } from './SpriteViewer'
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
 * Clicking the sprite or expand button expands the in-LCD interactive sprite viewer.
 */
export function PokemonCard({
  pokemon,
  lang,
  t,
  isFormLoading,
  onSelectForm,
  onSelectPokemon,
  onSelectItem,
  onFilterAbility,
  onPlayCry,
  isFavorite,
  onToggleFavorite,
  onAddToTeam,
  onResetPokedex,
}) {
  // Brief "Added!" / "Team full" note next to the + Team button
  const [teamNote, setTeamNote] = useState(null)
  const teamNoteTimer = useRef(null)
  useEffect(() => () => clearTimeout(teamNoteTimer.current), [])
  function handleAddToTeam() {
    setTeamNote(onAddToTeam(pokemon) ? 'added' : 'teamFull')
    clearTimeout(teamNoteTimer.current)
    teamNoteTimer.current = setTimeout(() => setTeamNote(null), 1800)
  }

  // Kept as a clean top-level state so it can drive future per-version moves,
  // Pokédex flavor text, and backend queries without restructuring the card.
  const [selectedVersion, setSelectedVersion] = useState('default')
  const [isBack, setIsBack] = useState(false)
  const [isShiny, setIsShiny] = useState(false)
  const [failedSrc, setFailedSrc] = useState(null)
  const [isViewerOpen, setIsViewerOpen] = useState(false)
  const [loadedSrc, setLoadedSrc] = useState(null)
  const expandBtnRef = useRef(null)
  const stageImgRef = useRef(null)

  // Localized name for the active language; updates instantly when switching language
  const displayName = pokemon.names[lang] || formatSlug(pokemon.slug)
  const genus = pokemon.genus[lang]
  // National Pokédex number, padded to three digits (#025)
  const dexNumber = `#${String(pokemon.id).padStart(3, '0')}`

  const versionEntry =
    selectedVersion === 'default'
      ? null
      : (pokemon.versions.find((v) => v.id === selectedVersion) ?? null)

  const activeVersionId = versionEntry ? selectedVersion : 'default'
  const activeSprites = versionEntry ? versionEntry.sprites : pokemon.sprites
  const isCustomVersion = Boolean(versionEntry)

  const hasBack = Boolean(activeSprites.back || activeSprites.backShiny)
  const hasShiny = Boolean(
    activeSprites.frontShiny ||
    activeSprites.backShiny ||
    (!isCustomVersion && pokemon.sprites.artworkShiny),
  )
  const hasCry = Boolean(pokemon.cries?.latest || pokemon.cries?.legacy)

  const rawPick = pickSprite(activeSprites, pokemon.sprites, {
    isShiny: isShiny && hasShiny,
    isBack: isBack && hasBack,
    isCustomVersion,
    forceArtwork: false,
  })
  const { src, isPixel } =
    failedSrc && failedSrc === rawPick.src
      ? pickSprite(activeSprites, pokemon.sprites, {
          isShiny: isShiny && hasShiny,
          isBack: isBack && hasBack,
          isCustomVersion,
          forceArtwork: true,
        })
      : rawPick

  // Pixel game sprites stay razor-sharp; Official Artwork and Pokémon HOME use smooth scaling
  const isHighRes =
    !isPixel ||
    Boolean(versionEntry?.isHighRes) ||
    (Boolean(src) && /\/(official-artwork|home)\//.test(src))

  function handleVersionChange(event) {
    const nextId = event.target.value
    setSelectedVersion(nextId)
    setFailedSrc(null)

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

  // Quietly preload the 3 immediate sibling sprites for the active version (Front/Back/Shiny)
  useEffect(() => {
    preloadSprites(
      [
        activeSprites.front,
        activeSprites.back,
        activeSprites.frontShiny,
        activeSprites.backShiny,
      ],
      src,
    )
  }, [
    activeSprites.front,
    activeSprites.back,
    activeSprites.frontShiny,
    activeSprites.backShiny,
    src,
  ])

  const isStageSpriteLoading =
    Boolean(src) && loadedSrc !== src && !isSpriteLoaded(src)

  // Catch already-cached sprites whose load completed before onLoad attached
  useEffect(() => {
    if (!src || isViewerOpen || isSpriteLoaded(src)) return
    const img = stageImgRef.current
    if (!img || !img.complete || img.naturalWidth === 0) return
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      markSpriteLoaded(src)
      setLoadedSrc(src)
    })
    return () => {
      cancelled = true
    }
  }, [src, isViewerOpen])

  function handleStageSpriteLoad() {
    if (!src) return
    markSpriteLoaded(src)
    setLoadedSrc(src)
  }

  function handleSpriteError() {
    if (src) setLoadedSrc(src)
    if (isPixel && !isCustomVersion && src) {
      setFailedSrc(src)
    }
  }

  function handleCloseViewer() {
    setIsViewerOpen(false)
    // Restore focus to the expand button after the stage re-renders
    requestAnimationFrame(() => expandBtnRef.current?.focus())
  }

  const spriteAltParts = [displayName]
  if (isBack && hasBack) spriteAltParts.push(t.spriteBack)
  if (isShiny && hasShiny) spriteAltParts.push(t.shinyActive)
  const spriteAlt = spriteAltParts.join(' — ')

  const formSwitcherElement =
    pokemon.varieties.length > 1 ? (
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
    ) : null

  const stageControlsElement = (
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
            value={activeVersionId}
            onChange={handleVersionChange}
          >
            <option value="default">{t.versionDefault}</option>
            {pokemon.versions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.labelKey ? (t[v.labelKey] ?? v.label) : v.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  )

  if (isViewerOpen) {
    return (
      <article className={styles.card} aria-label={displayName}>
        <SpriteViewer
          src={src}
          alt={spriteAlt}
          isHighRes={isHighRes}
          isShiny={isShiny && hasShiny}
          dexNumber={dexNumber}
          displayName={displayName}
          formSwitcherSlot={formSwitcherElement}
          controlsSlot={stageControlsElement}
          onSpriteError={handleSpriteError}
          t={t}
          onClose={handleCloseViewer}
          onReset={onResetPokedex}
        />
      </article>
    )
  }

  return (
    <article className={styles.card} aria-label={displayName}>
      {/* Lead column on wide screens: identity, actions, forms and sprite stage */}
      <div className={styles.cardLead}>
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

        {/* Favorite + quick add to the active Team Lab team */}
        <div className={styles.quickActions}>
          <button
            type="button"
            className={styles.quickBtn}
            aria-pressed={isFavorite}
            onClick={() => onToggleFavorite(pokemon)}
          >
            {isFavorite ? '★' : '☆'} {t.lab.favorite}
          </button>
          <button
            type="button"
            className={styles.quickBtn}
            onClick={handleAddToTeam}
          >
            + {t.lab.team}
          </button>
          <span className={styles.quickNote} role="status" aria-live="polite">
            {teamNote ? t.lab[teamNote] : null}
          </span>
        </div>

        {/* Special-form switcher (Mega, Gigantamax, regional forms, etc.) */}
        {formSwitcherElement}

        {/* Interactive sprite stage + compact controls */}
        <div
          className={`${styles.stage} ${isShiny && hasShiny ? styles.stageShiny : ''}`}
        >
          {isStageSpriteLoading && (
            <span
              className={styles.loadingPill}
              role="status"
              aria-live="polite"
            >
              {t.spriteLoading}
            </span>
          )}

          <button
            ref={expandBtnRef}
            type="button"
            className={styles.expandBtn}
            onClick={() => src && setIsViewerOpen(true)}
            disabled={!src}
            aria-label={t.viewerOpenAria}
            title={t.viewerOpenLabel}
          >
            <svg
              className={styles.expandIcon}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
          </button>

          <button
            type="button"
            className={styles.spriteTrigger}
            onClick={() => src && setIsViewerOpen(true)}
            disabled={!src}
            aria-label={t.viewerOpenAria}
            title={t.viewerOpenLabel}
          >
            {src ? (
              <img
                ref={stageImgRef}
                src={src}
                alt={spriteAlt}
                className={`${isHighRes ? styles.spriteArtwork : styles.spritePixel} ${isStageSpriteLoading ? styles.spriteLoading : ''}`}
                onLoad={handleStageSpriteLoad}
                onError={handleSpriteError}
              />
            ) : (
              <span className={styles.noSprite}>{t.noSprite}</span>
            )}
          </button>

          {stageControlsElement}
        </div>
      </div>

      {/* Lower LCD tabbed inspector: keyed by slug so form changes refresh moves/abilities */}
      <PokemonInspector
        key={pokemon.slug}
        pokemon={pokemon}
        lang={lang}
        t={t}
        onSelectPokemon={onSelectPokemon}
        onSelectItem={onSelectItem}
        onFilterAbility={onFilterAbility}
      />
    </article>
  )
}
