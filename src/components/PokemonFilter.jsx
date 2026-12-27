import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  TYPE_SLUGS,
  filterPokemon,
  paginateFilter,
  searchAbilities,
} from '../services/pokemonFilter'
import styles from './PokemonFilter.module.css'

const spriteUrl = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`

// Searchable ability picker: type to narrow, pick with click or keyboard, clear with ×
function AbilityPicker({ abilities, value, lang, f, onChange }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const wrapRef = useRef(null)
  const listId = useId()
  const selected = value != null ? abilities[value] : null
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

  if (selected) {
    return (
      <div className={styles.abilityChosen}>
        <span className={styles.abilityName}>{name(selected)}</span>
        <button
          type="button"
          className={styles.clearBtn}
          onClick={() => onChange(null)}
          aria-label={f.clearAbility}
        >
          ×
        </button>
      </div>
    )
  }

  const showList = open && options.length > 0
  return (
    <div className={styles.abilityWrap} ref={wrapRef}>
      <input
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
      {open && query.trim() && options.length === 0 && (
        <p className={styles.abilityNone}>{f.abilityNoMatch}</p>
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
}) {
  const f = t.filter
  const results = useMemo(
    () => (index ? filterPokemon(index.pokemon, filters) : []),
    [index, filters],
  )
  const view = paginateFilter(results, page)
  const activeCount = [filters.type1, filters.type2, filters.ability].filter(
    (v) => v != null && v !== '',
  ).length

  function setFilter(patch) {
    onFilters({ ...filters, ...patch })
    onPage(1)
  }

  const typeSelect = (slot) => (
    <label className={styles.field}>
      <span className={styles.label}>{f[slot]}</span>
      <select
        className={styles.control}
        value={filters[slot] ?? ''}
        onChange={(e) => setFilter({ [slot]: e.target.value || null })}
        disabled={!index}
      >
        <option value="">{f.anyType}</option>
        {TYPE_SLUGS.map((slug) => (
          <option key={slug} value={slug}>
            {t.types[slug]}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <section
      ref={panelRef}
      className={styles.panel}
      aria-label={f.panelLabel}
      id="pokedex-filter-panel"
    >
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
        <button
          type="button"
          className={styles.resetBtn}
          onClick={() => {
            onFilters({ type1: null, type2: null, ability: null })
            onPage(1)
          }}
          disabled={activeCount === 0}
        >
          {f.reset}
        </button>
      </div>

      {loadError && !index ? (
        <div className={styles.loadError} role="alert">
          <p>{f.loadError}</p>
          <button type="button" className={styles.resetBtn} onClick={onRetry}>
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
          {view.totalPages > 1 && (
            <nav className={styles.pager} aria-label={f.pagerLabel}>
              <button
                type="button"
                className={styles.pageBtn}
                onClick={() => onPage(view.page - 1)}
                disabled={view.page <= 1}
                aria-label={f.prevPage}
              >
                ‹ {f.prev}
              </button>
              <span className={styles.pageInfo}>
                {view.page} / {view.totalPages}
              </span>
              <button
                type="button"
                className={styles.pageBtn}
                onClick={() => onPage(view.page + 1)}
                disabled={view.page >= view.totalPages}
                aria-label={f.nextPage}
              >
                {f.next} ›
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
