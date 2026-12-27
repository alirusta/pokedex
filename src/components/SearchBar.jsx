import { useEffect, useMemo, useRef, useState } from 'react'
import { searchPokemonIndex } from '../services/pokemonSearch'
import styles from './SearchBar.module.css'

// Zoomed-in Rotom face filling the circle; excited swaps to Shiny Rotom
export function RotomIcon({ excited }) {
  const aura = excited ? '#fed7aa' : '#7dd3fc'
  const body = excited ? '#ec4899' : '#f97316'
  const light = excited ? '#f9a8d4' : '#fdba74'
  const iris = excited ? '#22d3ee' : '#2563eb'
  const gradId = excited ? 'rotom-shiny' : 'rotom-normal'
  const eyes = [
    [7.3, -16],
    [16.7, 16],
  ]
  return (
    <svg
      className={excited ? styles.icon + ' ' + styles.iconExcited : styles.icon}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="0.38" cy="0.3" r="0.75">
          <stop offset="0" stopColor={light} />
          <stop offset="0.6" stopColor={body} />
        </radialGradient>
      </defs>
      <circle
        cx="12"
        cy="12"
        r="11"
        fill={'url(#' + gradId + ')'}
        stroke={aura}
        strokeWidth="2"
      />
      {eyes.map(([x, deg]) => (
        <g key={x} transform={'rotate(' + deg + ' ' + x + ' 11)'}>
          <ellipse cx={x} cy="11" rx="3.7" ry="4.9" fill="#fff" />
          <line
            x1={x - 3.7}
            y1="11"
            x2={x + 3.7}
            y2="11"
            stroke={iris}
            strokeWidth="0.9"
          />
          <ellipse cx={x} cy="11" rx="1.9" ry="3" fill={iris} />
        </g>
      ))}
      <path
        d={
          excited ? 'M9.4 17 Q12 21 14.6 17 Z' : 'M9.6 17.4 Q12 19.6 14.4 17.4'
        }
        fill={excited ? '#4a0d0d' : 'none'}
        stroke="#4a0d0d"
        strokeWidth="1.2"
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
export function SearchBar({
  lang,
  t,
  isLoading,
  isScanning,
  errorCode,
  onSearch,
  // Optional overrides so the same bar can search items in Itemdex mode
  suggest = null,
  labels = null,
  // Optional button placed right after Search (the Pokémon Filter toggle)
  extraAction = null,
}) {
  const [query, setQuery] = useState('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const wrapRef = useRef(null)

  const suggestions = useMemo(() => {
    if (!query.trim()) return []
    return suggest
      ? suggest(query, lang)
      : searchPokemonIndex(query, lang, { limit: 10 })
  }, [query, lang, suggest])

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
    // Items have no Pokédex number; pass the suggestion so callers can use its slug
    onSearch(item.slug, item)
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
    ? (errorCode === 'NOT_FOUND' && labels?.notFound) ||
      t.errors[errorCode] ||
      t.errors.NETWORK_ERROR
    : null

  const activeOptionId =
    showDropdown && activeIndex >= 0
      ? `${LISTBOX_ID}-option-${activeIndex}`
      : undefined

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <form
        className={`${styles.form} ${extraAction ? styles.formWithExtra : ''}`}
        onSubmit={handleSubmit}
        noValidate
      >
        <div className={styles.inputWrap}>
          <label htmlFor="pokedex-search" className="sr-only">
            {labels?.searchLabel ?? t.searchLabel}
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
            placeholder={labels?.placeholder ?? t.searchPlaceholder}
            autoComplete="off"
            spellCheck="false"
          />

          {showDropdown && (
            <ul
              id={LISTBOX_ID}
              role="listbox"
              aria-label={labels?.suggestionsLabel ?? t.suggestionsLabel}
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
                    {item.id != null && (
                      <span className={styles.optionId}>
                        #{String(item.id).padStart(3, '0')}
                      </span>
                    )}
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
          <RotomIcon excited={isScanning} />
          <span>{isLoading ? t.searching : t.searchButton}</span>
        </button>
        {extraAction}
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
