import { useEffect, useMemo, useRef, useState } from 'react'
import { searchPokemonIndex } from '../services/pokemonSearch'
import styles from './SearchBar.module.css'

function RotomIcon({ excited }) {
  return (
    <svg
      className={excited ? styles.icon + ' ' + styles.iconExcited : styles.icon}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        d="M12 0.6 L14.6 5.2 L12.4 5.2 L13.4 7 L9.6 3.6 L11.6 3.6 Z"
        fill="#fde68a"
      />
      <ellipse
        cx="12"
        cy="14"
        rx="10.2"
        ry="8.6"
        fill="#f97316"
        stroke="#fdba74"
        strokeWidth="1"
      />
      {excited ? (
        <g
          fill="none"
          stroke="#7dd3fc"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M5.6 13 L8 10.6 L10.4 13" />
          <path d="M13.6 13 L16 10.6 L18.4 13" />
        </g>
      ) : (
        <g>
          <ellipse
            cx="8"
            cy="11.8"
            rx="2.7"
            ry="3"
            fill="#38bdf8"
            stroke="#e0f2fe"
            strokeWidth="0.8"
          />
          <ellipse
            cx="16"
            cy="11.8"
            rx="2.7"
            ry="3"
            fill="#38bdf8"
            stroke="#e0f2fe"
            strokeWidth="0.8"
          />
          <circle cx="8.6" cy="11.4" r="1" fill="#fff" />
          <circle cx="16.6" cy="11.4" r="1" fill="#fff" />
        </g>
      )}
      {excited ? (
        <path
          d="M7 16 L17 16 L15.6 19.4 L13.8 18 L12 19.8 L10.2 18 L8.4 19.4 Z"
          fill="#fff"
          stroke="#7c2d12"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M7.6 16.6 Q12 19.6 16.4 16.6"
          fill="none"
          stroke="#fff"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}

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
  const [isExcited, setIsExcited] = useState(false)
  const exciteTimer = useRef(null)

  useEffect(() => () => clearTimeout(exciteTimer.current), [])

  // Brief happy face so even instant cached searches show it
  function excite() {
    clearTimeout(exciteTimer.current)
    setIsExcited(true)
    exciteTimer.current = setTimeout(() => setIsExcited(false), 1200)
  }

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
    excite()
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
    excite()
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

        <button
          type="submit"
          className={styles.button}
          disabled={isLoading}
          onClick={excite}
        >
          <RotomIcon excited={isLoading || isExcited} />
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
