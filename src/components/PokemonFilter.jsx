import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  TYPE_SLUGS,
  filterPokemon,
  loadAbilityEffects,
  paginateFilter,
  searchAbilities,
  searchAbilityEffects,
  SINGLE_TYPE_VALUE,
  FILTER_PAGE_SIZE,
  FILTER_PAGE_SIZE_WIDE,
  ABILITY_PAGE_SIZE_WIDE,
} from '../services/pokemonFilter'
import { useWideDesktop } from '../hooks/useWideDesktop'
import styles from './PokemonFilter.module.css'

// abilityEffects.json rows are [en, de, ja]
const LANG_INDEX = { en: 0, de: 1, ja: 2 }

const spriteUrl = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`

// Searchable ability picker: type to narrow, pick with click or keyboard, clear with ×
function AbilityPicker({ abilities, value, lang, f, onChange, onBrowse }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const wrapRef = useRef(null)
  const inputRef = useRef(null)
  const listId = useId()
  const selected = value != null ? abilities[value] : null
  // Reopened from the picked ability: put the caret in the search input
  useEffect(() => {
    if (open && selected) inputRef.current?.focus()
  }, [open, selected])
  const options = useMemo(
    () => searchAbilities(abilities, query, lang, query.trim() ? 8 : 12),
    [abilities, query, lang],
  )
  const name = (a) => a.names[lang] || a.names.en

  useEffect(() => {
    function onPointerDown(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false)
        setActive(-1)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [])

  function pick(ability) {
    onChange(ability.index)
    setQuery('')
    setOpen(false)
    setActive(-1)
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) setOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((prev) =>
        options.length ? (prev + step + options.length) % options.length : -1,
      )
    } else if (event.key === 'Enter' && open && options.length) {
      event.preventDefault()
      pick(options[active >= 0 ? active : 0])
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
      setActive(-1)
    }
  }

  // Picked ability: clicking the name reopens the dropdown (with "Browse all")
  if (selected && !open) {
    return (
      <div className={styles.abilityRow}>
        <div className={styles.abilityChosen} ref={wrapRef}>
          <button
            type="button"
            className={styles.abilityNameBtn}
            onClick={() => setOpen(true)}
            aria-haspopup="listbox"
            aria-expanded={false}
            aria-label={f.changeAbility.replace('{name}', name(selected))}
          >
            <span className={styles.abilityName}>{name(selected)}</span>
          </button>
          <button
            type="button"
            className={styles.clearBtn}
            onClick={() => onChange(null)}
            aria-label={f.clearAbility}
          >
            ×
          </button>
        </div>
      </div>
    )
  }

  const showList = open && options.length > 0
  const examples = !query.trim()
  return (
    <div className={styles.abilityRow}>
      <div className={styles.abilityWrap} ref={wrapRef}>
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          className={styles.control}
          value={query}
          placeholder={f.abilityPlaceholder}
          aria-label={f.ability}
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showList && active >= 0 ? `${listId}-${active}` : undefined
          }
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {(showList || (open && query.trim() && options.length === 0)) && (
          <div className={styles.abilityMenu}>
            {showList && examples && (
              <p className={styles.examplesHead}>
                {f.abilityExamples.replace('{count}', String(abilities.length))}
              </p>
            )}
            {showList && (
              <ul id={listId} role="listbox" className={styles.abilityList}>
                {options.map((ability, i) => (
                  <li
                    key={ability.slug}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    className={`${styles.abilityOption} ${i === active ? styles.abilityOptionActive : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      pick(ability)
                    }}
                  >
                    {name(ability)}
                  </li>
                ))}
              </ul>
            )}
            {!showList && (
              <p className={styles.abilityNoneInline}>{f.abilityNoMatch}</p>
            )}
            <button
              type="button"
              className={styles.browseAllBtn}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setOpen(false)
                onBrowse()
              }}
            >
              {f.browseAll.replace('{count}', String(abilities.length))}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// Shared pager: ‹ Prev · page / total · Next ›
function Pager({ view, onPage, labels }) {
  if (view.totalPages <= 1) return null
  return (
    <nav className={styles.pager} aria-label={labels.pagerLabel}>
      <button
        type="button"
        className={styles.pageBtn}
        onClick={() => onPage(view.page - 1)}
        disabled={view.page <= 1}
        aria-label={labels.prevPage}
      >
        ‹ {labels.prev}
      </button>
      <span className={styles.pageInfo}>
        {view.page} / {view.totalPages}
      </span>
      <button
        type="button"
        className={styles.pageBtn}
        onClick={() => onPage(view.page + 1)}
        disabled={view.page >= view.totalPages}
        aria-label={labels.nextPage}
      >
        {labels.next} ›
      </button>
    </nav>
  )
}

