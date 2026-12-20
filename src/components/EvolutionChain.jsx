import { useEffect, useState } from 'react'
import { fetchEvolutionChain, formatSlug } from '../services/pokeapi'
import styles from './EvolutionChain.module.css'

// Picks the cleanest evolution detail entry when PokéAPI lists multiple legacy/modern methods
// (e.g. Leafeon's 3 location entries + 1 Leaf Stone, or Sylveon's affection + happiness entries).
function pickPrimaryDetail(details) {
  if (!Array.isArray(details) || details.length === 0) return null
  if (details.length === 1) return details[0]

  const itemDetail = details.find((d) => d.trigger === 'use-item' && d.itemSlug)
  if (itemDetail) return itemDetail

  const nonLocation = details.filter(
    (d) =>
      d.minLevel != null ||
      d.itemSlug ||
      d.heldItemSlug ||
      d.minHappiness != null ||
      d.minAffection != null ||
      d.minBeauty != null ||
      d.trigger === 'trade' ||
      d.knownMove ||
      d.knownMoveType ||
      d.partySpeciesNames ||
      d.partyType ||
      d.tradeSpeciesNames ||
      d.needsRain ||
      d.turnUpsideDown ||
      d.relativeStats != null,
  )

  // PokéAPI appends newer-gen methods last (e.g. happiness over deprecated affection)
  if (nonLocation.length > 0) return nonLocation[nonLocation.length - 1]
  return details[details.length - 1]
}

// Turns normalized evolution_details into concise, localized EN / DE / JA trigger badges.
function formatEvolutionTriggers(details, lang, t) {
  const detail = pickPrimaryDetail(details)
  const tr = t.evoTriggers
  if (!detail) return [tr.special]

  const badges = []

  if (detail.minLevel != null) {
    badges.push(`${t.levelPrefix}\u00a0${detail.minLevel}`)
  }
  if (detail.trigger === 'trade') {
    badges.push(tr.trade)
  } else if (detail.trigger === 'shed') {
    badges.push(tr.shed)
  } else if (detail.trigger === 'spin') {
    badges.push(tr.spin)
  }

  if (detail.itemNames) {
    badges.push(
      detail.itemNames[lang] ||
        detail.itemNames.en ||
        formatSlug(detail.itemSlug),
    )
  }
  if (detail.heldItemNames) {
    const itemName =
      detail.heldItemNames[lang] ||
      detail.heldItemNames.en ||
      formatSlug(detail.heldItemSlug)
    badges.push(tr.heldItem.replace('{item}', itemName))
  }

  if (detail.minHappiness != null) {
    badges.push(tr.friendship)
  } else if (detail.minAffection != null) {
    badges.push(tr.affection)
  }
  if (detail.minBeauty != null) {
    badges.push(tr.beauty)
  }

  if (detail.timeOfDay === 'day') badges.push(tr.day)
  else if (detail.timeOfDay === 'night') badges.push(tr.night)
  else if (detail.timeOfDay === 'dusk') badges.push(tr.dusk)
  else if (detail.timeOfDay === 'full-moon') badges.push(tr.fullMoon)

  if (detail.needsRain) badges.push(tr.rain)
  if (detail.turnUpsideDown) badges.push(tr.upsideDown)

  if (detail.relativeStats === 1) badges.push(tr.atkGtDef)
  else if (detail.relativeStats === -1) badges.push(tr.atkLtDef)
  else if (detail.relativeStats === 0) badges.push(tr.atkEqDef)

  if (detail.gender === 1) badges.push('♀')
  else if (detail.gender === 2) badges.push('♂')

  if (detail.knownMove) {
    badges.push(formatSlug(detail.knownMove))
  }
  if (detail.knownMoveType) {
    const typeName =
      t.types[detail.knownMoveType] ?? formatSlug(detail.knownMoveType)
    badges.push(tr.moveType.replace('{type}', typeName))
  }

  if (detail.partySpeciesNames) {
    const name = detail.partySpeciesNames[lang] || detail.partySpeciesNames.en
    badges.push(tr.withSpecies.replace('{name}', name))
  }
  if (detail.partyType) {
    const typeName = t.types[detail.partyType] ?? formatSlug(detail.partyType)
    badges.push(tr.partyType.replace('{type}', typeName))
  }
  if (detail.tradeSpeciesNames) {
    const name = detail.tradeSpeciesNames[lang] || detail.tradeSpeciesNames.en
    badges.push(tr.withSpecies.replace('{name}', name))
  }

  const unique = [...new Set(badges)]
  return unique.length > 0 ? unique : [tr.special]
}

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

function TriggerBadges({ details, lang, t }) {
  const badges = formatEvolutionTriggers(details, lang, t)
  return (
    <div className={styles.triggerList}>
      {badges.map((badge) => (
        <span key={badge} className={styles.triggerBadge}>
          {badge}
        </span>
      ))}
    </div>
  )
}

// Renders any branching evolution subtree (e.g. Eevee -> 8 Eeveelutions,
// Poliwag -> Poliwhirl -> Poliwrath/Politoed, or Wurmple -> Silcoon/Cascoon -> ...).
function BranchTree({ node, currentSpeciesId, onSelectPokemon, lang, t }) {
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
                  <TriggerBadges details={stage.details} lang={lang} t={t} />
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
                <TriggerBadges details={child.details} lang={lang} t={t} />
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
                      details={grandChild.details}
                      lang={lang}
                      t={t}
                    />
                    <BranchTree
                      node={grandChild}
                      currentSpeciesId={currentSpeciesId}
                      onSelectPokemon={onSelectPokemon}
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
                <TriggerBadges details={stage.details} lang={lang} t={t} />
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
      lang={lang}
      t={t}
    />
  )
}
