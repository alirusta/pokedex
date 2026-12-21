import { useMemo, useState } from 'react'
import { analyzeTeamTypes } from '../utils/typeChart'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import { TypeIcon } from './TypeIcon'
import styles from './TeamLab.module.css'

/**
 * Live 18-type defensive weakness/resistance and offensive super-effective
 * coverage matrix for the active Team Lab roster.
 */
export function TeamTypeMatrix({ members, bySlug, moveDetails, edition, t }) {
  const [view, setView] = useState('defense')

  const analysis = useMemo(
    () => analyzeTeamTypes(members, bySlug, moveDetails),
    [members, bySlug, moveDetails],
  )

  if (!members.length) {
    return (
      <section className={styles.matrixSection} aria-label={t.lab.typeMatrix}>
        <div className={styles.matrixHeader}>
          <h2 className={styles.matrixTitle}>{t.lab.typeMatrix}</h2>
        </div>
        <p className={styles.matrixEmpty}>{t.lab.matrixEmpty}</p>
      </section>
    )
  }

  const weakNames = analysis.sharedWeaknesses
    .map((w) => t.types[w.type] || w.type)
    .join(', ')

  return (
    <section className={styles.matrixSection} aria-label={t.lab.typeMatrix}>
      <div className={styles.matrixHeader}>
        <div>
          <h2 className={styles.matrixTitle}>{t.lab.typeMatrix}</h2>
          {edition && edition.gen < 6 ? (
            <p className={styles.matrixSubnote}>{t.lab.gen6MatrixNote}</p>
          ) : null}
        </div>
        <div
          className={styles.matrixToggle}
          role="tablist"
          aria-label={t.lab.matrixViewLabel}
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'defense'}
            className={
              view === 'defense'
                ? styles.matrixTab + ' ' + styles.matrixTabActive
                : styles.matrixTab
            }
            onClick={() => setView('defense')}
          >
            {t.lab.defenseTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'offense'}
            className={
              view === 'offense'
                ? styles.matrixTab + ' ' + styles.matrixTabActive
                : styles.matrixTab
            }
            onClick={() => setView('offense')}
          >
            {t.lab.offenseTab}
          </button>
        </div>
      </div>

      <div className={styles.callouts}>
        {analysis.loadedCount > 0 ? (
          analysis.sharedWeaknesses.length > 0 ? (
            <p className={styles.calloutWarn} role="status">
              <strong>{t.lab.sharedWeaknessLabel}:</strong> {weakNames}
            </p>
          ) : (
            <p className={styles.calloutOk}>{t.lab.noSharedWeakness}</p>
          )
        ) : (
          <p className={styles.calloutMuted}>{t.lab.loading}</p>
        )}

        <p
          className={
            analysis.hasDamagingMoves ? styles.calloutInfo : styles.calloutMuted
          }
        >
          {analysis.hasDamagingMoves
            ? t.lab.offensiveCoverageCount.replace(
                '{count}',
                String(analysis.offensiveCoveredCount),
              )
            : t.lab.noDamagingMovesHint}
        </p>
      </div>

      <ul className={styles.matrixGrid}>
        {analysis.rows.map((row) => {
          const palette = TYPE_COLORS[row.type] ?? FALLBACK_TYPE_COLOR
          const typeLabel = t.types[row.type] || row.type
          const tileClass =
            view === 'defense' && row.isGap
              ? styles.matrixTile + ' ' + styles.matrixTileGap
              : styles.matrixTile

          return (
            <li key={row.type} className={tileClass}>
              <span
                className={styles.matrixTypeBadge}
                style={{ background: palette.bg, color: palette.text }}
              >
                <TypeIcon type={row.type} className={styles.matrixTypeIcon} />
                <span className={styles.matrixTypeName}>{typeLabel}</span>
              </span>

              {view === 'defense' ? (
                <div className={styles.matrixCounts}>
                  <span
                    className={
                      row.weak >= 2
                        ? styles.countPill + ' ' + styles.countWeakHigh
                        : row.weak > 0
                          ? styles.countPill + ' ' + styles.countWeak
                          : styles.countPill
                    }
                    title={t.lab.weakTooltip}
                  >
                    {t.lab.weakShort} {row.weak}
                  </span>
                  <span
                    className={
                      row.resistTotal > 0
                        ? styles.countPill + ' ' + styles.countResist
                        : styles.countPill
                    }
                    title={t.lab.resistTooltip}
                  >
                    {t.lab.resistShort} {row.resistTotal}
                  </span>
                </div>
              ) : (
                <div className={styles.matrixCounts}>
                  <span
                    className={
                      row.superEffective > 0
                        ? styles.countPill + ' ' + styles.countSuper
                        : styles.countPill
                    }
                    title={t.lab.superEffectiveTooltip}
                  >
                    2× {row.superEffective}
                  </span>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
