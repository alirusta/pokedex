import { useEffect, useMemo, useRef, useState } from 'react'
import { useBezelLight } from '../hooks/useBezelLight'
import { BattleSession, loadSim } from '../services/battleEngine'
import {
  STARTER_TEAMS,
  backSpriteUrl,
  frontSpriteUrl,
  getLocalizedSpeciesName,
  showdownSpriteUrl,
} from '../services/battlePresets'
import {
  AVATAR_SPRITES,
  AVATAR_STORAGE_KEY,
  TRAINER_GROUPS,
  trainerSpriteUrl,
} from '../services/battleTrainers'
import {
  playBattleBeatCue,
  playSfx,
  stopBattleSfx,
  unlockBattleAudio,
} from '../services/battleAudio'
import { setMusicEnabled, stopBattleMusic } from '../services/battleMusic'
import {
  BADGE_META,
  countBadges,
  loadTrainerCard,
  recordBattleResult,
  resetTrainerCard,
  saveTrainerName,
} from '../services/trainerCard'
import { BadgeIcon } from './BadgeIcon'
import { TrainerCardDialog } from './TrainerCardDialog'
import { RotomChassisTop } from './RotomHardware'
import { TypeIcon } from './TypeIcon'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import hw from './RotomHardware.module.css'
import styles from './BattleArena.module.css'

// Short pause between completed turn playback and next Auto-Battle AI decision
const AUTO_DELAY_MS = { '1x': 260, '2x': 120, instant: 0 }

const INTRO_MS = 1000
const P2_AVATAR_STORAGE_KEY = 'pokedex_trainer_avatar_p2_v1'
const BADGE_TOTAL = Object.keys(BADGE_META).length

function readAvatar(key, fallback = 'male') {
  try {
    const val = window.localStorage.getItem(key)
    if (val === 'male' || val === 'female') return val
    return fallback
  } catch {
    return fallback
  }
}

function AvatarToggle({ label, value, onChange, t }) {
  return (
    <div className={styles.avatarToggle} role="group" aria-label={label}>
      <span className={styles.fieldLabel}>{label}</span>
      {['male', 'female'].map((g) => (
        <button
          key={g}
          type="button"
          className={styles.segBtn}
          aria-pressed={value === g}
          onClick={() => onChange(g)}
        >
          {g === 'male' ? t.battle.avatarMale : t.battle.avatarFemale}
        </button>
      ))}
    </div>
  )
}

function hpColorClass(pct) {
  if (pct > 50) return styles.hpHigh
  if (pct > 20) return styles.hpMid
  return styles.hpLow
}

function PokeballSvg() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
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

// Pixel trainer portrait with a small Pokéball badge if the sprite fails to load
function TrainerSprite({ slug, alt, size = 68, className = '' }) {
  const [failedSlug, setFailedSlug] = useState(null)
  const cls = `${styles.trainerSprite} ${className}`
  if (failedSlug === slug) {
    return (
      <svg
        viewBox="0 0 32 32"
        width={size}
        height={size}
        className={cls}
        role="img"
        aria-label={alt}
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
        <line
          x1="2"
          y1="16"
          x2="30"
          y2="16"
          stroke="#0f172a"
          strokeWidth="2.5"
        />
        <circle
          cx="16"
          cy="16"
          r="4.5"
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth="2.5"
        />
      </svg>
    )
  }
  return (
    <img
      src={trainerSpriteUrl(slug)}
      alt={alt}
      width={size}
      height={size}
      className={cls}
      onError={() => setFailedSlug(slug)}
    />
  )
}

function TrainerBadge({ side, badgeId, badgeLabel }) {
  return (
    <div className={styles.trainerBadge}>
      <TrainerSprite slug={side.spriteSlug} alt={side.name} size={68} />
      <div className={styles.trainerBadgeText}>
        <strong className={styles.trainerName}>{side.name}</strong>
        {side.title && (
          <span className={styles.trainerTitle}>{side.title}</span>
        )}
      </div>
      {badgeId && (
        <span
          className={styles.earnedBadge}
          role="img"
          aria-label={badgeLabel}
          title={badgeLabel}
        >
          <BadgeIcon trainerId={badgeId} size={22} />
        </span>
      )}
    </div>
  )
}

// VS intro overlay; click/tap, Enter/Space or Escape skips it
function VsIntro({ intro, speed, onSkip, t }) {
  return (
    <button
      type="button"
      className={styles.vsIntro}
      style={{ '--intro-scale': speed === '2x' ? 0.5 : 1 }}
      onClick={onSkip}
      aria-label={t.battle.skipIntro}
    >
      <span className={`${styles.vsSide} ${styles.vsSideP1}`}>
        <TrainerSprite slug={intro.p1.spriteSlug} alt="" size={80} />
        <span className={styles.vsName}>{intro.p1.name}</span>
        {intro.p1.title && (
          <span className={styles.vsTitle}>{intro.p1.title}</span>
        )}
      </span>
      <span className={styles.vsText} aria-hidden="true">
        {t.battle.vsLabel}
      </span>
      <span className={`${styles.vsSide} ${styles.vsSideP2}`}>
        <TrainerSprite slug={intro.p2.spriteSlug} alt="" size={80} />
        <span className={styles.vsName}>{intro.p2.name}</span>
        {intro.p2.title && (
          <span className={styles.vsTitle}>{intro.p2.title}</span>
        )}
      </span>
    </button>
  )
}

function RandomizePanel({ side, current, busy, onRoll, t }) {
  return (
    <div
      className={styles.randomRow}
      role="group"
      aria-label={`${t.battle.randomize} ${side}`}
    >
      <span className={styles.fieldLabel}>{t.battle.randomize}</span>
      <div className={styles.randomBtns}>
        {['mayhem', 'optimized', 'legendaries'].map((mode) => (
          <button
            key={mode}
            type="button"
            className={styles.segBtn}
            aria-pressed={current?.mode === mode}
            disabled={busy}
            onClick={() => onRoll(mode)}
          >
            {t.battle.randomModes[mode]}
          </button>
        ))}
        <button
          type="button"
          className={`${styles.segBtn} ${styles.rerollBtn}`}
          disabled={!current || busy}
          onClick={() => onRoll(current.mode)}
          aria-label={t.battle.reroll}
          title={t.battle.reroll}
        >
          <span aria-hidden="true">🎲</span> {t.battle.reroll}
        </button>
      </div>
    </div>
  )
}

