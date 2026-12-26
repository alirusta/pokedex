import { useEffect, useId, useRef, useState } from 'react'
import { formatSlug } from '../services/pokeapi'
import { getEntryBySlug } from '../services/pokemonSearch'
import {
  ITEM_CATEGORIES,
  ITEM_QUICK_PICKS,
  getCuratedCatalog,
  getItemName,
  getLocalItem,
} from '../services/itemdex'
import { getItemEvolutions } from '../data/itemEvolutions'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import styles from './Itemdex.module.css'

const itemSprite = (slug) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${slug}.png`
const pokemonSprite = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`

const localName = (slug, lang) => {
  const local = getLocalItem(slug)
  return local?.names[lang] || local?.names.en || formatSlug(slug)
}

// One clickable item chip with its sprite (quick picks and category lists)
function ItemChip({ slug, lang, onSelect, disabled }) {
  return (
    <button
      type="button"
      className={styles.quickChip}
      onClick={() => onSelect(slug)}
      disabled={disabled}
    >
      <img
        src={itemSprite(slug)}
        alt=""
        width="24"
        height="24"
        loading="lazy"
      />
      {localName(slug, lang)}
    </button>
  )
}

/**
 * Itemdex browse area: category chips (All + 6 categories) plus, while no item
 * is open, the quick picks (All) or every curated item of the chosen category.
 */
export function ItemBrowse({
  lang,
  t,
  category,
  onCategory,
  onSelect,
  disabled,
  showItems,
}) {
  const ix = t.itemdex
  const list =
    category === 'all' ? ITEM_QUICK_PICKS : getCuratedCatalog(category)
  return (
    <div className={styles.quickPicks}>
      <div
        className={styles.categories}
        role="group"
        aria-label={ix.categoryLabel}
      >
        {['all', ...ITEM_CATEGORIES].map((key) => (
          <button
            key={key}
            type="button"
            className={styles.categoryChip}
            aria-pressed={category === key}
            onClick={() => onCategory(key)}
          >
            {ix.categories[key]}
          </button>
        ))}
      </div>
      {showItems && (
        <>
          <p className={styles.quickLabel}>
            {category === 'all' ? ix.quickPicks : ix.categories[category]}
          </p>
          <ul className={styles.chips}>
            {list.map((slug) => (
              <li key={slug}>
                <ItemChip
                  slug={slug}
                  lang={lang}
                  onSelect={onSelect}
                  disabled={disabled}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

// Small ⓘ button with a tooltip on hover, focus or tap; Escape / outside tap closes it.
// A tap pins the tooltip open, since touch also focuses the button.
function InfoTip({ text, label }) {
  const [open, setOpen] = useState(false)
  const pinned = useRef(false)
  const id = useId()
  const ref = useRef(null)

  const close = () => {
    pinned.current = false
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return
    function onPointerDown(event) {
      if (!ref.current?.contains(event.target)) close()
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <span
      ref={ref}
      className={`${styles.tip} ${open ? styles.tipOpen : ''}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => !pinned.current && setOpen(false)}
    >
      <button
        type="button"
        className={styles.tipBtn}
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={() => {
          if (pinned.current) close()
          else {
            pinned.current = true
            setOpen(true)
          }
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => !pinned.current && setOpen(false)}
      >
        ⓘ
      </button>
      <span role="tooltip" id={id} className={styles.tipText}>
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

// Pixel-art zoom lightbox for the item sprite (native dialog: Escape / backdrop closes)
function SpriteZoomDialog({ dialogRef, src, name, closeLabel }) {
  return (
    <dialog
      ref={dialogRef}
      className={styles.zoomDialog}
      aria-label={name}
      onClick={(event) => {
        // Clicks on the backdrop land on the dialog element itself
        if (event.target === dialogRef.current) dialogRef.current.close()
      }}
    >
      <button
        type="button"
        className={styles.zoomClose}
        onClick={() => dialogRef.current?.close()}
        aria-label={closeLabel}
      >
        ×
      </button>
      <img src={src} alt={name} className={styles.zoomSprite} />
      <p className={styles.zoomName}>{name}</p>
    </dialog>
  )
}

/**
 * Item detail card inside the Pokédex screen: sprite, names and facts on the
 * left, description, TM move, evolutions and "held by" Pokémon on the right
 * (side by side on wide screens).
 */
export function ItemdexCard({ item, lang, t, onSelectPokemon }) {
  const [failedSprite, setFailedSprite] = useState(null)
  const zoomRef = useRef(null)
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
  const ix = t.itemdex
  const hasText = Boolean(flavor || effect || moveDesc)

  return (
    <article className={styles.card} aria-label={name}>
      {/* Lead column on wide screens: sprite, name, category and facts */}
      <div className={styles.lead}>
        <div className={styles.spriteBox}>
          {showSprite ? (
            <button
              type="button"
              className={styles.spriteBtn}
              onClick={() => zoomRef.current?.showModal()}
              aria-label={ix.zoomSprite.replace('{name}', name)}
            >
              <img
                src={item.sprite}
                alt={name}
                className={styles.sprite}
                width="60"
                height="60"
                onError={() => setFailedSprite(item.sprite)}
              />
            </button>
          ) : (
            <ItemPlaceholder />
          )}
        </div>
        {showSprite && (
          <SpriteZoomDialog
            dialogRef={zoomRef}
            src={item.sprite}
            name={name}
            closeLabel={t.closeScreen}
          />
        )}
        <header className={styles.header}>
          <h2 className={styles.name}>{name}</h2>
          {englishName && <p className={styles.englishName}>{englishName}</p>}
          {item.category && (
            <span className={styles.category}>{formatSlug(item.category)}</span>
          )}
        </header>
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
          <section>
            <h3 className={styles.heading}>{ix.evolves}</h3>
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
                            src={pokemonSprite(mon.id)}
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
          </section>
        )}
        {item.heldBy.length > 0 && (
          <section>
            <h3 className={styles.heading}>{ix.heldBy}</h3>
            <ul className={styles.chips}>
              {item.heldBy.map((mon) => (
                <li key={mon.slug}>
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
              {item.heldByMore > 0 && (
                <li className={styles.more}>
                  {ix.moreHolders.replace('{count}', item.heldByMore)}
                </li>
              )}
            </ul>
          </section>
        )}
      </div>
    </article>
  )
}
