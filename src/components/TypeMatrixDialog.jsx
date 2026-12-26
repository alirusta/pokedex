import { useEffect, useMemo, useRef, useState } from 'react'
import { useTeamPokemonData } from '../hooks/useTeamPokemonData'
import { getEntryBySlug } from '../services/pokemonSearch'
import {
  ALL_TYPES,
  analyzeTeamTypes,
  getPokemonMatchups,
  getTeamStabCoverage,
  getTypeEffectiveness,
} from '../utils/typeChart'
import { MatchupRow, MatchupRows } from './PokemonMatchups'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import { TypeIcon } from './TypeIcon'
import styles from './TypeMatrixDialog.module.css'

const TABS = ['defense', 'offense']

// Small colored type pill used as a selector button
function TypePill({ type, t, selected, onClick }) {
  const palette = TYPE_COLORS[type] ?? FALLBACK_TYPE_COLOR
  return (
    <button
      type="button"
      className={styles.typePill}
      aria-pressed={selected}
      style={
        selected
          ? { backgroundColor: palette.bg, color: palette.text }
          : undefined
      }
      onClick={onClick}
    >
      <TypeIcon type={type} className={styles.pillIcon} />
      {t.types[type] ?? type}
    </button>
  )
}

// Grid of all 18 types; clicking the selected type again clears it when optional
function TypeChooser({ label, value, optional, t, onChange }) {
  return (
    <fieldset className={styles.chooser}>
      <legend className={styles.legend}>{label}</legend>
      <div className={styles.pillGrid}>
        {optional && (
          <button
            type="button"
            className={styles.typePill}
            aria-pressed={!value}
            onClick={() => onChange(null)}
          >
            {t.typeMatrix.none}
          </button>
        )}
        {ALL_TYPES.map((type) => (
          <TypePill
            key={type}
            type={type}
            t={t}
            selected={value === type}
            onClick={() => onChange(optional && value === type ? null : type)}
          />
        ))}
      </div>
    </fieldset>
  )
}

function multLabel(mult) {
  if (mult === 0.5) return '½'
  if (mult === 0.25) return '¼'
  return String(mult)
}

function cellClass(mult) {
  if (mult === 0) return styles.cellZero
  if (mult >= 2) return styles.cellSuper
  if (mult < 1) return styles.cellResist
  return styles.cellNeutral
}

/**
 * Global "Type Chart & Coverage" dialog: defense tab inspects any single or
 * dual type (plus the current Pokédex Pokémon and active team), offense tab
 * shows one attacking type, the full 18×18 chart and team STAB coverage.
 */
