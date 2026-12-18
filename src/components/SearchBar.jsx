import { useState } from 'react'
import styles from './SearchBar.module.css'

/**
 * Search form supporting both Enter key and button click.
 * Announces validation, 404, and network errors via an aria-live region.
 */
export function SearchBar({ t, isLoading, errorCode, onSearch }) {
  const [query, setQuery] = useState('')

  // Runs on button click and on Enter inside the input (native form submit)
  function handleSubmit(event) {
    event.preventDefault()
    onSearch(query)
  }

  // Error codes from the API layer map to the message in the current language
  const errorMessage = errorCode
    ? (t.errors[errorCode] ?? t.errors.NETWORK_ERROR)
    : null

  return (
    <div className={styles.wrap}>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <label htmlFor="pokedex-search" className="sr-only">
          {t.searchLabel}
        </label>
        <input
          id="pokedex-search"
          type="search"
          className={styles.input}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
          autoComplete="off"
          spellCheck="false"
        />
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
