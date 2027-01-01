import { useEffect, useRef, useState } from 'react'
import {
  backSpriteUrl,
  frontSpriteUrl,
  getLocalizedSpeciesName,
  showdownSpriteUrl,
} from '../services/battlePresets'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import styles from './BattleArena.module.css'

function PokeballSvg({ size = 28, label, className }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <circle
        cx="16"
        cy="16"
        r="14"
        fill="#ffffff"
        stroke="#0f172a"
        strokeWidth="2.5"
      />
      <path
        d="M2 16 A14 14 0 0 1 30 16 Z"
        fill="#dc2626"
        stroke="#0f172a"
        strokeWidth="2.5"
      />
      <line x1="2" y1="16" x2="30" y2="16" stroke="#0f172a" strokeWidth="2.5" />
      <circle
        cx="16"
        cy="16"
        r="4.5"
        fill="#ffffff"
        stroke="#0f172a"
        strokeWidth="2.5"
      />
      <circle cx="16" cy="16" r="1.6" fill="#94a3b8" />
    </svg>
  )
}

function ImpactSparkSvg() {
  return (
    <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      <polygon
        points="32,4 38,22 58,18 44,32 58,46 38,42 32,60 26,42 6,46 20,32 6,18 26,22"
        fill="var(--vfx-color, #facc15)"
        stroke="#ffffff"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// Party mini-sprite in the switch strip: Showdown, then PokéAPI, then a Pokéball
export function SwitchSprite({ mon }) {
  const [step, setStep] = useState(0)
  const candidates = [
    mon.spriteSlug
      ? showdownSpriteUrl(mon.spriteSlug, false)
      : frontSpriteUrl(mon.spriteId || mon.dexNum),
    frontSpriteUrl(mon.dexNum),
  ]
  if (step >= candidates.length) return <PokeballSvg size={30} />
  return (
    <img
      src={candidates[step]}
      alt=""
      width="32"
      height="32"
      onError={() =>
        // A repeated URL would not fire another error, so skip straight past it
        setStep((v) => (candidates[v + 1] === candidates[v] ? v + 2 : v + 1))
      }
    />
  )
}

export function PreviewSprite({ spriteId, speciesId, shiny, alt }) {
  const [fallback, setFallback] = useState(false)
  const [failed, setFailed] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const imgRef = useRef(null)
  const primary = frontSpriteUrl(spriteId, shiny)
  const secondary = frontSpriteUrl(speciesId)
  const src = fallback ? secondary : primary

  useEffect(() => {
    const img = imgRef.current
    if (img?.complete && img.naturalWidth > 0) setLoaded(true)
  }, [src])

  if (failed) return <PokeballSvg size={38} label={alt} />

  return (
    <>
      {!loaded && <span className={styles.previewSpinner} aria-hidden="true" />}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        width="40"
        height="40"
        loading="lazy"
        className={loaded ? undefined : styles.previewImgHidden}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (!fallback && secondary !== primary) {
            setFallback(true)
            setLoaded(false)
          } else {
            setFailed(true)
          }
        }}
      />
    </>
  )
}

