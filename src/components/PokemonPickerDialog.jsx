import { useEffect, useMemo, useRef, useState } from 'react'
import {
  DEFAULT_EDITION,
  getEditionName,
  isEntryAvailableInEdition,
} from '../services/editions'
import {
  getPopularPokemon,
  searchPokemonIndex,
} from '../services/pokemonSearch'
import { spriteUrl } from '../services/teams'
import styles from './TeamLab.module.css'

/**
 * Accessible native <dialog> for picking or swapping a Pokémon in Team Lab.
 * Reuses the static EN/DE/JA search index and supports keyboard navigation.
 */
export function PokemonPickerDialog({
  title,
  edition,
  lang,
  t,
  onSelect,
  onClose,
}) {
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const results = useMemo(() => {
    const filter =
      edition && edition.id !== DEFAULT_EDITION
        ? (entry) => isEntryAvailableInEdition(entry, edition)
        : null
    const trimmed = query.trim()
    return trimmed
      ? searchPokemonIndex(trimmed, lang, { limit: 24, filter })
      : getPopularPokemon(18, filter)
  }, [query, lang, edition])

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (!el.open) el.showModal()
    requestAnimationFrame(() => inputRef.current?.focus())
    return () => {
      if (el.open) el.close()
    }
  }, [])

  function handleKeyDown(e) {
    if (!results.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => (i + 1) % results.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => (i - 1 + results.length) % results.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const picked = results[activeIndex] ?? results[0]
      if (picked) onSelect(picked.slug)
    }
  }

  function handleBackdropClick(e) {
    if (e.target === dialogRef.current) onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={handleBackdropClick}
    >
      <div className={styles.dialogInner}>
        <div className={styles.dialogHeader}>
          <div className={styles.dialogTitleGroup}>
            <h2 className={styles.dialogTitle}>{title}</h2>
            {edition && edition.id !== DEFAULT_EDITION ? (
              <span className={styles.editionBadge}>
                {getEditionName(edition, lang)}
              </span>
            ) : null}
          </div>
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
          placeholder={t.lab.searchPokemon}
          aria-label={t.lab.searchPokemon}
          onChange={(e) => {
            setQuery(e.target.value)
            setActiveIndex(0)
          }}
          onKeyDown={handleKeyDown}
        />

        {results.length === 0 ? (
          <p className={styles.dialogEmpty}>{t.lab.noMatches}</p>
        ) : (
          <ul className={styles.pickerList} role="listbox" aria-label={title}>
            {results.map((entry, idx) => {
              const name = entry.names[lang] || entry.names.en
              const isSelected = idx === activeIndex
              return (
                <li key={entry.slug}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={
                      isSelected
                        ? `${styles.pickerOption} ${styles.pickerOptionActive}`
                        : styles.pickerOption
                    }
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => onSelect(entry.slug)}
                  >
                    <img
                      className={styles.pickerSprite}
                      src={spriteUrl(entry.id)}
                      alt=""
                      width="40"
                      height="40"
                      loading="lazy"
                    />
                    <span className={styles.pickerName}>{name}</span>
                    <span className={styles.pickerId}>
                      #{String(entry.id).padStart(3, '0')}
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
