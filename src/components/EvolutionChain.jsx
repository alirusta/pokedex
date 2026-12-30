import { useEffect, useState } from 'react'
import { fetchEvolutionChain, formatSlug } from '../services/pokeapi'
import {
  findEvolutionOverride,
  getEvolutionInfo,
  pickPrimaryDetail,
} from '../utils/evolutionFormat'
import { getItemCategory, loadItemCatalog } from '../services/itemdex'
import { InfoTip } from './Itemdex'
import styles from './EvolutionChain.module.css'

function isLinearTree(node) {
  if (!node || node.evolvesTo.length === 0) return true
  if (node.evolvesTo.length > 1) return false
  return isLinearTree(node.evolvesTo[0])
}

function flattenLinear(node) {
  const list = []
  let curr = node
  while (curr) {
    list.push(curr)
    curr = curr.evolvesTo[0] ?? null
  }
  return list
}

function StageCard({ node, isCurrent, onSelectPokemon, lang, t }) {
  const displayName =
    node.names?.[lang] || node.names?.en || formatSlug(node.slug)
  const ariaLabel = (isCurrent ? t.evoCurrentAria : t.evoSelectAria).replace(
    '{name}',
    displayName,
  )

  return (
    <button
      type="button"
      className={`${styles.stageCard} ${isCurrent ? styles.stageCardCurrent : ''}`}
      aria-current={isCurrent ? 'page' : undefined}
      aria-label={ariaLabel}
      onClick={() => {
        if (!isCurrent && onSelectPokemon) {
          onSelectPokemon(node.slug)
        }
      }}
    >
      {node.sprite ? (
        <img
          src={node.sprite}
          alt={displayName}
          width="64"
          height="64"
          loading="lazy"
          className={styles.stageSprite}
        />
      ) : (
        <span className={styles.stageFallback} aria-hidden="true">
          ?
        </span>
      )}
      <span className={styles.stageName}>{displayName}</span>
    </button>
  )
}

// Whether any evolved species needs the lazy Itemdex catalog
function needsItemCatalog(node) {
  if (!node) return false
  const override = findEvolutionOverride(node.slug)
  return Boolean(
    override?.itemSlug ||
    override?.alternatives ||
    node.evolvesTo.some(needsItemCatalog),
  )
}

function TriggerBadges({ species, details, lang, t, onSelectItem }) {
  const { badges, description, itemSlugs, replaced } = getEvolutionInfo(
    details,
    lang,
    t,
    species,
  )
  // Item slugs behind the item badges, so they can link to the Itemdex
  const detail = pickPrimaryDetail(details)
  const itemLinks = new Map()
  if (onSelectItem && !replaced && detail?.itemSlug) {
    itemLinks.set(
      detail.itemNames?.[lang] ||
        detail.itemNames?.en ||
        formatSlug(detail.itemSlug),
      detail.itemSlug,
    )
  }
  if (onSelectItem && !replaced && detail?.heldItemSlug) {
    const itemName =
      detail.heldItemNames?.[lang] ||
      detail.heldItemNames?.en ||
      formatSlug(detail.heldItemSlug)
    itemLinks.set(
      t.evoTriggers.heldItem.replace('{item}', itemName),
      detail.heldItemSlug,
    )
  }
  // New links only for items that actually exist in the Itemdex catalog
  if (onSelectItem && replaced) {
    for (const [badge, slug] of itemSlugs) {
      if (getItemCategory(slug)) itemLinks.set(badge, slug)
    }
  }
  return (
    <div className={styles.triggerList}>
      {badges.map((badge, index) => {
        const itemSlug = itemLinks.get(badge)
        const content = itemSlug ? (
          <button
            key={badge}
            type="button"
            className={`${styles.triggerBadge} ${styles.triggerItem}`}
            onClick={() => onSelectItem(itemSlug)}
            aria-label={t.itemdex.viewItem.replace('{name}', badge)}
          >
            {badge}
          </button>
        ) : (
          <span key={badge} className={styles.triggerBadge}>
            {badge}
          </span>
        )
        // One explanation is enough for badges that share it (e.g. Peat Block + Full Moon)
        if (!description || (index > 0 && !replaced)) return content
        return (
          <InfoTip
            key={badge}
            text={description}
            label={t.evoTriggers.details.replace('{name}', badge)}
            badge={itemSlug ? undefined : badge}
            badgeClassName={`${styles.triggerBadge} ${styles.triggerHelp}`}
            linkedBadge={itemSlug ? content : undefined}
          />
        )
      })}
    </div>
  )
}

