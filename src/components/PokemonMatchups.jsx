import { useMemo } from 'react'
import { getPokemonMatchups } from '../utils/typeChart'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import { TypeIcon } from './TypeIcon'
import styles from './PokemonMatchups.module.css'

// One labelled row of type chips with a multiplier tag (e.g. "4×")
export function MatchupRow({ label, mult, types, t, tone }) {
  if (!types.length) return null
  return (
    <div className={styles.row}>
      <span className={styles.rowLabel + ' ' + styles[tone]}>
        {mult ? <b>{mult}</b> : null} {label}
      </span>
      <span className={styles.chips}>
        {types.map((type) => {
          const palette = TYPE_COLORS[type] ?? FALLBACK_TYPE_COLOR
          return (
            <span
              key={type}
              className={styles.chip}
              style={{ backgroundColor: palette.bg, color: palette.text }}
            >
              <TypeIcon type={type} className={styles.chipIcon} />
              {t.types[type] ?? type}
            </span>
          )
        })}
      </span>
    </div>
  )
}

// Defensive and offensive rows for one type combo, shared by cards and the type modal
export function MatchupRows({ matchups, t, showStab = true }) {
  const m = t.matchups
  const empty =
    !matchups.weak4.length &&
    !matchups.weak2.length &&
    !matchups.resistHalf.length &&
    !matchups.resistQuarter.length &&
    !matchups.immune.length
  return (
    <>
      <MatchupRow
        label={m.weak}
        mult="4×"
        types={matchups.weak4}
        t={t}
        tone="weak"
      />
      <MatchupRow
        label={m.weak}
        mult="2×"
        types={matchups.weak2}
        t={t}
        tone="weak"
      />
      <MatchupRow
        label={m.resist}
        mult="½×"
        types={matchups.resistHalf}
        t={t}
        tone="resist"
      />
      <MatchupRow
        label={m.resist}
        mult="¼×"
        types={matchups.resistQuarter}
        t={t}
        tone="resist"
      />
      <MatchupRow
        label={m.immune}
        mult="0×"
        types={matchups.immune}
        t={t}
        tone="immune"
      />
      {empty && <p className={styles.none}>{m.neutralDefense}</p>}
      {showStab && (
        <MatchupRow
          label={m.stab}
          mult="2×"
          types={matchups.stab}
          t={t}
          tone="stab"
        />
      )}
    </>
  )
}

/**
 * Compact weaknesses, resistances/immunities and STAB advantages
 * for one Pokémon, shown in the Pokédex overview and each Team Lab slot.
 */
export function PokemonMatchups({
  types,
  abilitySlug = null,
  t,
  idPrefix,
  hideHeading = false,
}) {
  const matchups = useMemo(
    () => getPokemonMatchups(types, abilitySlug),
    [types, abilitySlug],
  )
  if (!types?.length) return null
  return (
    <section
      className={styles.matchups}
      aria-labelledby={hideHeading ? undefined : idPrefix + '-matchups'}
      aria-label={hideHeading ? t.matchups.heading : undefined}
    >
      {!hideHeading && (
        <h3 id={idPrefix + '-matchups'} className={styles.title}>
          {t.matchups.heading}
        </h3>
      )}
      <MatchupRows matchups={matchups} t={t} />
    </section>
  )
}