/**
 * Ability Browser view inside the filter panel: searches ability names and
 * 1-line effects in EN/DE/JA, 12 abilities per page. Picking one applies it.
 */
function AbilityBrowser({
  abilities,
  selected,
  lang,
  f,
  onPick,
  onBack,
  query,
  page,
  pageSize,
  onQuery,
  onPage,
}) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const searchId = useId()

  useEffect(() => {
    let alive = true
    loadAbilityEffects().then(
      (loaded) => alive && setData(loaded),
      () => alive && setError(true),
    )
    return () => {
      alive = false
    }
  }, [attempt])

  const matches = useMemo(
    () => (data ? searchAbilityEffects(abilities, data, query, lang) : []),
    [abilities, data, query, lang],
  )
  const view = paginateFilter(matches, page, pageSize)
  const name = (a) => a.names[lang] || a.names.en
  const count =
    matches.length === 1
      ? f.abilityCountOne
      : f.abilityCount.replace('{count}', String(matches.length))

  return (
    <div className={styles.browser}>
      <div className={styles.browserHead}>
        <button type="button" className={styles.resetBtn} onClick={onBack}>
          ← {f.backToFilter}
        </button>
        <h3 className={styles.browserTitle}>{f.browserTitle}</h3>
        {/* Reserve the line while loading so the count never flashes "0" */}
        <p className={styles.count} aria-live="polite">
          {data ? count : ''}
        </p>
      </div>

      <div className={styles.browserSearch}>
        <input
          id={searchId}
          type="search"
          className={styles.control}
          value={query}
          placeholder={f.browserSearchPlaceholder}
          aria-label={f.browserSearchLabel}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => {
            onQuery(e.target.value)
            onPage(1)
          }}
        />
        {query && (
          <button
            type="button"
            className={styles.browserClear}
            onClick={() => {
              onQuery('')
              onPage(1)
              document.getElementById(searchId)?.focus()
            }}
            aria-label={f.browserClear}
          >
            ×
          </button>
        )}
      </div>

      {error && !data ? (
        <div className={styles.loadError} role="alert">
          <p>{f.effectsError}</p>
          <button
            type="button"
            className={styles.resetBtn}
            onClick={() => {
              setError(false)
              setAttempt((n) => n + 1)
            }}
          >
            {f.retry}
          </button>
        </div>
      ) : !data ? (
        <>
          <p className={styles.loadingText}>{f.effectsLoading}</p>
          <div className={styles.gridPlaceholder} aria-hidden="true" />
        </>
      ) : matches.length === 0 ? (
        <p className={styles.empty}>{f.browserNoResults}</p>
      ) : (
        <>
          <ul className={styles.abilityGrid}>
            {view.items.map((ability) => {
              const effect = data.effects[ability.index]
              const active = ability.index === selected
              return (
                <li key={ability.slug}>
                  <button
                    type="button"
                    className={`${styles.abilityCard} ${active ? styles.abilityCardActive : ''}`}
                    aria-pressed={active}
                    onClick={() => onPick(ability.index)}
                  >
                    <span className={styles.abilityCardName}>
                      {name(ability)}
                    </span>
                    <span className={styles.abilityCardEffect}>
                      {effect?.[LANG_INDEX[lang] ?? 0] || effect?.[0]}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <Pager view={view} onPage={onPage} labels={f} />
        </>
      )}
    </div>
  )
}

/**
 * Filter panel under the Pokédex search bar: Type 1, Type 2 and Ability,
 * with matching Pokémon in pages of 12 (no inner scroll area).
 */
export function PokemonFilter({
  index,
  loadError = false,
  onRetry,
  lang,
  t,
  filters,
  page,
  onFilters,
  onPage,
  onSelect,
  panelRef,
  browser,
  onBrowser,
}) {
  const f = t.filter
  const wide = useWideDesktop()
  const pageSize = wide ? FILTER_PAGE_SIZE_WIDE : FILTER_PAGE_SIZE
  const results = useMemo(
    () => (index ? filterPokemon(index.pokemon, filters) : []),
    [index, filters],
  )
  const view = paginateFilter(results, page, pageSize)
  const activeCount = [filters.type1, filters.type2, filters.ability].filter(
    (v) => v != null && v !== '',
  ).length
  const { browsing, fromBrowser } = browser
  const setBrowsing = (value) => onBrowser({ ...browser, browsing: value })

  function setFilter(patch) {
    onFilters({ ...filters, ...patch })
    onPage(1)
  }

  // Disable whichever type is already picked in the other dropdown so the same type cannot be chosen twice
  const typeSelect = (slot) => {
    const otherSlot = slot === 'type1' ? 'type2' : 'type1'
    const otherType = filters[otherSlot]
    return (
      <label className={styles.field}>
        <span className={styles.label}>{f[slot]}</span>
        <select
          className={styles.control}
          value={filters[slot] ?? ''}
          onChange={(e) => {
            const next = e.target.value || null
            setFilter(
              next && next === otherType
                ? { [slot]: next, [otherSlot]: null }
                : { [slot]: next },
            )
          }}
          disabled={!index}
        >
          <option value="">{f.anyType}</option>
          {slot === 'type2' && (
            <option value={SINGLE_TYPE_VALUE}>{f.noSecondType}</option>
          )}
          {TYPE_SLUGS.map((slug) => (
            <option key={slug} value={slug} disabled={slug === otherType}>
              {t.types[slug]}
            </option>
          ))}
        </select>
      </label>
    )
  }

  return (
    <section
      ref={panelRef}
      className={styles.panel}
      aria-label={f.panelLabel}
      id="pokedex-filter-panel"
    >
      {browsing && index ? (
        <AbilityBrowser
          abilities={index.abilities}
          selected={filters.ability}
          lang={lang}
          f={f}
          onBack={() =>
            onBrowser({ ...browser, browsing: false, fromBrowser: true })
          }
          onPick={(ability) => {
            setFilter({ ability })
            onBrowser({ ...browser, browsing: false, fromBrowser: true })
          }}
          query={browser.query}
          page={browser.page}
          pageSize={wide ? ABILITY_PAGE_SIZE_WIDE : FILTER_PAGE_SIZE}
          onQuery={(query) => onBrowser((prev) => ({ ...prev, query }))}
          onPage={(page) => onBrowser((prev) => ({ ...prev, page }))}
        />
      ) : (
        <>
          <div className={styles.controls}>
            {typeSelect('type1')}
            {typeSelect('type2')}
            <div className={styles.field}>
              <span className={styles.label}>{f.ability}</span>
              {index ? (
                <AbilityPicker
                  abilities={index.abilities}
                  value={filters.ability}
                  lang={lang}
                  f={f}
                  onChange={(ability) => setFilter({ ability })}
                  onBrowse={() => setBrowsing(true)}
                />
              ) : (
                <div className={styles.control} aria-hidden="true" />
              )}
            </div>
          </div>

          <div className={styles.summary}>
            {/* Reserve the line while loading so the count never flashes "0" */}
            <p className={styles.count} aria-live="polite">
              {loadError && !index
                ? ''
                : !index
                  ? f.loading
                  : results.length === 1
                    ? f.countOne
                    : f.count.replace('{count}', String(results.length))}
            </p>
            <div className={styles.summaryActions}>
              {fromBrowser && (
                <button
                  type="button"
                  className={styles.resetBtn}
                  onClick={() => setBrowsing(true)}
                >
                  ← {f.backToAbilities}
                </button>
              )}
              <button
                type="button"
                className={styles.resetBtn}
                onClick={() => {
                  onFilters({ type1: null, type2: null, ability: null })
                  onPage(1)
                  // Reset also forgets the Ability Browser search and page
                  onBrowser({
                    browsing: false,
                    fromBrowser: false,
                    query: '',
                    page: 1,
                  })
                }}
                disabled={activeCount === 0}
              >
                {f.reset}
              </button>
            </div>
          </div>

          {loadError && !index ? (
            <div className={styles.loadError} role="alert">
              <p>{f.loadError}</p>
              <button
                type="button"
                className={styles.resetBtn}
                onClick={onRetry}
              >
                {f.retry}
              </button>
            </div>
          ) : !index ? (
            <div className={styles.gridPlaceholder} aria-hidden="true" />
          ) : results.length === 0 ? (
            <p className={styles.empty}>{f.noResults}</p>
          ) : (
            <>
              <ul className={styles.grid}>
                {view.items.map((mon) => {
                  const monName = mon.names[lang] || mon.names.en
                  return (
                    <li key={mon.slug}>
                      <button
                        type="button"
                        className={styles.monBtn}
                        onClick={() => onSelect(mon.slug)}
                        aria-label={f.openPokemon.replace('{name}', monName)}
                      >
                        <img
                          src={spriteUrl(mon.spriteId)}
                          alt=""
                          width="48"
                          height="48"
                          loading="lazy"
                        />
                        <span className={styles.monName}>{monName}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              <Pager view={view} onPage={onPage} labels={f} />
            </>
          )}
        </>
      )}
    </section>
  )
}