export function TypeMatrixDialog({ pokemon, lang, teamMembers, t, onClose }) {
  const dialogRef = useRef(null)
  const [tab, setTab] = useState('defense')
  const [type1, setType1] = useState(pokemon?.types?.[0] ?? 'normal')
  const [type2, setType2] = useState(pokemon?.types?.[1] ?? null)
  const [attackType, setAttackType] = useState(pokemon?.types?.[0] ?? 'normal')
  const { bySlug } = useTeamPokemonData(teamMembers)

  useEffect(() => {
    const el = dialogRef.current
    if (el && !el.open) el.showModal()
  }, [])

  const comboMatchups = useMemo(
    () =>
      getPokemonMatchups(type2 && type2 !== type1 ? [type1, type2] : [type1]),
    [type1, type2],
  )

  // Loaded team members with their types, for the team summaries
  const team = useMemo(
    () =>
      teamMembers
        .map((m) => {
          const slug = m.formSlug || m.slug
          const info = bySlug[slug]
          const entry = getEntryBySlug(slug)
          return {
            uid: m.uid,
            name: entry?.names[lang] || entry?.names.en || slug,
            types: info?.status === 'ok' ? info.types : null,
            abilitySlug: m.abilitySlug || null,
          }
        })
        .filter((m) => m.types),
    [teamMembers, bySlug, lang],
  )

  const teamDefense = useMemo(
    () => analyzeTeamTypes(teamMembers, bySlug, {}),
    [teamMembers, bySlug],
  )
  const teamOffense = useMemo(
    () => getTeamStabCoverage(team.map((m) => m.types)),
    [team],
  )

  const close = () => dialogRef.current?.close()

  function handleTabKey(e) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]
    setTab(next)
    document.getElementById('type-matrix-tab-' + next)?.focus()
  }

  const M = t.typeMatrix
  const pokemonName = pokemon
    ? pokemon.names?.[lang] || pokemon.names?.en || pokemon.slug
    : ''

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="type-matrix-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className={styles.inner}>
        <div className={styles.header}>
          <h2 id="type-matrix-title" className={styles.title}>
            {M.title}
          </h2>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={close}
            aria-label={t.lab.close}
          >
            ×
          </button>
        </div>

        <div
          className={styles.tabs}
          role="tablist"
          aria-label={M.title}
          onKeyDown={handleTabKey}
        >
          {TABS.map((key) => (
            <button
              key={key}
              id={'type-matrix-tab-' + key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              aria-controls="type-matrix-panel"
              tabIndex={tab === key ? 0 : -1}
              className={styles.tab}
              onClick={() => setTab(key)}
            >
              {key === 'defense' ? t.lab.defenseTab : t.lab.offenseTab}
            </button>
          ))}
        </div>

        <div
          id="type-matrix-panel"
          className={styles.panel}
          role="tabpanel"
          aria-labelledby={'type-matrix-tab-' + tab}
          tabIndex={0}
        >
          {tab === 'defense' ? (
            <>
              <TypeChooser
                label={M.firstType}
                value={type1}
                t={t}
                onChange={(next) => {
                  setType1(next)
                  if (next === type2) setType2(null)
                }}
              />
              <TypeChooser
                label={M.secondType}
                value={type2}
                optional
                t={t}
                onChange={(next) => setType2(next === type1 ? null : next)}
              />
              <section className={styles.block} aria-label={M.selectedCombo}>
                <h3 className={styles.blockTitle}>
                  {M.selectedCombo}:{' '}
                  {(type2 && type2 !== type1 ? [type1, type2] : [type1])
                    .map((x) => t.types[x] ?? x)
                    .join(' / ')}
                </h3>
                <MatchupRows matchups={comboMatchups} t={t} />
              </section>

              {pokemon?.types?.length ? (
                <section className={styles.block}>
                  <h3 className={styles.blockTitle}>
                    {M.currentPokemon}: {pokemonName}
                  </h3>
                  <MatchupRows
                    matchups={getPokemonMatchups(pokemon.types)}
                    t={t}
                  />
                </section>
              ) : null}

              {teamMembers.length > 0 && (
                <section className={styles.block}>
                  <h3 className={styles.blockTitle}>{M.teamDefense}</h3>
                  {team.length === 0 ? (
                    <p className={styles.note}>{t.lab.loading}</p>
                  ) : (
                    <>
                      {teamDefense.sharedWeaknesses.length > 0 && (
                        <p className={styles.warn}>
                          <strong>{t.lab.sharedWeaknessLabel}:</strong>{' '}
                          {teamDefense.sharedWeaknesses
                            .map((w) => t.types[w.type] || w.type)
                            .join(', ')}
                        </p>
                      )}
                      <ul className={styles.memberList}>
                        {team.map((m) => (
                          <li key={m.uid} className={styles.member}>
                            <span className={styles.memberName}>
                              {m.name}{' '}
                              <small>
                                {m.types
                                  .map((x) => t.types[x] ?? x)
                                  .join(' / ')}
                              </small>
                            </span>
                            <MatchupRows
                              matchups={getPokemonMatchups(
                                m.types,
                                m.abilitySlug,
                              )}
                              t={t}
                              showStab={false}
                            />
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </section>
              )}
            </>
          ) : (
            <>
              <TypeChooser
                label={M.attackingType}
                value={attackType}
                t={t}
                onChange={setAttackType}
              />
              <section className={styles.block}>
                <h3 className={styles.blockTitle}>
                  {M.attackingAs}: {t.types[attackType] ?? attackType}
                </h3>
                <MatchupRow
                  label={t.matchups.superEffective}
                  mult="2×"
                  types={ALL_TYPES.filter(
                    (d) => getTypeEffectiveness(attackType, d) === 2,
                  )}
                  t={t}
                  tone="stab"
                />
                <MatchupRow
                  label={t.matchups.notVery}
                  mult="½×"
                  types={ALL_TYPES.filter(
                    (d) => getTypeEffectiveness(attackType, d) === 0.5,
                  )}
                  t={t}
                  tone="resist"
                />
                <MatchupRow
                  label={t.matchups.noEffect}
                  mult="0×"
                  types={ALL_TYPES.filter(
                    (d) => getTypeEffectiveness(attackType, d) === 0,
                  )}
                  t={t}
                  tone="immune"
                />
              </section>

              <section className={styles.block}>
                <h3 className={styles.blockTitle}>{M.fullChart}</h3>
                <p className={styles.note}>{M.chartHint}</p>
                <div className={styles.chartScroll}>
                  <table className={styles.chart}>
                    <thead>
                      <tr>
                        <th scope="col" className={styles.corner}>
                          {M.attackShort} ↓ / {M.defendShort} →
                        </th>
                        {ALL_TYPES.map((d) => (
                          <th key={d} scope="col" title={t.types[d] ?? d}>
                            <TypeIcon type={d} className={styles.chartIcon} />
                            <span className={styles.srOnly}>
                              {t.types[d] ?? d}
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {ALL_TYPES.map((a) => (
                        <tr key={a}>
                          <th scope="row" title={t.types[a] ?? a}>
                            <TypeIcon type={a} className={styles.chartIcon} />
                            <span className={styles.rowName}>
                              {t.types[a] ?? a}
                            </span>
                          </th>
                          {ALL_TYPES.map((d) => {
                            const mult = getTypeEffectiveness(a, d)
                            return (
                              <td key={d} className={cellClass(mult)}>
                                {mult === 1 ? '' : multLabel(mult)}
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {teamMembers.length > 0 && (
                <section className={styles.block}>
                  <h3 className={styles.blockTitle}>{M.teamOffense}</h3>
                  {team.length === 0 ? (
                    <p className={styles.note}>{t.lab.loading}</p>
                  ) : (
                    <>
                      {/* Split coverage into types the team hits 2× and types it misses */}
                      {[
                        {
                          rows: teamOffense.filter((row) => row.count),
                          label: M.coverageCovered,
                          labelClass: styles.coverageLabelHit,
                        },
                        {
                          rows: teamOffense.filter((row) => !row.count),
                          label: M.coverageGaps,
                          labelClass: styles.coverageLabelGap,
                        },
                      ].map(
                        (group) =>
                          group.rows.length > 0 && (
                            <div
                              key={group.label}
                              className={styles.coverageGroup}
                            >
                              <p
                                className={`${styles.coverageLabel} ${group.labelClass}`}
                              >
                                {group.label} ({group.rows.length})
                              </p>
                              <ul className={styles.coverageGrid}>
                                {group.rows.map((row) => {
                                  const palette =
                                    TYPE_COLORS[row.type] ?? FALLBACK_TYPE_COLOR
                                  return (
                                    <li
                                      key={row.type}
                                      className={`${styles.coverageItem} ${row.count ? '' : styles.coverageGap}`}
                                    >
                                      <span
                                        className={styles.coverageType}
                                        style={{
                                          background: palette.bg,
                                          color: palette.text,
                                        }}
                                      >
                                        <TypeIcon
                                          type={row.type}
                                          className={styles.pillIcon}
                                        />
                                        {t.types[row.type] ?? row.type}
                                      </span>
                                      {row.count > 0 && (
                                        <span
                                          className={styles.coverageCount}
                                          title={M.coverageMembers.replace(
                                            '{count}',
                                            row.count,
                                          )}
                                        >
                                          <span aria-hidden="true">
                                            ×{row.count}
                                          </span>
                                          <span className={styles.srOnly}>
                                            {M.coverageMembers.replace(
                                              '{count}',
                                              row.count,
                                            )}
                                          </span>
                                        </span>
                                      )}
                                    </li>
                                  )
                                })}
                              </ul>
                            </div>
                          ),
                      )}
                      <p className={styles.note}>{M.coverageHint}</p>
                    </>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}
