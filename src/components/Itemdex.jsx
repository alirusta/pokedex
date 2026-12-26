import { useState } from 'react'
import { formatSlug } from '../services/pokeapi'
import {
  ITEM_QUICK_PICKS,
  getItemName,
  getLocalItem,
} from '../services/itemdex'
import styles from './Itemdex.module.css'

// Localized quick-pick chips shown while no item is open
export function ItemQuickPicks({ lang, t, onSelect, disabled }) {
  return (
    <div className={styles.quickPicks}>
      <p className={styles.quickLabel}>{t.itemdex.quickPicks}</p>
      <ul className={styles.chips}>
        {ITEM_QUICK_PICKS.map((slug) => {
          const local = getLocalItem(slug)
          return (
            <li key={slug}>
              <button
                type="button"
                className={styles.quickChip}
                onClick={() => onSelect(slug)}
                disabled={disabled}
              >
                <img
                  src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${slug}.png`}
                  alt=""
                  width="24"
                  height="24"
                  loading="lazy"
                />
                {local?.names[lang] || local?.names.en || formatSlug(slug)}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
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
 * left, description and "held by" Pokémon on the right (side by side on wide screens).
 */
export function ItemdexCard({ item, lang, t, onSelectPokemon }) {
  const [failedSprite, setFailedSprite] = useState(null)
  const name = getItemName(item, lang)
  const englishName =
    lang !== 'en' && item.names.en !== name ? item.names.en : null
  const showSprite = item.sprite && failedSprite !== item.sprite
  const flavor = item.flavor[lang] || item.flavor.en
  const effect = item.effect[lang] || item.effect.en
  const ix = t.itemdex

  return (
    <article className={styles.card} aria-label={name}>
      {/* Lead column on wide screens: sprite, name, category and facts */}
      <div className={styles.lead}>
        <div className={styles.spriteBox}>
          {showSprite ? (
            <img
              src={item.sprite}
              alt={name}
              className={styles.sprite}
              width="60"
              height="60"
              onError={() => setFailedSprite(item.sprite)}
            />
          ) : (
            <ItemPlaceholder />
          )}
        </div>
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
            <dd>{item.cost ? `₽${item.cost.toLocaleString(lang)}` : '—'}</dd>
          </div>
          {item.flingPower && (
            <div className={styles.fact}>
              <dt>{ix.flingPower}</dt>
              <dd>{item.flingPower}</dd>
            </div>
          )}
        </dl>
        {item.attributes.length > 0 && (
          <ul className={styles.attributes} aria-label={ix.attributes}>
            {item.attributes.map((attr) => (
              <li key={attr} className={styles.attribute}>
                {formatSlug(attr)}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Detail column: flavor text, battle effect and wild holders */}
      <div className={styles.details}>
        <section>
          <h3 className={styles.heading}>{ix.description}</h3>
          <p className={styles.text}>{flavor || t.noDescription}</p>
        </section>
        {effect && effect !== flavor && (
          <section>
            <h3 className={styles.heading}>{ix.effect}</h3>
            <p className={styles.text}>{effect}</p>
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
