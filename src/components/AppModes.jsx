import { LANGUAGES } from '../i18n/translations'
import { getEntryBySlug } from '../services/pokemonSearch'
import { spriteUrl } from '../services/teams'
import styles from './AppModes.module.css'

// Collapsible shelf of favorited Pokémon; native <details> handles open/close
// `wide` follows the open Pokédex shell so the shelf keeps the same width as it
export function FavoritesShelf({ favorites, lang, t, onSelect, wide = false }) {
  return (
    <details className={`${styles.shelf} ${wide ? styles.shelfWide : ''}`}>
      <summary>
        ★ {t.lab.favorites} ({favorites.length})
      </summary>
      {favorites.length ? (
        <ul className={styles.chips}>
          {favorites.map((fav) => {
            const entry = getEntryBySlug(fav.slug)
            const name = entry?.names[lang] || entry?.names.en || fav.slug
            const fallbackSrc = spriteUrl(fav.id)
            return (
              <li key={fav.slug}>
                <button
                  type="button"
                  className={styles.chip}
                  onClick={() => onSelect(fav.slug)}
                >
                  <img
                    src={spriteUrl(fav.spriteId ?? fav.id)}
                    alt=""
                    width="32"
                    height="32"
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null
                      e.currentTarget.src = fallbackSrc
                    }}
                  />
                  {name}
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className={styles.empty}>{t.lab.noFavorites}</p>
      )}
    </details>
  )
}

// Segmented Pokédex | Team Lab switch above the main surface
export function ModeSwitch({ mode, onChange, t }) {
  return (
    <div
      className={styles.modeSwitch}
      role="tablist"
      aria-label={t.lab.modeLabel}
    >
      {['pokedex', 'teamLab', 'battleArena'].map((key) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={mode === key}
          className={styles.modeBtn}
          onClick={() => onChange(key)}
        >
          {t.lab[key]}
        </button>
      ))}
    </div>
  )
}

// Opens the Quick Guide
export function GuideButton({ onClick, t }) {
  return (
    <button
      type="button"
      className={styles.guideBtn}
      aria-haspopup="dialog"
      aria-label={t.guide.open}
      title={t.guide.open}
      onClick={onClick}
    >
      ?
    </button>
  )
}

// Opens the Type Chart & Coverage dialog (grid icon, same round style as "?")
export function TypeMatrixButton({ onClick, t }) {
  return (
    <button
      type="button"
      className={styles.guideBtn}
      aria-haspopup="dialog"
      aria-label={t.typeMatrix.open}
      title={t.typeMatrix.open}
      onClick={onClick}
    >
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <path
          d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        />
      </svg>
    </button>
  )
}

// Global EN / DE / JA switch, shared by Pokédex and Team Lab
export function LangSwitch({ lang, onChange, t }) {
  return (
    <div
      className={styles.langSwitch}
      role="group"
      aria-label={t.langSwitcherLabel}
    >
      {LANGUAGES.map((item) => (
        <button
          key={item.code}
          type="button"
          className={styles.modeBtn}
          aria-pressed={item.code === lang}
          title={item.name}
          onClick={() => onChange(item.code)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
