import { useEffect, useMemo, useRef, useState } from 'react'
import {
  getHeldItemDesc,
  getHeldItemName,
  heldItemMatchesQuery,
} from '../services/nameSearch'
import styles from './TeamLab.module.css'

/**
 * Searchable held-item picker for one Team Lab slot.
 * Lists the Pokémon's suggested items with localized names and short effect
 * descriptions; search matches EN, DE and JA names. Replaces the old datalist,
 * which was unreliable on touch screens and could not show descriptions.
 */
export function ItemPickerDialog({
  pokemonName,
  items,
  currentItem,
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

  const filtered = useMemo(
    () => items.filter((name) => heldItemMatchesQuery(name, query)),
    [items, query],
  )

  function handleBackdropClick(e) {
    if (e.target === dialogRef.current) onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label={`${t.lab.chooseItem}: ${pokemonName}`}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={handleBackdropClick}
    >
      <div className={styles.dialogInner}>
        <div className={styles.dialogHeader}>
          <h2 className={styles.dialogTitle}>
            {t.lab.chooseItem} · {pokemonName}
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
          placeholder={t.lab.searchItems}
          aria-label={t.lab.searchItems}
          onChange={(e) => setQuery(e.target.value)}
        />

        <ul className={styles.moveList}>
          {/* Clearing is always offered at the top while no search is active */}
          {!query.trim() ? (
            <li>
              <button
                type="button"
                className={
                  currentItem
                    ? styles.itemOption
                    : `${styles.itemOption} ${styles.pickerOptionActive}`
                }
                onClick={() => onSelect('')}
              >
                <span className={styles.itemOptionName}>
                  {t.lab.noItemOption}
                </span>
              </button>
            </li>
          ) : null}
          {filtered.map((name) => {
            const isCurrent =
              Boolean(currentItem) &&
              getHeldItemName(currentItem, 'en') === name
            const desc = getHeldItemDesc(name, lang)
            return (
              <li key={name}>
                <button
                  type="button"
                  className={
                    isCurrent
                      ? `${styles.itemOption} ${styles.pickerOptionActive}`
                      : styles.itemOption
                  }
                  aria-pressed={isCurrent}
                  onClick={() => onSelect(name)}
                >
                  <span className={styles.itemOptionName}>
                    {getHeldItemName(name, lang)}
                  </span>
                  {desc ? (
                    <span className={styles.itemOptionDesc}>{desc}</span>
                  ) : null}
                </button>
              </li>
            )
          })}
        </ul>

        {filtered.length === 0 ? (
          <p className={styles.dialogEmpty}>{t.lab.noMatches}</p>
        ) : null}
      </div>
    </dialog>
  )
}
