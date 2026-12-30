import {
  cloneElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { formatSlug } from '../services/pokeapi'
import { getEntryBySlug } from '../services/pokemonSearch'
import { getItemName, getItemCategory } from '../services/itemdex'
import { CategoryIcon, LinkTradeIcon } from './ItemCategories'
import {
  getFossilRevivals,
  getItemEvolutions,
  getPokemonSpriteId,
} from '../data/itemEvolutions'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import styles from './Itemdex.module.css'

const pokemonSprite = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`

// ⓘ buttons announce themselves here so opening one tooltip closes the others
const TIP_OPEN_EVENT = 'itemdex-tip-open'

// Small ⓘ button with a tooltip on hover, focus or tap; Escape / outside tap closes it.
// A tap pins the tooltip open, since touch also focuses the button.
export function InfoTip({ text, label, badge, badgeClassName, linkedBadge }) {
  const evolution = badge != null || linkedBadge != null
  const [open, setOpen] = useState(false)
  const pinned = useRef(false)
  const id = useId()
  const ref = useRef(null)
  const textRef = useRef(null)

  const close = () => {
    pinned.current = false
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    document.dispatchEvent(new CustomEvent(TIP_OPEN_EVENT, { detail: id }))
    function onOtherTip(event) {
      if (event.detail !== id) close()
    }
    function onPointerDown(event) {
      if (!ref.current?.contains(event.target)) close()
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') close()
    }
    document.addEventListener(TIP_OPEN_EVENT, onOtherTip)
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener(TIP_OPEN_EVENT, onOtherTip)
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, id])

  // Keep the tooltip inside the viewport on narrow screens (e.g. 320px).
  // Writes the offset straight to the element, so no extra render is needed.
  useLayoutEffect(() => {
    const el = textRef.current
    if (!el) return
    el.style.setProperty('--tip-shift', '0px')
    if (!open) return
    function clamp() {
      el.style.setProperty('--tip-shift', '0px')
      const rect = el.getBoundingClientRect()
      const pad = 8
      let dx = 0
      if (rect.left < pad) dx = pad - rect.left
      else if (rect.right > window.innerWidth - pad)
        dx = window.innerWidth - pad - rect.right
      el.style.setProperty('--tip-shift', `${dx}px`)
    }
    clamp()
    window.addEventListener('resize', clamp)
    return () => window.removeEventListener('resize', clamp)
  }, [open])

  return (
    <span
      ref={ref}
      className={`${styles.tip} ${open ? styles.tipOpen : ''} ${evolution ? styles.evoTip : ''}`}
      onPointerEnter={(event) => {
        if (
          event.pointerType === 'mouse' &&
          (!evolution ||
            window.matchMedia('(hover: hover) and (pointer: fine)').matches)
        )
          setOpen(true)
      }}
      onFocus={(event) => {
        // Keyboard focus on an item badge also explains the evolution
        if (linkedBadge != null && event.target.matches(':focus-visible'))
          setOpen(true)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && !pinned.current) setOpen(false)
      }}
      onBlur={(event) => {
        if (
          linkedBadge != null &&
          !ref.current?.contains(event.relatedTarget) &&
          !pinned.current
        )
          setOpen(false)
      }}
    >
      {linkedBadge != null
        ? cloneElement(linkedBadge, {
            'aria-describedby': open ? id : undefined,
          })
        : null}
      <button
        type="button"
        className={
          badge != null
            ? badgeClassName
            : `${styles.tipBtn} ${evolution ? styles.evoTipBtn : ''}`
        }
        aria-label={badge != null ? undefined : label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={(event) => {
          // Touch taps toggle; a mouse click keeps a hover-opened tooltip open
          if (pinned.current) close()
          else if (
            event.detail === 0 ||
            !open ||
            event.pointerType !== 'mouse'
          ) {
            pinned.current = true
            setOpen(true)
          } else {
            pinned.current = true
          }
        }}
        onFocus={(event) => {
          // Only keyboard focus opens it; touch focus is followed by the tap click
          if (event.target.matches(':focus-visible')) setOpen(true)
        }}
        onBlur={(event) => {
          if (evolution && ref.current?.contains(event.relatedTarget)) return
          if (!pinned.current) setOpen(false)
        }}
      >
        {badge ?? 'ⓘ'}
      </button>
      <span ref={textRef} role="tooltip" id={id} className={styles.tipText}>
        {text}
      </span>
    </span>
  )
}

// Small placeholder bag icon when an item has no sprite
function ItemPlaceholder() {
  return (
    <svg viewBox="0 0 24 24" className={styles.placeholder} aria-hidden="true">
      <path
        d="M6 8h12l1.2 12H4.8L6 8Z"
        fill="#cbd5e1"
        stroke="#475569"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M9 8V6a3 3 0 0 1 6 0v2"
        fill="none"
        stroke="#475569"
        strokeWidth="1.4"
      />
    </svg>
  )
}

/**
 * Item detail card inside the Pokédex screen: sprite, names and facts on the
 * left, description, TM move, evolutions and "held by" Pokémon on the right
 * (side by side on wide screens).
 */
export function ItemdexCard({ item, lang, t, onSelectPokemon }) {
  const [failedSprite, setFailedSprite] = useState(null)
  const name = getItemName(item, lang)
  const englishName =
    lang !== 'en' && item.names.en !== name ? item.names.en : null
  const showSprite = item.sprite && failedSprite !== item.sprite
  const teaches = item.teaches
  const flavor = item.flavor[lang] || item.flavor.en
  const effect = item.effect[lang] || item.effect.en
  const moveDesc = teaches ? teaches.desc[lang] || teaches.desc.en : ''
  const evolutions = getItemEvolutions(item.slug)
    .map(([from, to]) => [getEntryBySlug(from), getEntryBySlug(to)])
    .filter(([from, to]) => from && to)
  const revivals = getFossilRevivals(item.slug)
    .map(getEntryBySlug)
    .filter(Boolean)
  const ix = t.itemdex
  const hasText = Boolean(flavor || effect || moveDesc)

  return (
    <article className={styles.card} aria-label={name}>
      {/* Lead column on wide screens: sprite, name, category and facts */}
      <div className={styles.lead}>
        <div className={styles.spriteBox}>
          {item.isMechanic ? (
            <LinkTradeIcon className={styles.mechanicIcon} />
          ) : showSprite ? (
            <img
              src={item.sprite}
              alt={name}
              className={styles.sprite}
              width="60"
              height="60"
              onError={() => setFailedSprite(item.sprite)}
            />
          ) : getItemCategory(item.slug) ? (
            <CategoryIcon
              category={getItemCategory(item.slug)}
              className={styles.placeholder}
            />
          ) : (
            <ItemPlaceholder />
          )}
        </div>
        <header className={styles.header}>
          <h2 className={styles.name}>{name}</h2>
          {englishName && <p className={styles.englishName}>{englishName}</p>}
          {item.isMechanic ? (
            // Evolution methods get their own badge instead of an item category
            <span className={`${styles.category} ${styles.mechanicBadge}`}>
              {ix.evolutionMethod}
            </span>
          ) : (
            item.category && (
              <span className={styles.category}>
                {formatSlug(item.category)}
              </span>
            )
          )}
        </header>
        {/* Cost and fling power only make sense for real bag items */}
        {!item.isMechanic && (
          <dl className={styles.facts}>
            <div className={styles.fact}>
              <dt>{ix.cost}</dt>
              <dd>
                {item.cost ? `₽${item.cost.toLocaleString(lang)}` : ix.notSold}
              </dd>
            </div>
            {item.flingPower && (
              <div className={styles.fact}>
                <dt>
                  {ix.flingPower}
                  <InfoTip text={ix.flingHint} label={ix.infoAria} />
                </dt>
                <dd>{item.flingPower}</dd>
              </div>
            )}
          </dl>
        )}
        {item.attributes.length > 0 && (
          <ul className={styles.attributes} aria-label={ix.attributes}>
            {item.attributes.map((attr) => {
              const label = ix.attributeNames[attr] || formatSlug(attr)
              return (
                <li key={attr} className={styles.attribute}>
                  {label}
                  {ix.attributeHints[attr] && (
                    <InfoTip
                      text={ix.attributeHints[attr]}
                      label={`${ix.infoAria}: ${label}`}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Detail column: flavor text, battle effect, TM move, evolutions, holders */}
      <div className={styles.details}>
        {teaches && (
          <section>
            <h3 className={styles.heading}>{ix.teaches}</h3>
            <p className={styles.teaches}>
              <span className={styles.moveName}>
                {teaches.names[lang] || teaches.names.en}
              </span>
              {teaches.type && (
                <span
                  className={styles.typeBadge}
                  style={{
                    background: (
                      TYPE_COLORS[teaches.type] ?? FALLBACK_TYPE_COLOR
                    ).bg,
                    color: (TYPE_COLORS[teaches.type] ?? FALLBACK_TYPE_COLOR)
                      .text,
                  }}
                >
                  {t.types[teaches.type] ?? formatSlug(teaches.type)}
                </span>
              )}
            </p>
            {moveDesc && moveDesc !== flavor && (
              <p className={styles.text}>{moveDesc}</p>
            )}
          </section>
        )}
        {(flavor || !teaches) && (
          <section>
            <h3 className={styles.heading}>{ix.description}</h3>
            <p className={styles.text}>
              {flavor || (hasText ? t.noDescription : ix.noItemDescription)}
            </p>
          </section>
        )}
        {effect && effect !== flavor && effect !== moveDesc && (
          <section>
            <h3 className={styles.heading}>{ix.effect}</h3>
            <p className={styles.text}>{effect}</p>
          </section>
        )}
        {evolutions.length > 0 && (
          // Distinct key per section+item so sibling keys never collide when both render
          <EvolvesSection
            key={`evo-${item.slug}`}
            evolutions={evolutions}
            lang={lang}
            ix={ix}
            onSelectPokemon={onSelectPokemon}
          />
        )}
        {revivals.length > 0 && (
          <section>
            <h3 className={styles.heading}>{ix.revivesInto}</h3>
            <ul className={styles.chips}>
              {revivals.map((mon) => {
                const monName = mon.names[lang] || mon.names.en
                return (
                  <li key={mon.slug}>
                    <button
                      type="button"
                      className={styles.holderChip}
                      onClick={() => onSelectPokemon(mon.slug)}
                      aria-label={ix.viewPokemon.replace('{name}', monName)}
                    >
                      <img
                        src={pokemonSprite(getPokemonSpriteId(mon))}
                        alt=""
                        width="32"
                        height="32"
                        loading="lazy"
                      />
                      {monName}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
        {item.heldBy.length > 0 && (
          // Distinct key per section+item so expanded state resets cleanly on item switch
          <HeldBySection
            key={`held-${item.slug}`}
            holders={item.heldBy}
            lang={lang}
            ix={ix}
            onSelectPokemon={onSelectPokemon}
          />
        )}
      </div>
    </article>
  )
}

// Before -> after sprite pills for evolution and mid-battle form-change items.
// Lists with 3+ pairs start collapsed behind a disclosure button.
function EvolvesSection({ evolutions, lang, ix, onSelectPokemon }) {
  const collapsible = evolutions.length >= 3
  const [expanded, setExpanded] = useState(!collapsible)
  const listId = useId()
  const list = (
    <ul className={styles.chips}>
      {evolutions.map(([from, to]) => (
        <li key={`${from.slug}-${to.slug}`} className={styles.evoPair}>
          {[from, to].map((mon, i) => {
            const monName = mon.names[lang] || mon.names.en
            return (
              <span key={mon.slug} className={styles.evoSide}>
                {i === 1 && (
                  <span className={styles.evoArrow} aria-hidden="true">
                    →
                  </span>
                )}
                <button
                  type="button"
                  className={styles.holderChip}
                  onClick={() => onSelectPokemon(mon.slug)}
                  aria-label={ix.viewPokemon.replace('{name}', monName)}
                >
                  <img
                    src={pokemonSprite(getPokemonSpriteId(mon))}
                    alt=""
                    width="32"
                    height="32"
                    loading="lazy"
                  />
                  {monName}
                </button>
              </span>
            )
          })}
        </li>
      ))}
    </ul>
  )
  if (!collapsible) {
    return (
      <section>
        <h3 className={styles.heading}>{ix.evolves}</h3>
        {list}
      </section>
    )
  }
  return (
    <section>
      <h3 className={styles.heading}>
        <button
          type="button"
          className={styles.evoToggle}
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((value) => !value)}
        >
          {ix.evolves} ({evolutions.length})
          <span className={styles.evoChevron} aria-hidden="true">
            ▾
          </span>
        </button>
      </h3>
      {/* Collapsed content is inert so its buttons can't be tabbed to */}
      <div
        id={listId}
        className={`${styles.evoPanel} ${expanded ? styles.evoPanelOpen : ''}`}
        inert={!expanded}
      >
        <div className={styles.evoPanelInner}>{list}</div>
      </div>
    </section>
  )
}

// Wild holder chips: fits on 1 row by measuring chip positions; "+X more" toggles the rest
function HeldBySection({ holders, lang, ix, onSelectPokemon }) {
  const [expanded, setExpanded] = useState(false)
  const [rowCap, setRowCap] = useState(holders.length)
  const listRef = useRef(null)

  // Measure how many chips fit on row 1 alongside the "+X more" pill
  useLayoutEffect(() => {
    const ul = listRef.current
    if (!ul || expanded) return

    function measure() {
      const items = Array.from(ul.querySelectorAll('[data-holder-chip]'))
      if (items.length === 0) return

      // Reveal all chips briefly to measure natural single-row positions
      items.forEach((el) => {
        el.style.display = ''
      })

      const firstTop = items[0].offsetTop
      const overflowIdx = items.findIndex((el) => el.offsetTop > firstTop + 2)

      let nextCap = holders.length
      if (overflowIdx !== -1) {
        const listRight = ul.getBoundingClientRect().right
        const toggleEl = ul.querySelector('[data-holder-toggle]')
        // Use actual button width if rendered, else safe estimate (~96px + gap)
        const reserve = toggleEl
          ? toggleEl.getBoundingClientRect().width + 12
          : 108
        let cap = overflowIdx
        while (cap > 1) {
          const lastRect = items[cap - 1].getBoundingClientRect()
          if (lastRect.right + reserve <= listRight) break
          cap -= 1
        }
        nextCap = Math.max(1, cap)
      }

      // Immediately restore visibility so ResizeObserver re-runs never leave hidden chips visible
      items.forEach((el, idx) => {
        el.style.display = idx >= nextCap ? 'none' : ''
      })
      setRowCap(nextCap)
    }

    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(ul)
    return () => ro.disconnect()
  }, [holders, lang, expanded])

  const isCollapsed = !expanded && rowCap < holders.length
  const hiddenCount = isCollapsed ? holders.length - rowCap : 0
  const showToggle = hiddenCount > 0 || (expanded && rowCap < holders.length)

  return (
    <section>
      <h3 className={styles.heading}>{ix.heldBy}</h3>
      <ul ref={listRef} className={styles.chips}>
        {holders.map((mon, idx) => (
          <li
            key={mon.slug}
            data-holder-chip=""
            style={
              isCollapsed && idx >= rowCap ? { display: 'none' } : undefined
            }
          >
            <button
              type="button"
              className={styles.holderChip}
              onClick={() => onSelectPokemon(mon.slug)}
              aria-label={ix.viewPokemon.replace(
                '{name}',
                mon.names[lang] || mon.names.en,
              )}
            >
              {mon.names[lang] || mon.names.en}
            </button>
          </li>
        ))}
        {showToggle && (
          <li data-holder-toggle="">
            <button
              type="button"
              className={styles.moreBtn}
              aria-expanded={expanded}
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded
                ? ix.lessHolders
                : ix.moreHolders.replace('{count}', hiddenCount)}
            </button>
          </li>
        )}
      </ul>
    </section>
  )
}
