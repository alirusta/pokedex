import { useState } from 'react'
import { useWideDesktop } from '../hooks/useWideDesktop'
import {
  getItemCategory,
  getItemsByCategory,
  getLocalItem,
  hasItemSprite,
  itemSpriteUrl,
  paginateItems,
  ITEM_PAGE_SIZE_WIDE,
} from '../services/itemdex'
import { ITEM_CATEGORIES } from '../data/strategicItems'
import filterStyles from './PokemonFilter.module.css'
import styles from './Itemdex.module.css'

// Inline trade icon for the Link Trade evolution method (no item sprite)
export function LinkTradeIcon({ className }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle
        cx="16"
        cy="16"
        r="14"
        fill="#1e3a5f"
        stroke="#7dd3fc"
        strokeWidth="1.6"
      />
      <path
        d="M8 12h13l-3.5-3.5M24 20H11l3.5 3.5"
        fill="none"
        stroke="#e0f2fe"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// Category-themed fallback icons, shown when an item sprite is missing or fails
const CATEGORY_ICON = {
  battle: {
    bg: '#7f1d1d',
    stroke: '#fecaca',
    d: 'M16 5l3.2 6.6 7.3 1-5.3 5.1 1.3 7.2L16 21.5l-6.5 3.4 1.3-7.2-5.3-5.1 7.3-1z',
  },
  berries: {
    bg: '#14532d',
    stroke: '#bbf7d0',
    d: 'M16 12c-4.5 0-7 3-7 6.5S12 26 16 26s7-4 7-7.5S20.5 12 16 12zM16 12c0-3 1.5-5 4-6',
  },
  evolution: {
    bg: '#4c1d95',
    stroke: '#ddd6fe',
    d: 'M16 26V8M9 15l7-7 7 7',
  },
  'mega-form': {
    bg: '#831843',
    stroke: '#fbcfe8',
    d: 'M6 23l2-13 5 5 3-8 3 8 5-5 2 13z',
  },
  pokeballs: {
    bg: '#991b1b',
    stroke: '#fecaca',
    d: 'M4 16h9m6 0h9M16 12a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  },
  medicine: {
    bg: '#0f766e',
    stroke: '#ccfbf1',
    d: 'M16 9v14M9 16h14',
  },
  'stat-ev': {
    bg: '#1e3a8a',
    stroke: '#bfdbfe',
    d: 'M7 25V17M13 25V12M19 25V15M25 25V7',
  },
  'tms-hms': {
    bg: '#3730a3',
    stroke: '#e0e7ff',
    d: 'M16 12a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM8 16a8 8 0 0 1 8-8',
  },
}

export function CategoryIcon({ category, className }) {
  const icon = CATEGORY_ICON[category] ?? CATEGORY_ICON.battle
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill={icon.bg} />
      <path
        d={icon.d}
        fill="none"
        stroke={icon.stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// Item sprite with a category icon fallback, so a missing sprite never shows broken
export function ItemSprite({ slug, size = 40, className }) {
  const [failed, setFailed] = useState(false)
  const category = getItemCategory(slug)
  if (slug === 'link-trade') return <LinkTradeIcon className={className} />
  if (failed || !hasItemSprite(slug))
    return <CategoryIcon category={category} className={className} />
  return (
    <img
      src={itemSpriteUrl(slug)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      className={className}
      onError={() => setFailed(true)}
    />
  )
}

const localName = (slug, lang) => {
  const local = getLocalItem(slug)
  return local?.names[lang] || local?.names.en || slug
}

/**
 * Categories panel under the Items search bar: All + 8 category tabs and the
 * matching items in pages of 12 (no inner scroll area).
 */
export function ItemCategories({
  lang,
  t,
  category,
  page,
  loading,
  error,
  onRetry,
  onCategory,
  onPage,
  onSelect,
  disabled,
}) {
  const c = t.itemCategories
  const wide = useWideDesktop()
  if (error) {
    return (
      <section
        className={filterStyles.panel}
        aria-label={c.panelLabel}
        id="itemdex-categories-panel"
      >
        <div className={filterStyles.empty}>
          <p>{c.loadError}</p>
          <button
            type="button"
            className={filterStyles.resetBtn}
            onClick={onRetry}
          >
            {c.retry}
          </button>
        </div>
      </section>
    )
  }
  if (loading) {
    return (
      <section
        className={filterStyles.panel}
        aria-label={c.panelLabel}
        id="itemdex-categories-panel"
      >
        <p className={filterStyles.loading} aria-live="polite">
          {c.loading}
        </p>
      </section>
    )
  }
  const items = getItemsByCategory(category)
  const view = paginateItems(items, page, wide ? ITEM_PAGE_SIZE_WIDE : 12)
  const count =
    items.length === 1
      ? c.countOne
      : c.count.replace('{count}', String(items.length))

  return (
    <section
      className={filterStyles.panel}
      aria-label={c.panelLabel}
      id="itemdex-categories-panel"
    >
      <div className={styles.catTabs} role="group" aria-label={c.panelLabel}>
        {ITEM_CATEGORIES.map((key) => (
          <button
            key={key}
            type="button"
            className={styles.catTab}
            aria-pressed={category === key}
            onClick={() => {
              onCategory(key)
              onPage(1)
            }}
          >
            {c.names[key]}
          </button>
        ))}
      </div>

      <p className={filterStyles.count} aria-live="polite">
        {count}
      </p>

      <ul className={filterStyles.grid + ' ' + styles.catGrid}>
        {view.items.map((slug) => {
          const name = localName(slug, lang)
          return (
            <li key={slug}>
              <button
                type="button"
                className={filterStyles.monBtn}
                onClick={() => onSelect(slug)}
                disabled={disabled}
                aria-label={t.itemdex.viewItem.replace('{name}', name)}
              >
                <ItemSprite slug={slug} className={styles.catSprite} />
                <span className={filterStyles.monName}>{name}</span>
              </button>
            </li>
          )
        })}
      </ul>

      {view.totalPages > 1 && (
        <nav className={filterStyles.pager} aria-label={c.pagerLabel}>
          <button
            type="button"
            className={filterStyles.pageBtn}
            onClick={() => onPage(view.page - 1)}
            disabled={view.page <= 1}
            aria-label={c.prevPage}
          >
            ‹ {c.prev}
          </button>
          <span className={filterStyles.pageInfo}>
            {view.page} / {view.totalPages}
          </span>
          <button
            type="button"
            className={filterStyles.pageBtn}
            onClick={() => onPage(view.page + 1)}
            disabled={view.page >= view.totalPages}
            aria-label={c.nextPage}
          >
            {c.next} ›
          </button>
        </nav>
      )}
    </section>
  )
}