function TrainerOptions({ lang, t, defeated }) {
  const labels = {
    champions: t.battle.championsGroup,
    worldChampions: t.battle.worldChampionsGroup,
    rivals: t.battle.rivalsGroup,
    elite: t.battle.eliteGroup,
    gym: t.battle.gymGroup,
  }
  return TRAINER_GROUPS.map((group) => (
    <optgroup key={group.id} label={labels[group.id]}>
      {group.trainers.map((tr) => (
        <option key={tr.id} value={tr.id}>
          {tr.names[lang] || tr.names.en}
          {defeated?.[tr.id.replace('trainer:', '')] ? ' ★' : ''}
        </option>
      ))}
    </optgroup>
  ))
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

function formatLogEntry(entry, lang, t) {
  const L = t.battle.log
  const name = entry.species
    ? getLocalizedSpeciesName(entry.dexNum, entry.species, lang)
    : ''
  switch (entry.kind) {
    case 'turn':
      return L.turn.replace('{turn}', entry.turn)
    case 'switch':
      return (entry.side === 'p1' ? L.switchP1 : L.switchP2).replace(
        '{species}',
        name,
      )
    case 'move':
      return L.move.replace('{species}', name).replace('{move}', entry.move)
    case 'supereffective':
      return L.supereffective
    case 'resisted':
      return L.resisted
    case 'immune':
      return L.immune
    case 'crit':
      return L.crit
    case 'miss':
      return L.miss
    case 'fail':
      return L.fail
    case 'heal':
      return L.heal.replace('{species}', name).replace('{hp}', entry.hpPct)
    case 'status': {
      const code = entry.status?.toLowerCase()
      const label = t.battle.status[code] || entry.status?.toUpperCase() || ''
      return L.status.replace('{species}', name).replace('{status}', label)
    }
    case 'transform':
      return L.transform.replace('{species}', name)
    case 'faint':
      return L.faint.replace('{species}', name)
    case 'win':
      return L.win.replace('{name}', entry.name)
    case 'tie':
      return L.tie
    case 'error':
      return entry.message
    default:
      return ''
  }
}

function PreviewSprite({ spriteId, speciesId, shiny, alt }) {
  const [fallback, setFallback] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const imgRef = useRef(null)
  const src = fallback
    ? frontSpriteUrl(speciesId)
    : frontSpriteUrl(spriteId, shiny)

  useEffect(() => {
    const img = imgRef.current
    if (img?.complete && img.naturalWidth > 0) setLoaded(true)
  }, [src])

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
          if (!fallback) {
            setFallback(true)
            setLoaded(false)
          } else {
            setLoaded(false)
          }
        }}
      />
    </>
  )
}

function TeamPreviewStrip({
  team,
  format,
  selectedIndex,
  onSelectFighter,
  lang,
  t,
}) {
  if (!team) return null
  const shown = team.members.slice(0, 6)
  const is1v1 = format === '1v1'
  const safeIdx = Math.max(0, Math.min(shown.length - 1, selectedIndex || 0))
  const chosenMon = shown[safeIdx]
  const chosenName = chosenMon
    ? getLocalizedSpeciesName(chosenMon.speciesId, chosenMon.slug, lang)
    : ''

  return (
    <div className={styles.previewWrap}>
      <ul
        className={styles.previewList}
        aria-label={is1v1 ? t.battle.pickFighterHint : undefined}
      >
        {shown.map((m, idx) => {
          const label = getLocalizedSpeciesName(m.speciesId, m.slug, lang)
          const id = m.spriteId || m.speciesId
          const isSelected = is1v1 && idx === safeIdx
          return (
            <li
              key={m.uid}
              className={`${styles.previewMon} ${is1v1 ? styles.previewMonInteractive : ''} ${isSelected ? styles.previewMonSelected : ''}`}
              title={label}
            >
              {is1v1 ? (
                <button
                  type="button"
                  className={styles.previewBtn}
                  aria-pressed={isSelected}
                  aria-label={m.shiny ? `${label} (${t.shinyLabel})` : label}
                  onClick={() => onSelectFighter(idx)}
                >
                  <PreviewSprite
                    key={`${id}-${m.shiny ? 1 : 0}`}
                    spriteId={id}
                    speciesId={m.speciesId}
                    shiny={m.shiny}
                    alt=""
                  />
                  {m.shiny && (
                    <span className={styles.shinyMark} aria-hidden="true">
                      ✨
                    </span>
                  )}
                </button>
              ) : (
                <>
                  <PreviewSprite
                    key={`${id}-${m.shiny ? 1 : 0}`}
                    spriteId={id}
                    speciesId={m.speciesId}
                    shiny={m.shiny}
                    alt={label}
                  />
                  {m.shiny && (
                    <span
                      className={styles.shinyMark}
                      role="img"
                      aria-label={t.shinyLabel}
                    >
                      ✨
                    </span>
                  )}
                </>
              )}
            </li>
          )
        })}
      </ul>
      {is1v1 && chosenName && (
        <p className={styles.fighterLabel}>
          {t.battle.pickFighter.replace('{name}', chosenName)}
        </p>
      )}
    </div>
  )
}

function PokeballDots({ pokemon }) {
  const slots = Array.from({ length: 6 }, (_, i) => pokemon[i] ?? null)
  return (
    <span className={styles.ballRow} aria-hidden="true">
      {slots.map((mon, idx) => {
        let cls = styles.ballEmpty
        if (mon) {
          if (mon.fainted) cls = styles.ballFainted
          else if (mon.status) cls = styles.ballStatus
          else cls = styles.ballHealthy
        }
        return <span key={idx} className={`${styles.ball} ${cls}`} />
      })}
    </span>
  )
}

