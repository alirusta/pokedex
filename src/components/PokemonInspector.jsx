import { useEffect, useMemo, useRef, useState } from 'react'
import {
  fetchMoveDetail,
  fetchTypeEffectiveness,
  formatSlug,
} from '../services/pokeapi'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import { EvolutionChain } from './EvolutionChain'
import { TypeIcon } from './TypeIcon'
import { PokemonMatchups } from './PokemonMatchups'
import styles from './PokemonInspector.module.css'

const MAX_BASE_STAT = 255
const MOVES_PER_PAGE_COMPACT = 6
const MOVES_PER_PAGE_WIDE = 12
const WIDE_CARD_QUERY = '(min-width: 1100px)'

// Track the two-column desktop card breakpoint so wide screens fill the right pane with 12 moves
function useWideCard() {
  const [isWide, setIsWide] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(WIDE_CARD_QUERY).matches,
  )
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return
    }
    const mq = window.matchMedia(WIDE_CARD_QUERY)
    const onChange = (e) => setIsWide(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return isWide
}

// Stat bar color by strength: low red, medium orange, good green, great blue
function getStatBarColor(value) {
  if (value < 50) return '#ef4444'
  if (value < 90) return '#f59e0b'
  if (value < 120) return '#10b981'
  return '#0ea5e9'
}

function getTypeColor(typeKey) {
  return TYPE_COLORS[typeKey] ?? FALLBACK_TYPE_COLOR
}

/**
 * Lower LCD panel of the Pokédex card:
 * - Overview tab (entry text, height/weight, base stats, clickable abilities -> Ability Detail)
 * - Moves tab (Level-Up / All filter, paginated 6-per-page lazy-loaded list -> Move Detail)
 * - Evolutions tab (lazy-loaded interactive evolution chain)
 * Mounted inside PokemonCard (keyed by pokemon.slug), so switching Pokémon resets cleanly.
 */
