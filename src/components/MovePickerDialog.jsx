import { useEffect, useMemo, useRef, useState } from 'react'
import { useMoveDetails } from '../hooks/useTeamPokemonData'
import {
  getMoveDisplayName,
  getMoveNames,
  moveMatchesQuery,
} from '../services/nameSearch'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import { TypeIcon } from './TypeIcon'
import styles from './TeamLab.module.css'

const MAX_VISIBLE_MOVES = 30

/**
 * Searchable learnset picker for a single move slot.
 * Caps visible results to 30 and lazily fetches localized details only for those rows.
 * Search matches the static EN / DE / JA move names, so e.g. "Spukball" finds Shadow Ball.
 */
export function MovePickerDialog({
  pokemonName,
  learnset,
  equippedMoves,
  currentMove,
  lang,
  t,
  onSelect,
  onClose,
}) {
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (!el.open) el.showModal()
    requestAnimationFrame(() => inputRef.current?.focus())
    return () => {
      if (el.open) el.close()
    }
  }, [])

  const normalizedQuery = query.trim().toLowerCase()
  const filtered = useMemo(() => {
    if (!normalizedQuery) return learnset
    return learnset.filter((m) => moveMatchesQuery(m, normalizedQuery))
  }, [learnset, normalizedQuery])

  const visibleMoves = useMemo(
    () => filtered.slice(0, MAX_VISIBLE_MOVES),
    [filtered],
  )
  const details = useMoveDetails(visibleMoves)

  const usedOther = useMemo(
    () => new Set(equippedMoves.filter((m) => m && m !== currentMove)),
    [equippedMoves, currentMove],
  )

  function handleBackdropClick(e) {
    if (e.target === dialogRef.current) onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label={`${t.lab.chooseMove}: ${pokemonName}`}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={handleBackdropClick}
    >
      <div className={styles.dialogInner}>
        <div className={styles.dialogHeader}>
          <h2 className={styles.dialogTitle}>
            {t.lab.chooseMove} · {pokemonName}
          </h2>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            aria-label={t.lab.close}
          >
            ×
          </button>
        </div>

        <input
          ref={inputRef}
          type="search"
          className={styles.dialogSearch}
          value={query}
          placeholder={t.lab.searchMoves}
          aria-label={t.lab.searchMoves}
          onChange={(e) => setQuery(e.target.value)}
        />

        {filtered.length > MAX_VISIBLE_MOVES ? (
          <p className={styles.dialogNote}>
            {t.lab.showingMoves
              .replace('{shown}', String(MAX_VISIBLE_MOVES))
              .replace('{total}', String(filtered.length))}
          </p>
        ) : null}

        {visibleMoves.length === 0 ? (
          <p className={styles.dialogEmpty}>{t.lab.noMatches}</p>
        ) : (
          <ul className={styles.moveList}>
            {visibleMoves.map((move) => {
              const detail = details[move.slug]
              // Static names show the localized name before the detail request returns
              const moveName =
                detail?.names?.[lang] ||
                getMoveNames(move.slug)?.[lang] ||
                getMoveDisplayName(move.slug, lang, move.label)
              const isUsed = usedOther.has(move.slug)
              const isCurrent = move.slug === currentMove
              const typeSlug = detail?.type
              const palette = typeSlug
                ? (TYPE_COLORS[typeSlug] ?? FALLBACK_TYPE_COLOR)
                : null

              return (
                <li key={move.slug}>
                  <button
                    type="button"
                    className={
                      isCurrent
                        ? `${styles.moveOption} ${styles.pickerOptionActive}`
                        : styles.moveOption
                    }
                    disabled={isUsed}
                    onClick={() => onSelect(move.slug)}
                  >
                    <span className={styles.moveOptionMain}>
                      <span className={styles.moveOptionName}>{moveName}</span>
                      {isUsed ? (
                        <span className={styles.moveUsedTag}>
                          {t.lab.alreadySelected}
                        </span>
                      ) : null}
                    </span>
                    <span className={styles.moveOptionMeta}>
                      {palette ? (
                        <span
                          className={styles.miniTypeBadge}
                          style={{
                            backgroundColor: palette.bg,
                            color: palette.text,
                          }}
                        >
                          <TypeIcon type={typeSlug} />
                          {t.types[typeSlug] ?? typeSlug}
                        </span>
                      ) : null}
                      {detail ? (
                        <span className={styles.moveStat}>
                          {detail.power ?? '—'}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </dialog>
  )
}