function CombatantHud({
  mon,
  pokemon,
  isPlayer,
  choiceLocked,
  itemOpen,
  onItemInfo,
  lang,
  t,
}) {
  if (!mon) return null
  const displayName = getLocalizedSpeciesName(mon.dexNum, mon.speciesName, lang)
  const statusCode = mon.status?.toLowerCase()
  const statusLabel = statusCode
    ? t.battle.status[statusCode] || statusCode.toUpperCase()
    : null

  return (
    <div
      className={`${styles.hudCard} ${isPlayer ? styles.hudPlayer : styles.hudOpp}`}
    >
      <div className={styles.hudTop}>
        <span className={styles.hudTitleGroup}>
          <span
            className={`${styles.sideTag} ${isPlayer ? styles.sideTagYou : styles.sideTagFoe}`}
          >
            {isPlayer ? t.battle.sideYou : t.battle.sideFoe}
          </span>
          <strong className={styles.monName}>{displayName}</strong>
          {mon.shiny && (
            <span
              className={styles.shinyBadge}
              title={t.shinyLabel}
              aria-label={t.shinyLabel}
              role="img"
            >
              ✨
            </span>
          )}
        </span>
        <span className={styles.monLevel}>Lv.{mon.level}</span>
      </div>
      <div className={styles.hudMeta}>
        <div className={styles.typeRow}>
          {mon.types.map((type) => {
            const c = TYPE_COLORS[type] ?? FALLBACK_TYPE_COLOR
            return (
              <span
                key={type}
                className={styles.typePill}
                style={{ background: c.bg, color: c.text }}
              >
                <TypeIcon type={type} className={styles.typeIcon} />
                {t.types[type] || type}
              </span>
            )
          })}
        </div>
        {statusLabel && (
          <span
            className={`${styles.statusPill} ${styles[`st_${statusCode}`] || ''}`}
          >
            {statusLabel}
          </span>
        )}
      </div>
      <div
        className={styles.hpTrack}
        role="progressbar"
        aria-valuenow={mon.hpPct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`${styles.hpFill} ${hpColorClass(mon.hpPct)}`}
          style={{ width: `${mon.hpPct}%` }}
        />
      </div>
      {mon.item && (
        <div className={styles.itemRow}>
          <button
            type="button"
            className={`${styles.itemPill} ${choiceLocked ? styles.itemPillLocked : ''} ${itemOpen ? styles.itemPillActive : ''}`}
            aria-expanded={itemOpen}
            aria-label={`${t.battle.heldItem}: ${mon.item.name}${choiceLocked ? ` (${t.battle.choiceLocked})` : ''}`}
            onClick={() => onItemInfo(isPlayer ? 'p1' : 'p2')}
          >
            <span aria-hidden="true">{choiceLocked ? '🔒' : '◈'}</span>
            <span className={styles.itemName}>{mon.item.name}</span>
          </button>
        </div>
      )}
      <div className={styles.hudBottom}>
        <PokeballDots pokemon={pokemon} />
        <span className={styles.hpText}>
          {isPlayer && mon.maxHp > 100
            ? `${mon.hp}/${mon.maxHp} (${mon.hpPct}%)`
            : `${mon.hpPct}%`}
        </span>
      </div>
    </div>
  )
}

