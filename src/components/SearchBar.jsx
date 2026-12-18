import { useEffect, useMemo, useRef, useState } from 'react'
import { searchPokemonIndex } from '../services/pokemonSearch'
import styles from './SearchBar.module.css'

const LISTBOX_ID = 'pokedex-suggestions'

/**
 * Search form with instant EN / DE / JA autocomplete dropdown.
 * Supports keyboard navigation (ArrowUp, ArrowDown, Enter, Escape) and click-outside.
 */
export function SearchBar({ lang, t, isLoading, errorCode, onSearch }) {
  const [query, setQuery] = useState('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const wrapRef = useRef(null)

  const suggestions = useMemo(() => {
    if (!query.trim()) return []
    return searchPokemonIndex(query, lang, { limit: 10 })
  }, [query, lang])

  const showDropdown = isDropdownOpen && suggestions.length > 0

  // Close the dropdown when clicking outside the search area
  useEffect(() => {
    function handlePointerDown(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setIsDropdownOpen(false)
        setActiveIndex(-1)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [])

  function selectSuggestion(item) {
    const label = item.names[lang] || item.names.en
    setQuery(label)
    setIsDropdownOpen(false)
    setActiveIndex(-1)
    onSearch(item.slug)
  }

  function handleInputChange(event) {
    setQuery(event.target.value)
    setIsDropdownOpen(true)
    setActiveIndex(-1)
  }

  function handleKeyDown(event) {
    if (!showDropdown) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((prev) => (prev + 1) % suggestions.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1))
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setIsDropdownOpen(false)
      setActiveIndex(-1)
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault()
      selectSuggestion(suggestions[activeIndex])
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    setIsDropdownOpen(false)
    setActiveIndex(-1)
    onSearch(query)
  }

  // Error codes from the API layer map to the message in the current language
  const errorMessage = errorCode
    ? (t.errors[errorCode] ?? t.errors.NETWORK_ERROR)
    : null

  const activeOptionId =
    showDropdown && activeIndex >= 0
      ? `${LISTBOX_ID}-option-${activeIndex}`
      : undefined

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.inputWrap}>
          <label htmlFor="pokedex-search" className="sr-only">
            {t.searchLabel}
          </label>
          <input
            id="pokedex-search"
            type="search"
            role="combobox"
            enterKeyHint="search"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-expanded={showDropdown}
            aria-controls={LISTBOX_ID}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            className={styles.input}
            value={query}
            onChange={handleInputChange}
            onFocus={() => {
              if (query.trim()) setIsDropdownOpen(true)
            }}
            onKeyDown={handleKeyDown}
            placeholder={t.searchPlaceholder}
            autoComplete="off"
            spellCheck="false"
          />

          {showDropdown && (
            <ul
              id={LISTBOX_ID}
              role="listbox"
              aria-label={t.suggestionsLabel}
              className={styles.dropdown}
            >
              {suggestions.map((item, idx) => {
                const isActive = idx === activeIndex
                const primaryName = item.names[lang] || item.names.en
                // Show English name alongside when searching in DE/JA and the names differ
                const secondaryName =
                  lang !== 'en' && item.names.en !== primaryName
                    ? item.names.en
                    : null

                return (
                  <li
                    key={item.slug}
                    id={`${LISTBOX_ID}-option-${idx}`}
                    role="option"
                    aria-selected={isActive}
                    className={`${styles.option} ${isActive ? styles.optionActive : ''}`}
                    // mousemove, not mouseenter: an option appearing under a resting
                    // cursor must not become the Enter target for the typed text
                    onMouseMove={() => {
                      if (activeIndex !== idx) setActiveIndex(idx)
                    }}
                    onMouseDown={(event) => {
                      // Prevent input blur before selection runs
                      event.preventDefault()
                      selectSuggestion(item)
                    }}
                  >
                    <span className={styles.optionId}>
                      #{String(item.id).padStart(3, '0')}
                    </span>
                    <span className={styles.optionName}>{primaryName}</span>
                    {secondaryName && (
                      <span className={styles.optionSecondary}>
                        {secondaryName}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <button type="submit" className={styles.button} disabled={isLoading}>
          <svg
            className={styles.icon}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span>{isLoading ? t.searching : t.searchButton}</span>
        </button>
      </form>

      <div aria-live="polite" aria-atomic="true">
        {errorMessage && (
          <p className={styles.error} role="alert">
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  )
}
