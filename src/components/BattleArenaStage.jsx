import { getLocalizedSpeciesName } from '../services/battlePresets'
import { BattleSprite } from './BattleArenaSprites'
import { getArenaName, isDarkArena } from '../utils/battleArenas'
import { BattleArenaBackdrop } from './BattleArenaBackdrop'
import { BattleWeather } from './BattleWeather'
import { hpColorClass } from './battleArenaHp'
import { TrainerSprite } from './TrainerSprite'
import { TypeIcon } from './TypeIcon'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import styles from './BattleArena.module.css'

// VS intro overlay; click/tap, Enter/Space or Escape skips it
export function VsIntro({ intro, speed, onSkip, t }) {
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
  side,
  activeBeat,
  instant,
  speed,
  trickRoom,
}) {
  if (!mon) return null
  // Mirrors the sprite: hidden while recalled or waiting for its own Pokéball to open
  const beat = !instant ? activeBeat : null
  const sendingOut = beat?.type === 'switch' && beat.side === side
  const recalling = beat?.type === 'recall' && beat.side === side
  const hudState = mon.recalled
    ? styles.hudHidden
    : sendingOut
      ? styles.hudSendOut
      : recalling
        ? styles.hudRecall
        : ''
  const displayName = getLocalizedSpeciesName(mon.dexNum, mon.speciesName, lang)
  const statusCode = mon.status?.toLowerCase()
  const statusLabel = statusCode
    ? t.battle.status[statusCode] || statusCode.toUpperCase()
    : null
  const dynamaxLabel = mon.dynamax
    ? (mon.dynamaxTurns === 1
        ? t.battle.dynamaxBadgeOne
        : t.battle.dynamaxBadge
      ).replace('{n}', mon.dynamaxTurns)
    : ''

  return (
    <div
      className={`${styles.hudCard} ${isPlayer ? styles.hudPlayer : styles.hudOpp} ${hudState}`}
      style={{ '--anim-scale': speed === '2x' ? 0.5 : 1 }}
      aria-hidden={mon.recalled ? true : undefined}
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
        {mon.dynamax && !mon.fainted && (
          <span
            className={styles.dynamaxPill}
            role="img"
            aria-label={dynamaxLabel}
            title={dynamaxLabel}
          >
            {t.battle.dynamaxBadgeShort.replace('{n}', mon.dynamaxTurns)}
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
        {mon.speed != null && (
          <span
            className={styles.speedStat}
            title={trickRoom ? t.battle.trickRoomHint : t.battle.statSpeTitle}
          >
            {t.battle.statSpeShort} {mon.speed}
            {trickRoom && (
              <span role="img" aria-label={t.battle.trickRoomHint}>
                {' '}
                ⇅
              </span>
            )}
          </span>
        )}
        <span className={styles.hpText}>
          {isPlayer && mon.maxHp > 100
            ? `${mon.hp}/${mon.maxHp} (${mon.hpPct}%)`
            : `${mon.hpPct}%`}
        </span>
      </div>
    </div>
  )
}

// Toolbar, battlefield and the held-item info bar of a running battle
export function BattleArenaStage({
  battleState,
  intro,
  onSkipIntro,
  speed,
  setSpeed,
  autoMode,
  setAutoMode,
  isMuted,
  onToggleSfx,
  onNewSetup,
  arena,
  itemPinned,
  onItemInfo,
  lang,
  t,
}) {
  // Music is disabled for now; keep the handler inert so nothing can start playback
  function handleToggleMusic() {}

  const p1Side = battleState.sides?.p1
  const p2Side = battleState.sides?.p2
  const p1Active = p1Side?.pokemon[p1Side.activeIndex]
  const p2Active = p2Side?.pokemon[p2Side.activeIndex]
  const activeBeat = battleState.activeBeat ?? null
  const isInstant = speed === 'instant'
  const showSpecialBeam =
    !isInstant &&
    activeBeat?.type === 'move' &&
    activeBeat.category === 'Special' &&
    !activeBeat.isSelfTarget
  const beamColor = activeBeat?.moveType
    ? (TYPE_COLORS[activeBeat.moveType] ?? FALLBACK_TYPE_COLOR)
    : FALLBACK_TYPE_COLOR
  const shownItemSide = itemPinned
  const shownItemMon =
    shownItemSide === 'p1' ? p1Active : shownItemSide === 'p2' ? p2Active : null
  const shownItem = shownItemMon?.item ?? null

  return (
    <>
      <div className={styles.toolbar}>
        <span className={styles.turnBadge}>
          {t.battle.turn} {Math.max(1, battleState.turn)}
        </span>
        {/* Subtle label naming the stage, kept out of the battlefield itself */}
        <span
          className={styles.arenaPill}
          title={`${t.battle.arenaActive}: ${getArenaName(arena, lang)}`}
        >
          <span className="sr-only">{t.battle.arenaActive}: </span>
          {getArenaName(arena, lang)}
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
                {sp === 'instant' ? t.battle.speedInstant : sp.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`${styles.toolBtn} ${!isMuted ? styles.toolBtnActive : ''}`}
            aria-pressed={!isMuted}
            aria-label={t.battle.sfxAria}
            onClick={onToggleSfx}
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

          <button type="button" className={styles.toolBtn} onClick={onNewSetup}>
            {t.battle.newSetup}
          </button>
        </div>
      </div>

      <div
        className={`${styles.stage} ${isDarkArena(arena) ? styles.stageDark : ''}`}
        data-arena={arena}
      >
        <BattleArenaBackdrop arena={arena} />
        {intro && (
          <VsIntro intro={intro} speed={speed} onSkip={onSkipIntro} t={t} />
        )}
        {!intro && battleState.status !== 'ended' && (
          <BattleWeather
            weather={battleState.weather}
            burstId={battleState.weatherBurstId}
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
              onItemInfo={onItemInfo}
              lang={lang}
              t={t}
              side="p2"
              activeBeat={activeBeat}
              instant={isInstant}
              speed={speed}
              trickRoom={battleState.trickRoom}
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
              onItemInfo={onItemInfo}
              lang={lang}
              t={t}
              side="p1"
              activeBeat={activeBeat}
              instant={isInstant}
              speed={speed}
              trickRoom={battleState.trickRoom}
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
                {shownItemSide === 'p1' ? t.battle.sideYou : t.battle.sideFoe}
              </span>{' '}
              {t.battle.heldItem}: {shownItem.name}
            </strong>
            {shownItemSide === 'p1' && battleState.choiceLocked && (
              <span className={styles.moveInfoChips}>
                <span className={`${styles.moveInfoChip} ${styles.lockChip}`}>
                  🔒 {t.battle.choiceLocked}
                </span>
              </span>
            )}
          </div>
          <p className={styles.moveInfoDesc}>{shownItem.shortDesc || '—'}</p>
        </div>
      )}
    </>
  )
}