// Renders any branching evolution subtree (e.g. Eevee -> 8 Eeveelutions,
// Poliwag -> Poliwhirl -> Poliwrath/Politoed, or Wurmple -> Silcoon/Cascoon -> ...).
function BranchTree({
  node,
  currentSpeciesId,
  onSelectPokemon,
  onSelectItem,
  lang,
  t,
}) {
  // Walk any linear prefix up to the first branch point
  const prefix = [node]
  let tail = node
  while (tail.evolvesTo.length === 1) {
    tail = tail.evolvesTo[0]
    prefix.push(tail)
  }

  return (
    <div className={styles.branchRoot}>
      {prefix.length === 1 ? (
        <div className={styles.branchParentWrap}>
          <StageCard
            node={prefix[0]}
            isCurrent={prefix[0].id === currentSpeciesId}
            onSelectPokemon={onSelectPokemon}
            lang={lang}
            t={t}
          />
        </div>
      ) : (
        <div className={styles.linearFlow}>
          {prefix.map((stage, index) => (
            <div key={stage.slug} className={styles.linearItem}>
              {index > 0 && (
                <div className={styles.connector}>
                  <TriggerBadges
                    onSelectItem={onSelectItem}
                    species={stage.slug}
                    details={stage.details}
                    lang={lang}
                    t={t}
                  />
                  <span className={styles.arrow} aria-hidden="true" />
                </div>
              )}
              <StageCard
                node={stage}
                isCurrent={stage.id === currentSpeciesId}
                onSelectPokemon={onSelectPokemon}
                lang={lang}
                t={t}
              />
            </div>
          ))}
        </div>
      )}

      {tail.evolvesTo.length > 1 && (
        <>
          <div className={styles.branchStem} aria-hidden="true">
            <span className={styles.downArrow} />
          </div>
          <div className={styles.branchGrid}>
            {tail.evolvesTo.map((child) => (
              <div key={child.slug} className={styles.branchCell}>
                <TriggerBadges
                  onSelectItem={onSelectItem}
                  species={child.slug}
                  details={child.details}
                  lang={lang}
                  t={t}
                />
                <StageCard
                  node={child}
                  isCurrent={child.id === currentSpeciesId}
                  onSelectPokemon={onSelectPokemon}
                  lang={lang}
                  t={t}
                />
                {child.evolvesTo.map((grandChild) => (
                  <div key={grandChild.slug} className={styles.subEvolution}>
                    <span className={styles.downArrow} aria-hidden="true" />
                    <TriggerBadges
                      species={grandChild.slug}
                      details={grandChild.details}
                      lang={lang}
                      t={t}
                    />
                    <BranchTree
                      node={grandChild}
                      currentSpeciesId={currentSpeciesId}
                      onSelectPokemon={onSelectPokemon}
                      onSelectItem={onSelectItem}
                      lang={lang}
                      t={t}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/**
 * Interactive evolution tree for the Evolutions tab.
 * Mounted only when the tab is active, so /evolution-chain/{id} is fetched lazily.
 */
export function EvolutionChain({
  evolutionChainUrl,
  currentSpeciesId,
  onSelectPokemon,
  onSelectItem,
  lang,
  t,
}) {
  const [state, setState] = useState(() => ({
    status: evolutionChainUrl ? 'loading' : 'empty',
    chain: null,
  }))
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    if (!evolutionChainUrl) return

    let ignore = false
    fetchEvolutionChain(evolutionChainUrl)
      // Load the catalog first so item badges don't change after the first render
      .then(async (chain) => {
        if (needsItemCatalog(chain)) {
          await loadItemCatalog().catch(() => null)
        }
        return chain
      })
      .then((chain) => {
        if (ignore) return
        setState({
          status: chain && chain.evolvesTo.length > 0 ? 'ready' : 'empty',
          chain,
        })
      })
      .catch(() => {
        if (ignore) return
        setState({ status: 'error', chain: null })
      })

    return () => {
      ignore = true
    }
  }, [evolutionChainUrl, retryCount])

  function handleRetry() {
    setState({ status: 'loading', chain: null })
    setRetryCount((count) => count + 1)
  }

  if (state.status === 'loading') {
    return (
      <p className={styles.statusText} role="status" aria-live="polite">
        {t.evoLoading}
      </p>
    )
  }

  if (state.status === 'error') {
    return (
      <div className={styles.errorBox} role="status">
        <p className={styles.statusText}>{t.evoLoadError}</p>
        <button type="button" className={styles.retryBtn} onClick={handleRetry}>
          {t.retryLabel}
        </button>
      </div>
    )
  }

  if (state.status === 'empty' || !state.chain) {
    return <p className={styles.emptyBox}>{t.evoNoEvolutions}</p>
  }

  if (isLinearTree(state.chain)) {
    const stages = flattenLinear(state.chain)
    return (
      <div className={styles.linearFlow}>
        {stages.map((stage, index) => (
          <div key={stage.slug} className={styles.linearItem}>
            {index > 0 && (
              <div className={styles.connector}>
                <TriggerBadges
                  onSelectItem={onSelectItem}
                  species={stage.slug}
                  details={stage.details}
                  lang={lang}
                  t={t}
                />
                <span className={styles.arrow} aria-hidden="true" />
              </div>
            )}
            <StageCard
              node={stage}
              isCurrent={stage.id === currentSpeciesId}
              onSelectPokemon={onSelectPokemon}
              lang={lang}
              t={t}
            />
          </div>
        ))}
      </div>
    )
  }

  return (
    <BranchTree
      node={state.chain}
      currentSpeciesId={currentSpeciesId}
      onSelectPokemon={onSelectPokemon}
      onSelectItem={onSelectItem}
      lang={lang}
      t={t}
    />
  )
}