function BattleSprite({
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
      <img
        src={src}
        alt={name}
        className={styles.spriteImg}
        width="112"
        height="112"
        onError={() => {
          setStep((v) => Math.min(v + 1, candidates.length - 1))
        }}
      />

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

export default function BattleArena({
  t,
  lang,
  teams,
  onReset,
  isMuted = false,
  onToggleMute,
  isActive = true,
}) {
  const chassisRef = useRef(null)
  useBezelLight(chassisRef)

  const usableSavedTeams = useMemo(
    () => (teams ?? []).filter((team) => team.members.length > 0),
    [teams],
  )

  const allTeamMap = useMemo(() => {
    const map = new Map()
    for (const tm of usableSavedTeams) {
      map.set(tm.id, { ...tm, displayName: tm.name })
    }
    for (const preset of STARTER_TEAMS) {
      map.set(preset.id, {
        ...preset,
        name: preset.names[lang] || preset.names.en,
        displayName: preset.names[lang] || preset.names.en,
      })
    }
    for (const tr of TRAINER_GROUPS.flatMap((g) => g.trainers)) {
      const name = tr.names[lang] || tr.names.en
      map.set(tr.id, { ...tr, name, displayName: name })
    }
    return map
  }, [usableSavedTeams, lang])

  const defaultP1Id = usableSavedTeams[0]?.id ?? STARTER_TEAMS[0].id
  const defaultP2Id = STARTER_TEAMS[1].id

  const [p1Id, setP1Id] = useState(defaultP1Id)
  const [p2Id, setP2Id] = useState(defaultP2Id)
  const [p1FighterIndex, setP1FighterIndex] = useState(0)
  const [p2FighterIndex, setP2FighterIndex] = useState(0)
  const [format, setFormat] = useState('6v6')
  const [autoMode, setAutoMode] = useState(false)
  const [speed, setSpeed] = useState('1x')
  const [loadingSim, setLoadingSim] = useState(false)
  const [battleState, setBattleState] = useState(null)
  const [gimmickOn, setGimmickOn] = useState(false)
  const [inspectedMove, setInspectedMove] = useState(null)
  const [avatar, setAvatar] = useState(() => readAvatar(AVATAR_STORAGE_KEY))
  const [p2Avatar, setP2Avatar] = useState(() =>
    readAvatar(
      P2_AVATAR_STORAGE_KEY,
      readAvatar(AVATAR_STORAGE_KEY) === 'male' ? 'female' : 'male',
    ),
  )
  const [intro, setIntro] = useState(null)
  const [randomP1, setRandomP1] = useState(null)
  const [randomP2, setRandomP2] = useState(null)
  const [randomBusy, setRandomBusy] = useState({ p1: false, p2: false })
  // Held-item info: hover/focus wins over a tapped pill
  const [itemPinned, setItemPinned] = useState(null)
  const [trainerCard, setTrainerCard] = useState(() => loadTrainerCard())
  const [cardOpen, setCardOpen] = useState(null)
  const [lastBadgeEvent, setLastBadgeEvent] = useState(null)
  const [pageHidden, setPageHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden,
  )

  const sessionRef = useRef(null)
  const logEndRef = useRef(null)
  const mountedRef = useRef(true)
  const startTokenRef = useRef(0)
  const introTimerRef = useRef(null)
  const lastPlayedNonceRef = useRef(0)
  const fanfarePlayedRef = useRef(false)
  const battleMetaRef = useRef(null)
  const recordedTokenRef = useRef(0)

  const resolvedP1Id = allTeamMap.has(p1Id) ? p1Id : defaultP1Id
  const resolvedP2Id = allTeamMap.has(p2Id) ? p2Id : defaultP2Id
  const selectedP1 = randomP1
    ? randomTeamView('p1', randomP1)
    : allTeamMap.get(resolvedP1Id)
  const selectedP2 = randomP2
    ? randomTeamView('p2', randomP2)
    : allTeamMap.get(resolvedP2Id)

  function randomTeamView(side, rnd) {
    if (!rnd) return null
    const label = t.battle.randomTeam
    const modeLabel = t.battle.randomModes[rnd.mode]
    const arch = rnd.archetypeNames
      ? rnd.archetypeNames[lang] || rnd.archetypeNames.en
      : null
    return {
      id: `random:${side}`,
      random: true,
      displayName: `${label} · ${arch || modeLabel}`,
      members: rnd.members,
    }
  }

  async function rollRandom(side, mode) {
    setRandomBusy((b) => ({ ...b, [side]: true }))
    try {
      const { generateRandomTeam } =
        await import('../services/battleRandomizer')
      const other = side === 'p1' ? randomP2 : randomP1
      const team = await generateRandomTeam(mode, other)
      if (!mountedRef.current) return
      if (side === 'p1') {
        setRandomP1(team)
        setP1FighterIndex(0)
      } else {
        setRandomP2(team)
        setP2FighterIndex(0)
      }
    } catch {
      // Keep the existing preview team if the lazy randomizer fails to load
    } finally {
      if (mountedRef.current) setRandomBusy((b) => ({ ...b, [side]: false }))
    }
  }

  // Clean up battle stream and playback timers on unmount
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      startTokenRef.current += 1
      clearTimeout(introTimerRef.current)
      sessionRef.current?.destroy()
      sessionRef.current = null
      stopBattleMusic()
      stopBattleSfx()
    }
  }, [])

  useEffect(() => {
    const onVisibility = () => setPageHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // Music stays off until audio files are ready, whatever the stored preference says
  useEffect(() => {
    setMusicEnabled(false)
    stopBattleMusic()
  }, [])

  // Stop everything when leaving the Battle Arena tab or hiding the page
  useEffect(() => {
    if (!isActive || pageHidden) {
      stopBattleMusic()
      stopBattleSfx()
    }
  }, [isActive, pageHidden])

  useEffect(() => {
    if (isMuted) stopBattleSfx()
  }, [isMuted])

  const audioLive = isActive && !pageHidden
  // One cue per beat nonce, so re-renders never replay a sound
  const activeBeatNonce = battleState?.activeBeat?.nonce ?? 0
  useEffect(() => {
    const beat = battleState?.activeBeat
    if (!beat?.nonce || beat.nonce === lastPlayedNonceRef.current) return
    lastPlayedNonceRef.current = beat.nonce
    if (isMuted || !audioLive || speed === 'instant') return
    playBattleBeatCue(beat, battleState)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBeatNonce])

  // End sting once per finished battle (draw counts as no win for the player)
  const battleEnded = battleState?.status === 'ended'
  useEffect(() => {
    if (!battleEnded || fanfarePlayedRef.current) return
    fanfarePlayedRef.current = true
    stopBattleMusic()
    stopBattleSfx()
    if (isMuted || !audioLive) return
    playSfx(battleState.winner === 'p1' ? 'victoryFanfare' : 'defeatSting')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleEnded])

  // Record each finished battle once (StrictMode, speed changes and re-renders re-run this)
  useEffect(() => {
    const meta = battleMetaRef.current
    if (!battleEnded || !meta || recordedTokenRef.current === meta.token) return
    recordedTokenRef.current = meta.token
    const { card, event } = recordBattleResult(loadTrainerCard(), {
      winner: battleState.winner,
      opponentTrainerId: meta.opponentTrainerId,
      format: meta.format,
    })
    setTrainerCard(card)
    setLastBadgeEvent(event)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleEnded])

  // Sync live speed changes into the active playback queue (flushes immediately on Instant)
  useEffect(() => {
    sessionRef.current?.setSpeed(speed)
  }, [speed])

  // Escape skips the VS intro
  useEffect(() => {
    if (!intro) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') finishIntro()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [intro])

  // Switching to Instant mid-intro skips the VS screen and starts right away
  useEffect(() => {
    if (speed === 'instant' && introTimerRef.current) finishIntro()
  }, [speed])

  // Auto-scroll battle log to newest line
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ block: 'nearest' })
  }, [battleState?.log?.length])

  const battleStatus = battleState?.status
  const waitingForPlayer = battleState?.waitingForPlayer
  const requestId = battleState?.requestId ?? 0

  // Auto-Battle driver: fires only after sequential turn playback finishes and p1 is waiting
  useEffect(() => {
    if (!autoMode || battleStatus !== 'running' || !waitingForPlayer) {
      return
    }
    const delay = AUTO_DELAY_MS[speed] ?? 260
    const timer = setTimeout(() => {
      sessionRef.current?.chooseAiForP1()
    }, delay)
    return () => clearTimeout(timer)
  }, [autoMode, speed, battleStatus, waitingForPlayer, requestId])

  async function startBattle() {
    if (!selectedP1 || !selectedP2) return
    // Unlock Web Audio inside the click gesture
    unlockBattleAudio()
    stopBattleSfx()
    lastPlayedNonceRef.current = 0
    fanfarePlayedRef.current = false
    const token = ++startTokenRef.current
    battleMetaRef.current = {
      token,
      opponentTrainerId: selectedP2?.trainer
        ? selectedP2.id.replace('trainer:', '')
        : null,
      format,
    }
    setLastBadgeEvent(null)
    sessionRef.current?.destroy()
    sessionRef.current = null
    setGimmickOn(false)
    setInspectedMove(null)
    setItemPinned(null)
    setLoadingSim(true)
    try {
      const sim = await loadSim()
      if (!mountedRef.current || token !== startTokenRef.current) return
      const session = new BattleSession({
        sim,
        p1Team: {
          name: selectedP1.displayName,
          members: selectedP1.members,
        },
        p2Team: {
          name: selectedP2.displayName,
          members: selectedP2.members,
        },
        format,
        p1FighterIndex,
        p2FighterIndex,
        speed,
        onStateChange: (snapshot) => setBattleState(snapshot),
      })
      sessionRef.current = session
      clearTimeout(introTimerRef.current)
      if (speed === 'instant') {
        setIntro(null)
        session.start()
      } else {
        // Hold the first send-outs until the VS intro has played
        setIntro({
          p1: trainerSide(selectedP1, true),
          p2: trainerSide(selectedP2, false),
        })
        introTimerRef.current = setTimeout(
          () => finishIntro(session),
          speed === '2x' ? INTRO_MS / 2 : INTRO_MS,
        )
      }
    } finally {
      if (mountedRef.current && token === startTokenRef.current) {
        setLoadingSim(false)
      }
    }
  }

  function finishIntro(session = sessionRef.current) {
    clearTimeout(introTimerRef.current)
    introTimerRef.current = null
    setIntro(null)
    if (session && session === sessionRef.current) session.start()
  }

  function handleAvatar(side, next) {
    const key = side === 'p1' ? AVATAR_STORAGE_KEY : P2_AVATAR_STORAGE_KEY
    if (side === 'p1') setAvatar(next)
    else setP2Avatar(next)
    try {
      window.localStorage.setItem(key, next)
    } catch {
      // Storage blocked: keep the choice for this session only
    }
  }

  // Trainer portrait + labels for one side (iconic trainer, or chosen avatar)
  function trainerSide(team, isPlayer) {
    if (team?.trainer) {
      return {
        spriteSlug: team.spriteSlug,
        name: team.names[lang] || team.names.en,
        title: team.title[lang] || team.title.en,
      }
    }
    const gender = isPlayer ? avatar : p2Avatar
    return {
      spriteSlug: AVATAR_SPRITES[gender],
      name: isPlayer ? t.battle.trainerLabel : t.battle.rivalLabel,
      title: team?.displayName || '',
    }
  }

  const earnedBadgeId = (team) => {
    if (!team?.trainer) return null
    const id = team.id.replace('trainer:', '')
    return trainerCard.defeated[id] && BADGE_META[id] ? id : null
  }
  const earnedBadgeLabel = (team) => {
    const id = earnedBadgeId(team)
    return id
      ? `${t.battle.trainerCard.earnedBadge}: ${t.battle.trainerCard.badges[id]}`
      : undefined
  }

  // Music is disabled for now; keep the handler inert so nothing can start playback
  function handleToggleMusic() {}

  function handleNewSetup() {
    stopBattleMusic()
    stopBattleSfx()
    startTokenRef.current += 1
    clearTimeout(introTimerRef.current)
    introTimerRef.current = null
    setIntro(null)
    setItemPinned(null)
    sessionRef.current?.destroy()
    sessionRef.current = null
    setBattleState(null)
    setGimmickOn(false)
    setInspectedMove(null)
    setLastBadgeEvent(null)
  }

  function handleToggleSfx() {
    if (isMuted) unlockBattleAudio()
    onToggleMute?.()
  }

  function handleMove(index) {
    const active = battleState?.request?.active?.[0]
    let suffix = ''
    if (gimmickOn && active) {
      if (active.canMegaEvo) suffix = ' mega'
      else if (active.canUltraBurst) suffix = ' ultra'
      else if (active.canDynamax) suffix = ' dynamax'
    }
    setGimmickOn(false)
    setInspectedMove(null)
    sessionRef.current?.chooseP1(`move ${index + 1}${suffix}`)
  }

  function handleSwitch(index) {
    setGimmickOn(false)
    setInspectedMove(null)
    sessionRef.current?.chooseP1(`switch ${index + 1}`)
  }

  const p1Side = battleState?.sides?.p1
  const p2Side = battleState?.sides?.p2
  const p1Active = p1Side?.pokemon[p1Side.activeIndex]
  const p2Active = p2Side?.pokemon[p2Side.activeIndex]
  const req = battleState?.request
  const activeReq = req?.active?.[0]
  const isForceSwitch = Boolean(req?.forceSwitch)
  const canMega = Boolean(activeReq?.canMegaEvo)
  const canUltra = Boolean(activeReq?.canUltraBurst)
  const canDynamax = Boolean(activeReq?.canDynamax)
  const hasGimmick = canMega || canUltra || canDynamax

  const activeBeat = battleState?.activeBeat ?? null
  const isInstant = speed === 'instant'
  const showSpecialBeam =
    !isInstant &&
    activeBeat?.type === 'move' &&
    activeBeat.category === 'Special' &&
    !activeBeat.isSelfTarget
  const beamColor = activeBeat?.moveType
    ? (TYPE_COLORS[activeBeat.moveType] ?? FALLBACK_TYPE_COLOR)
    : FALLBACK_TYPE_COLOR

  const activeInspectedIdx =
    inspectedMove?.requestId === requestId ? inspectedMove.idx : null
  const shownItemSide = itemPinned
  const shownItemMon =
    shownItemSide === 'p1' ? p1Active : shownItemSide === 'p2' ? p2Active : null
  const shownItem = shownItemMon?.item ?? null

  function handleItemInfo(side) {
    setItemPinned((prev) => (prev === side ? null : side))
  }

  const inspectedMoveData =
    activeInspectedIdx !== null
      ? (activeReq?.moves?.[activeInspectedIdx] ?? null)
      : null

  return (
    <main
      ref={chassisRef}
      className={`${hw.chassis} ${styles.chassis}`}
      aria-label={t.battle.title}
    >
      <RotomChassisTop
        title={t.battle.title}
        onReset={onReset}
        resetLabel={t.lensResetAria}
      />

      <section className={`${hw.lcd} ${styles.screen}`}>
        {!battleState && intro ? (
          // Session is created but held until the VS intro finishes
          <div className={styles.arena}>
            <div className={`${styles.stage} ${styles.stageIntro}`}>
              <VsIntro
                intro={intro}
                speed={speed}
                onSkip={() => finishIntro()}
                t={t}
              />
              <div className={styles.stageLane}>
                <div className={styles.oppRow} />
                <div className={styles.playerRow} />
              </div>
            </div>
          </div>
        ) : !battleState ? (
          <div className={styles.setup}>
            <div className={styles.setupHeadRow}>
              <h2 className={styles.setupHeading}>{t.battle.setupTitle}</h2>
              <button
                type="button"
                className={styles.trainerCardBtn}
                onClick={() => setCardOpen({ badgeId: null })}
              >
                <BadgeIcon trainerId="red" size={20} />
                <span>{t.battle.trainerCard.button}</span>
                <span className={styles.trainerCardCount}>
                  {countBadges(trainerCard)} / {BADGE_TOTAL}
                </span>
              </button>
            </div>

            <div className={styles.setupGrid}>
              <div className={styles.teamPicker}>
                <label htmlFor="battle-p1-team" className={styles.fieldLabel}>
                  {t.battle.playerTeam}
                </label>
                <select
                  id="battle-p1-team"
                  value={randomP1 ? 'random:p1' : resolvedP1Id}
                  onChange={(e) => {
                    setRandomP1(null)
                    setP1Id(e.target.value)
                    setP1FighterIndex(0)
                  }}
                >
                  {randomP1 && (
                    <option value="random:p1">{selectedP1.displayName}</option>
                  )}
                  {usableSavedTeams.length > 0 && (
                    <optgroup label={t.battle.savedTeamsGroup}>
                      {usableSavedTeams.map((tm) => (
                        <option key={tm.id} value={tm.id}>
                          {tm.name} ({tm.members.length})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label={t.battle.starterTeamsGroup}>
                    {STARTER_TEAMS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.names[lang] || preset.names.en}
                      </option>
                    ))}
                  </optgroup>
                  <TrainerOptions lang={lang} t={t} />
                </select>
                <TrainerBadge
                  side={trainerSide(selectedP1, true)}
                  badgeId={earnedBadgeId(selectedP1)}
                  badgeLabel={earnedBadgeLabel(selectedP1)}
                />
                <RandomizePanel
                  side="P1"
                  current={randomP1}
                  busy={randomBusy.p1}
                  onRoll={(mode) => rollRandom('p1', mode)}
                  t={t}
                />
                {!selectedP1?.trainer && (
                  <AvatarToggle
                    label={t.battle.trainerLabel}
                    value={avatar}
                    onChange={(g) => handleAvatar('p1', g)}
                    t={t}
                  />
                )}
                <TeamPreviewStrip
                  team={selectedP1}
                  format={format}
                  selectedIndex={p1FighterIndex}
                  onSelectFighter={setP1FighterIndex}
                  lang={lang}
                  t={t}
                />
              </div>

              <div className={styles.teamPicker}>
                <label htmlFor="battle-p2-team" className={styles.fieldLabel}>
                  {t.battle.opponentTeam}
                </label>
                <select
                  id="battle-p2-team"
                  value={randomP2 ? 'random:p2' : resolvedP2Id}
                  onChange={(e) => {
                    setRandomP2(null)
                    setP2Id(e.target.value)
                    setP2FighterIndex(0)
                  }}
                >
                  {randomP2 && (
                    <option value="random:p2">{selectedP2.displayName}</option>
                  )}
                  <optgroup label={t.battle.starterTeamsGroup}>
                    {STARTER_TEAMS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.names[lang] || preset.names.en}
                      </option>
                    ))}
                  </optgroup>
                  {usableSavedTeams.length > 0 && (
                    <optgroup label={t.battle.savedTeamsGroup}>
                      {usableSavedTeams.map((tm) => (
                        <option key={tm.id} value={tm.id}>
                          {tm.name} ({tm.members.length})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <TrainerOptions
                    lang={lang}
                    t={t}
                    defeated={trainerCard.defeated}
                  />
                </select>
                <TrainerBadge
                  side={trainerSide(selectedP2, false)}
                  badgeId={earnedBadgeId(selectedP2)}
                  badgeLabel={earnedBadgeLabel(selectedP2)}
                />
                <RandomizePanel
                  side="P2"
                  current={randomP2}
                  busy={randomBusy.p2}
                  onRoll={(mode) => rollRandom('p2', mode)}
                  t={t}
                />
                {!selectedP2?.trainer && (
                  <AvatarToggle
                    label={t.battle.rivalLabel}
                    value={p2Avatar}
                    onChange={(g) => handleAvatar('p2', g)}
                    t={t}
                  />
                )}
                <TeamPreviewStrip
                  team={selectedP2}
                  format={format}
                  selectedIndex={p2FighterIndex}
                  onSelectFighter={setP2FighterIndex}
                  lang={lang}
                  t={t}
                />
              </div>
            </div>

            <div className={styles.optionRow}>
              <div className={styles.optionGroup}>
                <span className={styles.fieldLabel}>
                  {t.battle.formatLabel}
                </span>
                <div
                  className={styles.segGroup}
                  role="group"
                  aria-label={t.battle.formatLabel}
                >
                  {['6v6', '1v1'].map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      className={styles.segBtn}
                      aria-pressed={format === fmt}
                      onClick={() => setFormat(fmt)}
                    >
                      {fmt === '6v6' ? t.battle.format6v6 : t.battle.format1v1}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.optionGroup}>
                <span className={styles.fieldLabel}>
                  {t.battle.controlLabel}
                </span>
                <div
                  className={styles.segGroup}
                  role="group"
                  aria-label={t.battle.controlLabel}
                >
                  <button
                    type="button"
                    className={styles.segBtn}
                    aria-pressed={!autoMode}
                    onClick={() => setAutoMode(false)}
                  >
                    {t.battle.modeManual}
                  </button>
                  <button
                    type="button"
                    className={styles.segBtn}
                    aria-pressed={autoMode}
                    onClick={() => setAutoMode(true)}
                  >
                    {t.battle.modeAuto}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              className={styles.startBtn}
              disabled={loadingSim}
              onClick={startBattle}
            >
              {loadingSim ? t.battle.loadingEngine : t.battle.startBattle}
            </button>
          </div>
        ) : (
          <div className={styles.arena}>
            <div className={styles.toolbar}>
              <span className={styles.turnBadge}>
                {t.battle.turn} {Math.max(1, battleState.turn)}
              </span>

              <div className={styles.toolbarRight}>
                <button
                  type="button"
                  className={`${styles.toolBtn} ${autoMode ? styles.toolBtnActive : ''}`}
                  aria-pressed={autoMode}
                  onClick={() => setAutoMode((v) => !v)}
                >
                  {autoMode ? t.battle.autoShort : t.battle.manualShort}
                </button>

                <div
                  className={styles.speedGroup}
                  role="group"
                  aria-label={t.battle.speedLabel}
                >
                  {['1x', '2x', 'instant'].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      className={styles.speedBtn}
                      aria-pressed={speed === sp}
                      onClick={() => setSpeed(sp)}
                    >
                      {sp === 'instant'
                        ? t.battle.speedInstant
                        : sp.toUpperCase()}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className={`${styles.toolBtn} ${!isMuted ? styles.toolBtnActive : ''}`}
                  aria-pressed={!isMuted}
                  aria-label={t.battle.sfxAria}
                  onClick={handleToggleSfx}
                >
                  {t.battle.sfxShort}
                </button>

                <button
                  type="button"
                  className={styles.toolBtn}
                  disabled
                  aria-disabled="true"
                  aria-pressed={false}
                  aria-label={t.battle.musicComingSoon}
                  title={t.battle.musicComingSoon}
                  onClick={handleToggleMusic}
                >
                  {t.battle.musicShort}
                </button>

                <button
                  type="button"
                  className={styles.toolBtn}
                  onClick={handleNewSetup}
                >
                  {t.battle.newSetup}
                </button>
              </div>
            </div>

            <div className={styles.stage}>
              {intro && (
                <VsIntro
                  intro={intro}
                  speed={speed}
                  onSkip={() => finishIntro()}
                  t={t}
                />
              )}
              <div className={styles.stageLane}>
                {showSpecialBeam && (
                  <div
                    key={`beam-${activeBeat.nonce}`}
                    className={`${styles.specialBeamWrap} ${activeBeat.side === 'p1' ? styles.specialBeamP1 : styles.specialBeamP2}`}
                    style={{
                      '--vfx-color': beamColor.bg,
                      '--vfx-tint': beamColor.tint,
                    }}
                    aria-hidden="true"
                  >
                    <svg viewBox="0 0 120 40" className={styles.specialBeamSvg}>
                      <ellipse
                        cx="60"
                        cy="20"
                        rx="52"
                        ry="12"
                        fill="var(--vfx-color)"
                        opacity="0.35"
                      />
                      <ellipse
                        cx="68"
                        cy="20"
                        rx="36"
                        ry="7"
                        fill="var(--vfx-color)"
                      />
                      <ellipse cx="82" cy="20" rx="18" ry="4" fill="#ffffff" />
                    </svg>
                  </div>
                )}

                <div className={styles.oppRow}>
                  <CombatantHud
                    mon={p2Active}
                    pokemon={p2Side.pokemon}
                    isPlayer={false}
                    choiceLocked={false}
                    itemOpen={shownItemSide === 'p2'}
                    onItemInfo={handleItemInfo}
                    lang={lang}
                    t={t}
                  />
                  <BattleSprite
                    mon={p2Active}
                    back={false}
                    side="p2"
                    activeBeat={activeBeat}
                    instant={isInstant}
                    speed={speed}
                    lang={lang}
                    t={t}
                  />
                </div>

                <div className={styles.playerRow}>
                  <BattleSprite
                    mon={p1Active}
                    back={true}
                    side="p1"
                    activeBeat={activeBeat}
                    instant={isInstant}
                    speed={speed}
                    lang={lang}
                    t={t}
                  />
                  <CombatantHud
                    mon={p1Active}
                    pokemon={p1Side.pokemon}
                    isPlayer={true}
                    choiceLocked={Boolean(battleState.choiceLocked)}
                    itemOpen={shownItemSide === 'p1'}
                    onItemInfo={handleItemInfo}
                    lang={lang}
                    t={t}
                  />
                </div>
              </div>
            </div>

            {shownItem && !intro && (
              <div className={styles.itemInfoBar} aria-live="polite">
                <div className={styles.moveInfoHead}>
                  <strong className={styles.moveInfoName}>
                    <span
                      className={`${styles.sideTag} ${shownItemSide === 'p1' ? styles.sideTagYou : styles.sideTagFoe}`}
                    >
                      {shownItemSide === 'p1'
                        ? t.battle.sideYou
                        : t.battle.sideFoe}
                    </span>{' '}
                    {t.battle.heldItem}: {shownItem.name}
                  </strong>
                  {shownItemSide === 'p1' && battleState.choiceLocked && (
                    <span className={styles.moveInfoChips}>
                      <span
                        className={`${styles.moveInfoChip} ${styles.lockChip}`}
                      >
                        🔒 {t.battle.choiceLocked}
                      </span>
                    </span>
                  )}
                </div>
                <p className={styles.moveInfoDesc}>
                  {shownItem.shortDesc || '—'}
                </p>
              </div>
            )}

            {battleState.status === 'ended' && !intro && (
              <div
                className={`${styles.resultBanner} ${
                  battleState.winner === 'p1'
                    ? styles.resultWin
                    : battleState.winner === 'p2'
                      ? styles.resultLoss
                      : styles.resultDraw
                }`}
                role="status"
              >
                <TrainerSprite
                  slug={
                    (battleState.winner === 'p2'
                      ? trainerSide(selectedP2, false)
                      : trainerSide(selectedP1, true)
                    ).spriteSlug
                  }
                  alt={
                    (battleState.winner === 'p2'
                      ? trainerSide(selectedP2, false)
                      : trainerSide(selectedP1, true)
                    ).name
                  }
                  size={64}
                  className={styles.resultSprite}
                />
                <div className={styles.resultText}>
                  <strong className={styles.resultTitle}>
                    {battleState.winner === 'p1'
                      ? t.battle.victory
                      : battleState.winner === 'p2'
                        ? t.battle.defeat
                        : t.battle.draw}
                  </strong>
                  <p className={styles.resultSub}>
                    {battleState.winner === 'p1'
                      ? t.battle.victorySub.replace('{team}', p1Side.name)
                      : battleState.winner === 'p2'
                        ? t.battle.defeatSub.replace('{team}', p2Side.name)
                        : t.battle.drawSub}
                  </p>
                </div>
                {battleState.winner === 'p1' && lastBadgeEvent && (
                  <div className={styles.badgeAward}>
                    <BadgeIcon trainerId={lastBadgeEvent.trainerId} size={36} />
                    <span className={styles.badgeAwardText}>
                      {lastBadgeEvent.isNew
                        ? t.battle.trainerCard.badgeUnlocked.replace(
                            '{name}',
                            t.battle.trainerCard.badges[
                              lastBadgeEvent.trainerId
                            ],
                          )
                        : (lastBadgeEvent.wins === 1
                            ? t.battle.trainerCard.badgeRepeatOne
                            : t.battle.trainerCard.badgeRepeat
                          )
                            .replace(
                              '{name}',
                              t.battle.trainerCard.badges[
                                lastBadgeEvent.trainerId
                              ],
                            )
                            .replace('{count}', String(lastBadgeEvent.wins))}
                    </span>
                    <button
                      type="button"
                      className={styles.toolBtn}
                      onClick={() =>
                        setCardOpen({ badgeId: lastBadgeEvent.trainerId })
                      }
                    >
                      {t.battle.trainerCard.viewBadgeCase}
                    </button>
                  </div>
                )}
                <div className={styles.resultActions}>
                  <button
                    type="button"
                    className={styles.rematchBtn}
                    onClick={startBattle}
                  >
                    {t.battle.rematch}
                  </button>
                  <button
                    type="button"
                    className={styles.toolBtn}
                    onClick={handleNewSetup}
                  >
                    {t.battle.newSetup}
                  </button>
                </div>
              </div>
            )}

            <div
              className={styles.lowerGrid}
              style={
                battleState.status === 'ended'
                  ? { gridTemplateColumns: '1fr' }
                  : undefined
              }
            >
              {battleState.status !== 'ended' && (
                <div className={styles.actionPanel}>
                  {battleState.status === 'running' && autoMode ? (
                    <div className={styles.autoPanel}>
                      <p className={styles.autoLabel}>{t.battle.autoRunning}</p>
                      <button
                        type="button"
                        className={styles.toolBtn}
                        onClick={() => setAutoMode(false)}
                      >
                        {t.battle.switchToManual}
                      </button>
                    </div>
                  ) : battleState.status === 'running' &&
                    battleState.waitingForPlayer ? (
                    <>
                      {!isForceSwitch && activeReq?.moves && (
                        <div className={styles.movesSection}>
                          <div className={styles.sectionHead}>
                            <span className={styles.fieldLabel}>
                              {t.battle.yourMove}
                            </span>
                            {hasGimmick && (
                              <button
                                type="button"
                                className={`${styles.gimmickBtn} ${gimmickOn ? styles.gimmickActive : ''}`}
                                aria-pressed={gimmickOn}
                                onClick={() => setGimmickOn((v) => !v)}
                              >
                                ✦{' '}
                                {canMega
                                  ? t.battle.megaToggle
                                  : canUltra
                                    ? t.battle.ultraToggle
                                    : t.battle.gmaxToggle}
                              </button>
                            )}
                          </div>
                          <div className={styles.moveGrid}>
                            {activeReq.moves.map((m, idx) => {
                              const c =
                                TYPE_COLORS[m.type] ?? FALLBACK_TYPE_COLOR
                              const catLabel =
                                m.category === 'Physical'
                                  ? t.battle.catPhysical
                                  : m.category === 'Special'
                                    ? t.battle.catSpecial
                                    : t.battle.catStatus
                              const isInspected = activeInspectedIdx === idx
                              return (
                                <button
                                  key={`${m.id}-${idx}`}
                                  type="button"
                                  className={`${styles.moveBtn} ${isInspected ? styles.moveBtnInspected : ''}`}
                                  style={{
                                    background: c.tint,
                                    borderColor: c.border,
                                  }}
                                  disabled={Boolean(m.disabled)}
                                  onMouseEnter={() =>
                                    setInspectedMove({ requestId, idx })
                                  }
                                  onFocus={() =>
                                    setInspectedMove({ requestId, idx })
                                  }
                                  onClick={() => handleMove(idx)}
                                >
                                  <span className={styles.moveName}>
                                    {m.move}
                                  </span>
                                  <span className={styles.moveMeta}>
                                    <span
                                      className={styles.moveType}
                                      style={{
                                        background: c.bg,
                                        color: c.text,
                                      }}
                                    >
                                      {t.types[m.type] || m.type}
                                    </span>
                                    <span className={styles.moveStats}>
                                      {catLabel}
                                      {m.basePower ? ` ${m.basePower}` : ''}
                                    </span>
                                    {m.pp !== undefined && (
                                      <span className={styles.movePp}>
                                        {t.battle.pp} {m.pp}/{m.maxpp}
                                      </span>
                                    )}
                                  </span>
                                </button>
                              )
                            })}
                          </div>

                          <div
                            className={styles.moveInfoBar}
                            aria-live="polite"
                          >
                            {inspectedMoveData ? (
                              <>
                                <div className={styles.moveInfoHead}>
                                  <strong className={styles.moveInfoName}>
                                    {inspectedMoveData.move}
                                  </strong>
                                  <span className={styles.moveInfoChips}>
                                    {inspectedMoveData.basePower > 0 && (
                                      <span className={styles.moveInfoChip}>
                                        {t.battle.powerShort}{' '}
                                        {inspectedMoveData.basePower}
                                      </span>
                                    )}
                                    <span className={styles.moveInfoChip}>
                                      {t.battle.accuracyShort}{' '}
                                      {inspectedMoveData.accuracy === true
                                        ? '—'
                                        : `${inspectedMoveData.accuracy}%`}
                                    </span>
                                    {inspectedMoveData.priority !== 0 && (
                                      <span className={styles.moveInfoChip}>
                                        {t.battle.priorityShort}{' '}
                                        {inspectedMoveData.priority > 0
                                          ? `+${inspectedMoveData.priority}`
                                          : inspectedMoveData.priority}
                                      </span>
                                    )}
                                  </span>
                                </div>
                                <p className={styles.moveInfoDesc}>
                                  {inspectedMoveData.shortDesc || '—'}
                                </p>
                              </>
                            ) : (
                              <p className={styles.moveInfoIdle}>
                                {t.battle.moveInfoIdle}
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {(!activeReq?.trapped || isForceSwitch) &&
                        p1Side.pokemon.length > 1 && (
                          <div className={styles.switchSection}>
                            <span
                              className={
                                isForceSwitch
                                  ? styles.forceSwitchPrompt
                                  : styles.fieldLabel
                              }
                            >
                              {isForceSwitch
                                ? t.battle.forceSwitchPrompt
                                : t.battle.switchLabel}
                            </span>
                            <div className={styles.switchStrip}>
                              {p1Side.pokemon.map((mon, idx) => {
                                const monName = getLocalizedSpeciesName(
                                  mon.dexNum,
                                  mon.speciesName,
                                  lang,
                                )
                                const disabled = mon.active || mon.fainted
                                return (
                                  <button
                                    key={mon.uid}
                                    type="button"
                                    className={styles.switchBtn}
                                    disabled={disabled}
                                    onClick={() => handleSwitch(idx)}
                                  >
                                    <img
                                      src={
                                        mon.spriteSlug
                                          ? showdownSpriteUrl(
                                              mon.spriteSlug,
                                              false,
                                            )
                                          : frontSpriteUrl(
                                              mon.spriteId || mon.dexNum,
                                            )
                                      }
                                      alt=""
                                      width="32"
                                      height="32"
                                      onError={(e) => {
                                        e.currentTarget.onerror = null
                                        e.currentTarget.src = frontSpriteUrl(
                                          mon.dexNum,
                                        )
                                      }}
                                    />
                                    <span className={styles.switchInfo}>
                                      <span className={styles.switchName}>
                                        {monName}
                                      </span>
                                      <span className={styles.miniHpTrack}>
                                        <span
                                          className={`${styles.hpFill} ${hpColorClass(mon.hpPct)}`}
                                          style={{ width: `${mon.hpPct}%` }}
                                        />
                                      </span>
                                    </span>
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        )}
                    </>
                  ) : (
                    <p className={styles.autoLabel}>…</p>
                  )}
                </div>
              )}

              <div className={styles.logPanel} aria-live="polite">
                <div className={styles.logHead}>{t.battle.logTitle}</div>
                <ol className={styles.logList}>
                  {battleState.log.length === 0 ? (
                    <li className={styles.logMuted}>{t.battle.logEmpty}</li>
                  ) : (
                    battleState.log.map((entry) => (
                      <li
                        key={entry.id}
                        className={`${styles.logItem} ${styles[`log_${entry.kind}`] || ''}`}
                      >
                        {formatLogEntry(entry, lang, t)}
                      </li>
                    ))
                  )}
                  <li ref={logEndRef} aria-hidden="true" />
                </ol>
              </div>
            </div>
          </div>
        )}
      </section>
      {cardOpen && (
        <TrainerCardDialog
          card={trainerCard}
          avatar={avatar}
          lang={lang}
          t={t}
          initialBadgeId={cardOpen.badgeId}
          onSaveName={(name) => setTrainerCard((c) => saveTrainerName(c, name))}
          onReset={() => setTrainerCard((c) => resetTrainerCard(c))}
          onClose={() => setCardOpen(null)}
        />
      )}
    </main>
  )
}