export function PokemonInspector({
  pokemon,
  lang,
  t,
  onSelectPokemon,
  onSelectItem,
  onFilterAbility,
}) {
  const levelUpMoves = useMemo(
    () => pokemon.moves.filter((move) => move.levelUpLevel !== null),
    [pokemon.moves],
  )
  const hasLevelUp = levelUpMoves.length > 0

  const [activeTab, setActiveTab] = useState('overview')
  const [selectedAbilitySlug, setSelectedAbilitySlug] = useState(null)
  const [moveFilter, setMoveFilter] = useState(() =>
    hasLevelUp ? 'level-up' : 'all',
  )
  const isWideCard = useWideCard()
  const movesPerPage = isWideCard ? MOVES_PER_PAGE_WIDE : MOVES_PER_PAGE_COMPACT
  const [page, setPage] = useState(0)
  const [selectedMoveIndex, setSelectedMoveIndex] = useState(null)

  // Local mirrors of cached move & type details for instant re-renders
  const [moveDetails, setMoveDetails] = useState({})
  const [failedMoves, setFailedMoves] = useState({})
  const [typeMatchups, setTypeMatchups] = useState({})

  const touchStartRef = useRef(null)
  const tabOverviewRef = useRef(null)
  const tabMovesRef = useRef(null)
  const tabEvolutionsRef = useRef(null)

  const filteredMoves = moveFilter === 'level-up' ? levelUpMoves : pokemon.moves
  const totalPages = Math.max(1, Math.ceil(filteredMoves.length / movesPerPage))
  const safePage = Math.min(page, totalPages - 1)
  const visibleMoves = useMemo(
    () =>
      filteredMoves.slice(
        safePage * movesPerPage,
        (safePage + 1) * movesPerPage,
      ),
    [filteredMoves, safePage, movesPerPage],
  )

  const selectedAbility = selectedAbilitySlug
    ? (pokemon.abilities.find((a) => a.slug === selectedAbilitySlug) ?? null)
    : null
  const selectedMove =
    selectedMoveIndex !== null
      ? (filteredMoves[selectedMoveIndex] ?? null)
      : null
  const selectedMoveDetail = selectedMove
    ? (moveDetails[selectedMove.slug] ?? null)
    : null

  // Escape closes any open detail subview cleanly
  useEffect(() => {
    if (!selectedAbility && !selectedMove) return

    function handleKeyDown(event) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      if (selectedAbility) setSelectedAbilitySlug(null)
      if (selectedMove) setSelectedMoveIndex(null)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedAbility, selectedMove])

  // Lazy-fetch only the currently visible page of moves in parallel
  useEffect(() => {
    if (activeTab !== 'moves' || visibleMoves.length === 0) return

    const missing = visibleMoves.filter(
      (move) => !moveDetails[move.slug] && !failedMoves[move.slug],
    )
    if (missing.length === 0) return

    let ignore = false
    Promise.all(
      missing.map((move) =>
        fetchMoveDetail(move.slug, move.url)
          .then((detail) => ({ slug: move.slug, detail }))
          .catch(() => ({ slug: move.slug, failed: true })),
      ),
    ).then((results) => {
      if (ignore) return
      const loaded = results.filter((r) => r.detail)
      const failed = results.filter((r) => r.failed)
      if (loaded.length > 0) {
        setMoveDetails((prev) => {
          const next = { ...prev }
          for (const { slug, detail } of loaded) {
            next[slug] = detail
          }
          return next
        })
      }
      if (failed.length > 0) {
        setFailedMoves((prev) => {
          const next = { ...prev }
          for (const { slug } of failed) {
            next[slug] = true
          }
          return next
        })
      }
    })

    return () => {
      ignore = true
    }
  }, [activeTab, visibleMoves, moveDetails, failedMoves])

  // Fetch the active move if the user stepped to an uncached move via Prev/Next
  useEffect(() => {
    if (
      !selectedMove ||
      moveDetails[selectedMove.slug] ||
      failedMoves[selectedMove.slug]
    ) {
      return
    }

    let ignore = false
    fetchMoveDetail(selectedMove.slug, selectedMove.url)
      .then((detail) => {
        if (ignore) return
        setMoveDetails((prev) => ({ ...prev, [selectedMove.slug]: detail }))
      })
      .catch(() => {
        if (ignore) return
        setFailedMoves((prev) => ({ ...prev, [selectedMove.slug]: true }))
      })

    return () => {
      ignore = true
    }
  }, [selectedMove, moveDetails, failedMoves])

  // Fetch offensive type effectiveness for attacking moves (skip status moves)
  const attackType =
    selectedMoveDetail && selectedMoveDetail.damageClass !== 'status'
      ? selectedMoveDetail.type
      : null

  useEffect(() => {
    if (!attackType || typeMatchups[attackType]) return

    let ignore = false
    fetchTypeEffectiveness(attackType)
      .then((relations) => {
        if (ignore) return
        setTypeMatchups((prev) => ({ ...prev, [attackType]: relations }))
      })
      .catch(() => {})

    return () => {
      ignore = true
    }
  }, [attackType, typeMatchups])

  function handleSelectTab(nextTab) {
    setActiveTab(nextTab)
    setSelectedAbilitySlug(null)
    setSelectedMoveIndex(null)
  }

  function handleTabKeyDown(event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const order = ['overview', 'moves', 'evolutions']
    const refs = {
      overview: tabOverviewRef,
      moves: tabMovesRef,
      evolutions: tabEvolutionsRef,
    }
    const idx = order.indexOf(activeTab)
    const delta = event.key === 'ArrowRight' ? 1 : -1
    const nextTab = order[(idx + delta + order.length) % order.length]
    handleSelectTab(nextTab)
    refs[nextTab].current?.focus()
  }

  function handleFilterChange(nextFilter) {
    setMoveFilter(nextFilter)
    setPage(0)
    setSelectedMoveIndex(null)
  }

  function handleStepMove(delta) {
    if (selectedMoveIndex === null) return
    const nextIndex = selectedMoveIndex + delta
    if (nextIndex < 0 || nextIndex >= filteredMoves.length) return
    setSelectedMoveIndex(nextIndex)
    setPage(Math.floor(nextIndex / movesPerPage))
  }

  function handleTouchStart(event) {
    const touch = event.touches?.[0]
    if (!touch) return
    touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  function handleTouchEnd(event) {
    const start = touchStartRef.current
    touchStartRef.current = null
    const touch = event.changedTouches?.[0]
    if (!start || !touch || totalPages <= 1) return

    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    // Trigger page swipe only on a deliberate horizontal gesture
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.3) return

    if (dx < 0 && safePage < totalPages - 1) {
      setPage(safePage + 1)
    } else if (dx > 0 && safePage > 0) {
      setPage(safePage - 1)
    }
  }

  function handleRetryMove(slug) {
    setFailedMoves((prev) => {
      if (!prev[slug]) return prev
      const next = { ...prev }
      delete next[slug]
      return next
    })
  }

  function formatLearnBadge(move) {
    if (move.levelUpLevel !== null) {
      return move.levelUpLevel === 0
        ? t.evoBadge
        : `${t.levelPrefix}\u00a0${move.levelUpLevel}`
    }
    return t.learnMethods[move.learnMethod] ?? t.learnMethods.other
  }

  const flavorText = pokemon.flavorText[lang]
  const measure = (value, unit) =>
    `${value.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0${unit}`

  const panelKey = selectedAbility
    ? `ability-${selectedAbility.slug}`
    : selectedMove
      ? `move-${selectedMove.slug}`
      : `tab-${activeTab}`

  const activeMatchup = attackType ? (typeMatchups[attackType] ?? null) : null
  const effectivenessRows = activeMatchup
    ? [
        {
          key: 'double',
          label: t.effectiveSuper,
          types: activeMatchup.doubleTo,
        },
        { key: 'half', label: t.effectiveNotVery, types: activeMatchup.halfTo },
        { key: 'none', label: t.effectiveNone, types: activeMatchup.noTo },
      ].filter((row) => row.types.length > 0)
    : []

  return (
    <div className={styles.inspector}>
      {/* Segmented lower-screen tab bar */}
      <div
        role="tablist"
        aria-label={t.lowerTabsLabel}
        className={styles.tabList}
        onKeyDown={handleTabKeyDown}
      >
        <button
          ref={tabOverviewRef}
          id="pokedex-tab-overview"
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          aria-controls="pokedex-lower-panel"
          tabIndex={activeTab === 'overview' ? 0 : -1}
          className={`${styles.tabBtn} ${activeTab === 'overview' ? styles.tabBtnActive : ''}`}
          onClick={() => handleSelectTab('overview')}
        >
          {t.tabOverview}
        </button>
        <button
          ref={tabMovesRef}
          id="pokedex-tab-moves"
          type="button"
          role="tab"
          aria-selected={activeTab === 'moves'}
          aria-controls="pokedex-lower-panel"
          tabIndex={activeTab === 'moves' ? 0 : -1}
          className={`${styles.tabBtn} ${activeTab === 'moves' ? styles.tabBtnActive : ''}`}
          onClick={() => handleSelectTab('moves')}
        >
          {t.tabMoves}
          <span className={styles.tabCount}>{pokemon.moves.length}</span>
        </button>
        <button
          ref={tabEvolutionsRef}
          id="pokedex-tab-evolutions"
          type="button"
          role="tab"
          aria-selected={activeTab === 'evolutions'}
          aria-controls="pokedex-lower-panel"
          tabIndex={activeTab === 'evolutions' ? 0 : -1}
          className={`${styles.tabBtn} ${activeTab === 'evolutions' ? styles.tabBtnActive : ''}`}
          onClick={() => handleSelectTab('evolutions')}
        >
          {t.tabEvolutions}
        </button>
      </div>

      {/* Lower LCD panel: Overview, Ability Detail, Moves list, Move Detail, or Evolutions */}
      <div
        id="pokedex-lower-panel"
        role="tabpanel"
        aria-labelledby={`pokedex-tab-${activeTab}`}
        key={panelKey}
        className={styles.panel}
      >
        {activeTab === 'overview' && !selectedAbility && (
          <div className={styles.overviewStack}>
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

            <section aria-labelledby="pokedex-abilities-heading">
              <h3
                id="pokedex-abilities-heading"
                className={styles.sectionTitle}
              >
                {t.abilitiesHeading}
              </h3>
              <ul className={styles.abilitiesList}>
                {pokemon.abilities.map((ability) => {
                  const abilityName = ability.names?.[lang] || ability.label
                  return (
                    <li key={ability.slug}>
                      <button
                        type="button"
                        className={styles.abilityBtn}
                        aria-label={t.abilityInspectAria.replace(
                          '{name}',
                          abilityName,
                        )}
                        onClick={() => setSelectedAbilitySlug(ability.slug)}
                      >
                        <span>{abilityName}</span>
                        {ability.isHidden && (
                          <span className={styles.hiddenTag}>
                            {t.hiddenAbility}
                          </span>
                        )}
                        <span
                          className={styles.abilityChevron}
                          aria-hidden="true"
                        >
                          ›
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>

            {/* Defensive weaknesses/resistances and STAB advantages of this Pokémon */}
            <PokemonMatchups types={pokemon.types} t={t} idPrefix="pokedex" />
          </div>
        )}

        {activeTab === 'overview' && selectedAbility && (
          <div className={styles.detailView}>
            <div className={styles.detailBar}>
              <button
                type="button"
                className={styles.backBtn}
                aria-label={t.backToOverviewAria}
                onClick={() => setSelectedAbilitySlug(null)}
              >
                <span aria-hidden="true">←</span>
                <span>{t.backLabel}</span>
              </button>
            </div>

            <div className={styles.detailHeader}>
              <h3 className={styles.detailTitle}>
                {selectedAbility.names?.[lang] || selectedAbility.label}
              </h3>
              {selectedAbility.isHidden && (
                <span className={styles.hiddenTag}>{t.hiddenAbility}</span>
              )}
            </div>

            <p className={styles.descriptionBox}>
              {selectedAbility.descriptions?.[lang] || t.noDescription}
            </p>

            {/* Shortcut: open the Pokédex filter showing every Pokémon with this ability */}
            <button
              type="button"
              className={styles.abilityFilterBtn}
              onClick={() => onFilterAbility?.(selectedAbility.slug)}
            >
              {t.abilityShowAll}
            </button>
          </div>
        )}

        {activeTab === 'moves' && !selectedMove && (
          <div
            className={styles.movesStack}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className={styles.movesToolbar}>
              <div
                className={styles.filterGroup}
                role="group"
                aria-label={t.movesFilterLabel}
              >
                <button
                  type="button"
                  disabled={!hasLevelUp}
                  aria-pressed={moveFilter === 'level-up'}
                  className={`${styles.filterBtn} ${moveFilter === 'level-up' ? styles.filterBtnActive : ''}`}
                  onClick={() => handleFilterChange('level-up')}
                >
                  {t.movesLevelUp}
                </button>
                <button
                  type="button"
                  aria-pressed={moveFilter === 'all'}
                  className={`${styles.filterBtn} ${moveFilter === 'all' ? styles.filterBtnActive : ''}`}
                  onClick={() => handleFilterChange('all')}
                >
                  {t.movesAll}
                </button>
              </div>
              <span className={styles.movesCount}>{filteredMoves.length}</span>
            </div>

            {filteredMoves.length === 0 ? (
              <p className={styles.emptyState}>{t.noMoves}</p>
            ) : (
              <>
                <ul className={styles.movesGrid}>
                  {visibleMoves.map((move, i) => {
                    const detail = moveDetails[move.slug]
                    const isFailed = Boolean(failedMoves[move.slug])
                    const palette = detail
                      ? getTypeColor(detail.type)
                      : FALLBACK_TYPE_COLOR
                    const moveName = detail?.names?.[lang] || move.label
                    const listIndex = safePage * movesPerPage + i

                    return (
                      <li key={move.slug} className={styles.moveItem}>
                        <button
                          type="button"
                          className={`${styles.movePill} ${!detail && !isFailed ? styles.movePillLoading : ''}`}
                          style={
                            detail
                              ? {
                                  backgroundColor: palette.tint,
                                  borderColor: palette.border,
                                }
                              : undefined
                          }
                          onClick={() => setSelectedMoveIndex(listIndex)}
                        >
                          <span
                            className={styles.moveIconBadge}
                            style={
                              detail
                                ? {
                                    backgroundColor: palette.bg,
                                    color: palette.text,
                                  }
                                : undefined
                            }
                            aria-hidden="true"
                          >
                            {detail ? (
                              <TypeIcon type={detail.type} />
                            ) : isFailed ? (
                              <TypeIcon type="normal" />
                            ) : (
                              <span className={styles.loadingDot} />
                            )}
                          </span>
                          <span className={styles.moveName}>{moveName}</span>
                          <span className={styles.learnBadge}>
                            {formatLearnBadge(move)}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>

                {totalPages > 1 && (
                  <div className={styles.pager}>
                    <button
                      type="button"
                      className={styles.pagerBtn}
                      disabled={safePage === 0}
                      aria-label={t.prevPageAria}
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                    >
                      ◀
                    </button>
                    <span className={styles.pagerStatus}>
                      {t.pageOf
                        .replace('{page}', safePage + 1)
                        .replace('{total}', totalPages)}
                    </span>
                    <button
                      type="button"
                      className={styles.pagerBtn}
                      disabled={safePage >= totalPages - 1}
                      aria-label={t.nextPageAria}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages - 1, p + 1))
                      }
                    >
                      ▶
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'moves' && selectedMove && (
          <div className={styles.detailView}>
            <div className={styles.detailBar}>
              <button
                type="button"
                className={styles.backBtn}
                aria-label={t.backToMovesAria}
                onClick={() => setSelectedMoveIndex(null)}
              >
                <span aria-hidden="true">←</span>
                <span>{t.backLabel}</span>
              </button>

              <div className={styles.stepControls}>
                <button
                  type="button"
                  className={styles.pagerBtn}
                  disabled={selectedMoveIndex === 0}
                  aria-label={t.prevMoveAria}
                  onClick={() => handleStepMove(-1)}
                >
                  ◀
                </button>
                <span className={styles.stepCounter}>
                  {selectedMoveIndex + 1} / {filteredMoves.length}
                </span>
                <button
                  type="button"
                  className={styles.pagerBtn}
                  disabled={selectedMoveIndex >= filteredMoves.length - 1}
                  aria-label={t.nextMoveAria}
                  onClick={() => handleStepMove(1)}
                >
                  ▶
                </button>
              </div>
            </div>

            <div className={styles.detailHeader}>
              <h3 className={styles.detailTitle}>
                {selectedMoveDetail?.names?.[lang] || selectedMove.label}
              </h3>
              <span className={styles.learnBadgeDetail}>
                {formatLearnBadge(selectedMove)}
              </span>
            </div>

            {selectedMoveDetail ? (
              <>
                <div className={styles.moveMetaRow}>
                  {(() => {
                    const palette = getTypeColor(selectedMoveDetail.type)
                    const typeLabel =
                      t.types[selectedMoveDetail.type] ??
                      formatSlug(selectedMoveDetail.type)
                    return (
                      <span
                        className={styles.typeChip}
                        style={{
                          backgroundColor: palette.bg,
                          color: palette.text,
                        }}
                      >
                        <TypeIcon type={selectedMoveDetail.type} />
                        <span>{typeLabel}</span>
                      </span>
                    )
                  })()}

                  <span
                    className={`${styles.classBadge} ${styles[`class_${selectedMoveDetail.damageClass}`] ?? ''}`}
                  >
                    {t.damageClasses[selectedMoveDetail.damageClass] ??
                      formatSlug(selectedMoveDetail.damageClass)}
                  </span>
                </div>

                <dl className={styles.moveStats}>
                  <div className={styles.moveStatCell}>
                    <dt>{t.movePower}</dt>
                    <dd>{selectedMoveDetail.power ?? '—'}</dd>
                  </div>
                  <div className={styles.moveStatCell}>
                    <dt>{t.moveAccuracy}</dt>
                    <dd>
                      {selectedMoveDetail.accuracy != null
                        ? `${selectedMoveDetail.accuracy}%`
                        : '—'}
                    </dd>
                  </div>
                  <div className={styles.moveStatCell}>
                    <dt>{t.movePp}</dt>
                    <dd>{selectedMoveDetail.pp ?? '—'}</dd>
                  </div>
                </dl>

                <p className={styles.descriptionBox}>
                  {selectedMoveDetail.descriptions?.[lang] || t.noDescription}
                </p>

                {selectedMoveDetail.damageClass !== 'status' &&
                  activeMatchup && (
                    <section
                      aria-labelledby="pokedex-effectiveness-heading"
                      className={styles.effectiveness}
                    >
                      <h4
                        id="pokedex-effectiveness-heading"
                        className={styles.sectionTitle}
                      >
                        {t.effectivenessHeading}
                      </h4>
                      {effectivenessRows.length === 0 ? (
                        <p className={styles.emptyState}>
                          {t.effectiveNeutralOnly}
                        </p>
                      ) : (
                        <div className={styles.effectivenessRows}>
                          {effectivenessRows.map((row) => (
                            <div
                              key={row.key}
                              className={styles.effectivenessRow}
                            >
                              <span
                                className={`${styles.multiplier} ${styles[`mult_${row.key}`]}`}
                              >
                                {row.label}
                              </span>
                              <div className={styles.typeChipGroup}>
                                {row.types.map((targetType) => {
                                  const palette = getTypeColor(targetType)
                                  const label =
                                    t.types[targetType] ??
                                    formatSlug(targetType)
                                  return (
                                    <span
                                      key={targetType}
                                      className={styles.targetChip}
                                      style={{
                                        backgroundColor: palette.bg,
                                        color: palette.text,
                                      }}
                                    >
                                      <TypeIcon
                                        type={targetType}
                                        className={styles.smallIcon}
                                      />
                                      <span>{label}</span>
                                    </span>
                                  )
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  )}
              </>
            ) : failedMoves[selectedMove.slug] ? (
              <div className={styles.errorBox} role="status">
                <p className={styles.emptyState}>{t.moveLoadError}</p>
                <button
                  type="button"
                  className={styles.backBtn}
                  onClick={() => handleRetryMove(selectedMove.slug)}
                >
                  {t.retryLabel}
                </button>
              </div>
            ) : (
              <p className={styles.emptyState}>{t.loadingMove}</p>
            )}
          </div>
        )}
        {activeTab === 'evolutions' && (
          <EvolutionChain
            evolutionChainUrl={pokemon.evolutionChainUrl}
            currentSpeciesId={pokemon.id}
            onSelectPokemon={onSelectPokemon}
            onSelectItem={onSelectItem}
            lang={lang}
            t={t}
          />
        )}
      </div>
    </div>
  )
}
