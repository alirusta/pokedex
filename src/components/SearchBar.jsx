import { useEffect, useMemo, useRef, useState } from 'react'
import { searchPokemonIndex } from '../services/pokemonSearch'
import styles from './SearchBar.module.css'

// Zoomed-in crop of Rotom's face; excited swaps to Shiny Rotom colors
function RotomIcon({ excited }) {
  const aura = excited ? '#fed7aa' : '#7dd3fc'
  const body = excited ? '#ec4899' : '#f97316'
  const iris = excited ? '#22d3ee' : '#2563eb'
  const shape = (
    <>
      <path d="M12 -8 L15.6 7 L8.4 7 Z" />
      <circle cx="12" cy="14" r="8.4" />
      <circle cx="12" cy="24" r="3.2" />
    </>
  )
  return (
    <svg
      className={excited ? styles.icon + ' ' + styles.iconExcited : styles.icon}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <g fill={aura} stroke={aura} strokeWidth="3" strokeLinejoin="round">
        {shape}
      </g>
      <g fill={body}>{shape}</g>
      <ellipse
        cx="8.6"
        cy="13"
        rx="2.7"
        ry="3.7"
        fill="#fff"
        transform="rotate(-18 8.6 13)"
      />
      <ellipse
        cx="15.4"
        cy="13"
        rx="2.7"
        ry="3.7"
        fill="#fff"
        transform="rotate(18 15.4 13)"
      />
      <ellipse
        cx="9"
        cy="13.4"
        rx="1.5"
        ry="2.3"
        fill={iris}
        transform="rotate(-18 9 13.4)"
      />
      <ellipse
        cx="15"
        cy="13.4"
        rx="1.5"
        ry="2.3"
        fill={iris}
        transform="rotate(18 15 13.4)"
      />
      {/* Rotom's signature line through each iris */}
      <g stroke={iris} strokeWidth="0.8" strokeLinecap="round">
        <line
          x1="6.2"
          y1="13.2"
          x2="11.4"
          y2="13.6"
          transform="rotate(-18 9 13.4)"
        />
        <line
          x1="12.6"
          y1="13.6"
          x2="17.8"
          y2="13.2"
          transform="rotate(18 15 13.4)"
        />
      </g>
      <path
        d={excited ? 'M10 18 Q12 21.2 14 18 Z' : 'M10.2 18.3 Q12 20 13.8 18.3'}
        fill={excited ? '#4a0d0d' : 'none'}
        stroke="#4a0d0d"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