export function BattleSprite({
  mon,
  back,
  side,
  activeBeat,
  instant,
  speed,
  lang,
  t,
}) {
  // Fallback steps: 0 shiny Showdown -> 1 normal Showdown -> 2 PokeAPI -> 3 PokeAPI base dex sprite
  const [step, setStep] = useState(0)
  const shiny = Boolean(mon?.shiny)
  const spriteKey = `${mon?.spriteSlug || mon?.showdownSlug || mon?.spriteId}-${back}-${shiny}`
  const [prevKey, setPrevKey] = useState(spriteKey)
  if (spriteKey !== prevKey) {
    setPrevKey(spriteKey)
    setStep(0)
  }

  if (!mon) return null
  // Fainted-and-recalled or switched-out slot stays empty (keeps its layout box)
  if (mon.recalled) {
    return (
      <div className={styles.spriteWrap} aria-hidden="true">
        <div className={styles.groundPad} />
      </div>
    )
  }
  const name = getLocalizedSpeciesName(mon.dexNum, mon.speciesName, lang)
  const pokeId = mon.spriteId || mon.dexNum
  const candidates = []
  if (shiny && mon.showdownSlug) {
    candidates.push(showdownSpriteUrl(mon.showdownSlug, back, true))
  }
  if (mon.spriteSlug) {
    candidates.push(showdownSpriteUrl(mon.spriteSlug, back))
  } else if (shiny && mon.showdownSlug) {
    candidates.push(showdownSpriteUrl(mon.showdownSlug, back))
  }
  candidates.push(
    back ? backSpriteUrl(pokeId, shiny) : frontSpriteUrl(pokeId, shiny),
  )
  candidates.push(frontSpriteUrl(mon.dexNum))
  const src = candidates[Math.min(step, candidates.length - 1)]
  const missing = step >= candidates.length

  const beat = !instant ? activeBeat : null
  const moveColor = beat?.moveType
    ? (TYPE_COLORS[beat.moveType] ?? FALLBACK_TYPE_COLOR)
    : FALLBACK_TYPE_COLOR

  const isSendOut = beat?.type === 'switch' && beat.side === side
  const isRecall = beat?.type === 'recall' && beat.side === side
  const isPhysicalLunge =
    beat?.type === 'move' && beat.category === 'Physical' && beat.side === side
  const isPhysicalTarget =
    beat?.type === 'move' &&
    beat.category === 'Physical' &&
    !beat.isSelfTarget &&
    beat.targetSide === side
  const isSpecialTarget =
    beat?.type === 'move' &&
    beat.category === 'Special' &&
    !beat.isSelfTarget &&
    beat.targetSide === side
  const isStatusSelf =
    beat?.type === 'move' &&
    beat.category === 'Status' &&
    beat.isSelfTarget &&
    beat.side === side
  const isStatusTarget =
    beat?.type === 'move' &&
    beat.category === 'Status' &&
    !beat.isSelfTarget &&
    beat.targetSide === side
  const isHit = beat?.type === 'damage' && beat.tookDamage && beat.side === side
  const isTransform = beat?.type === 'transform' && beat.side === side
  const callouts =
    (beat?.type === 'damage' || beat?.type === 'callout') &&
    beat.side === side &&
    beat.callouts?.length > 0
      ? beat.callouts
      : null

  const animClasses = [
    styles.spriteWrap,
    mon.fainted ? styles.fainted : '',
    isSendOut ? styles.spriteSendOut : '',
    isRecall ? styles.spriteRecall : '',
    isPhysicalLunge ? (side === 'p1' ? styles.lungeP1 : styles.lungeP2) : '',
    isPhysicalTarget || isHit ? styles.hitFlash : '',
    isTransform ? styles.transformFlash : '',
    mon.dynamax && !mon.fainted ? styles.dynamaxed : '',
  ]
    .filter(Boolean)
    .join(' ')

  const vfxStyle = {
    '--vfx-color': moveColor.bg,
    '--vfx-tint': moveColor.tint,
    '--anim-scale': speed === '2x' ? 0.5 : 1,
  }

  return (
    <div
      key={`${mon.uid}-${beat?.nonce ?? 0}`}
      className={animClasses}
      style={vfxStyle}
    >
      <div className={styles.groundPad} aria-hidden="true" />
      {missing ? (
        <PokeballSvg
          size={72}
          label={name}
          className={`${styles.spriteImg} ${styles.spriteMissing}`}
        />
      ) : (
        <img
          src={src}
          alt={name}
          className={styles.spriteImg}
          width="112"
          height="112"
          onError={() => setStep((v) => v + 1)}
        />
      )}

      {isSendOut && (
        <>
          <span
            className={`${styles.pokeballThrow}${side === 'p2' ? ` ${styles.pokeballFromRight}` : ''}`}
            aria-hidden="true"
          >
            <PokeballSvg />
          </span>
          <span className={styles.pokeballBurst} aria-hidden="true" />
        </>
      )}

      {isRecall && (
        <>
          <span className={styles.recallBeam} aria-hidden="true" />
          <span
            className={`${styles.pokeballRecall}${side === 'p2' ? ` ${styles.pokeballFromRight}` : ''}`}
            aria-hidden="true"
          >
            <PokeballSvg />
          </span>
        </>
      )}

      {isPhysicalTarget && (
        <span className={styles.impactSpark} aria-hidden="true">
          <ImpactSparkSvg />
        </span>
      )}

      {isSpecialTarget && (
        <span className={styles.specialBurst} aria-hidden="true" />
      )}

      {isStatusSelf && (
        <span className={styles.statusAura} aria-hidden="true" />
      )}

      {isStatusTarget && (
        <span className={styles.statusHaze} aria-hidden="true" />
      )}

      {callouts && (
        <div className={styles.calloutStack} aria-hidden="true">
          {callouts.map((kind, i) => (
            <span
              key={`${kind}-${i}`}
              className={`${styles.calloutPill} ${styles[`callout_${kind}`] || ''}`}
            >
              {t.battle.callout[kind] || kind}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
