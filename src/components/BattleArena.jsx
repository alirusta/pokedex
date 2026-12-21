import { useEffect, useMemo, useRef, useState } from 'react'
import { useBezelLight } from '../hooks/useBezelLight'
import { BattleSession, loadSim } from '../services/battleEngine'
import {
  STARTER_TEAMS,
  backSpriteUrl,
  frontSpriteUrl,
  getLocalizedSpeciesName,
} from '../services/battlePresets'
import { RotomChassisTop } from './RotomHardware'
import { TypeIcon } from './TypeIcon'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import hw from './RotomHardware.module.css'
import styles from './BattleArena.module.css'

const SPEED_MS = { '1x': 700, '2x': 260, instant: 0 }

function hpColorClass(pct) {
  if (pct > 50) return styles.hpHigh
  if (pct > 20) return styles.hpMid
  return styles.hpLow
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

function TeamPreviewStrip({ team, format, lang }) {
  if (!team) return null
  const shown = team.members.slice(0, format === '1v1' ? 1 : 6)
  return (
    <ul className={styles.previewList}>
      {shown.map((m) => {
        const label = getLocalizedSpeciesName(m.speciesId, m.slug, lang)
        const id = m.spriteId || m.speciesId
        return (
          <li key={m.uid} className={styles.previewMon} title={label}>
            <img
              src={frontSpriteUrl(id)}
              alt={label}
              width="40"
              height="40"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.onerror = null
                e.currentTarget.src = frontSpriteUrl(m.speciesId)
              }}
            />
          </li>
        )
      })}
    </ul>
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

function CombatantHud({ mon, pokemon, isPlayer, lang, t }) {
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
        <strong className={styles.monName}>{displayName}</strong>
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

function BattleSprite({ mon, back, hitNonce, lang }) {
  const [useFallback, setUseFallback] = useState(false)
  const [prevKey, setPrevKey] = useState(`${mon?.spriteId}-${back}`)
  const key = `${mon?.spriteId}-${back}`
  if (key !== prevKey) {
    setPrevKey(key)
    setUseFallback(false)
  }

  if (!mon) return null
  const name = getLocalizedSpeciesName(mon.dexNum, mon.speciesName, lang)
  const src =
    back && !useFallback
      ? backSpriteUrl(mon.spriteId || mon.dexNum)
      : frontSpriteUrl(mon.spriteId || mon.dexNum)

  return (
    <div
      key={`${mon.uid}-${hitNonce}`}
      className={`${styles.spriteWrap} ${hitNonce ? styles.hitFlash : ''} ${mon.fainted ? styles.fainted : ''}`}
    >
      <div className={styles.groundPad} aria-hidden="true" />
      <img
        src={src}
        alt={name}
        className={styles.spriteImg}
        width="112"
        height="112"
        onError={(e) => {
          if (back && !useFallback) {
            setUseFallback(true)
          } else if (mon.spriteId !== mon.dexNum) {
            e.currentTarget.onerror = null
            e.currentTarget.src = frontSpriteUrl(mon.dexNum)
          }
        }}
      />
    </div>
  )
}

export default function BattleArena({ t, lang, teams, onReset }) {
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
    return map
  }, [usableSavedTeams, lang])

  const defaultP1Id = usableSavedTeams[0]?.id ?? STARTER_TEAMS[0].id
  const defaultP2Id = STARTER_TEAMS[1].id

  const [p1Id, setP1Id] = useState(defaultP1Id)
  const [p2Id, setP2Id] = useState(defaultP2Id)
  const [format, setFormat] = useState('6v6')
  const [autoMode, setAutoMode] = useState(false)
  const [speed, setSpeed] = useState('1x')
  const [loadingSim, setLoadingSim] = useState(false)
  const [battleState, setBattleState] = useState(null)
  const [gimmickOn, setGimmickOn] = useState(false)

  const sessionRef = useRef(null)
  const logEndRef = useRef(null)
  const mountedRef = useRef(true)
  const startTokenRef = useRef(0)

  const resolvedP1Id = allTeamMap.has(p1Id) ? p1Id : defaultP1Id
  const resolvedP2Id = allTeamMap.has(p2Id) ? p2Id : defaultP2Id
  const selectedP1 = allTeamMap.get(resolvedP1Id)
  const selectedP2 = allTeamMap.get(resolvedP2Id)

  // Clean up battle stream on unmount
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      startTokenRef.current += 1
      sessionRef.current?.destroy()
      sessionRef.current = null
    }
  }, [])

  // Auto-scroll battle log to newest line
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ block: 'nearest' })
  }, [battleState?.log?.length])

  const battleStatus = battleState?.status
  const waitingForPlayer = battleState?.waitingForPlayer
  const requestId = battleState?.requestId ?? 0

  // Auto-Battle driver: whenever autoMode is ON and p1 is waiting, schedule AI choice
  useEffect(() => {
    if (!autoMode || battleStatus !== 'running' || !waitingForPlayer) {
      return
    }
    const delay = SPEED_MS[speed] ?? 700
    const timer = setTimeout(() => {
      sessionRef.current?.chooseAiForP1()
    }, delay)
    return () => clearTimeout(timer)
  }, [autoMode, speed, battleStatus, waitingForPlayer, requestId])

  async function startBattle() {
    if (!selectedP1 || !selectedP2) return
    const token = ++startTokenRef.current
    sessionRef.current?.destroy()
    sessionRef.current = null
    setGimmickOn(false)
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
        onStateChange: (snapshot) => setBattleState(snapshot),
      })
      sessionRef.current = session
      session.start()
    } finally {
      if (mountedRef.current && token === startTokenRef.current) {
        setLoadingSim(false)
      }
    }
  }

  function handleNewSetup() {
    startTokenRef.current += 1
    sessionRef.current?.destroy()
    sessionRef.current = null
    setBattleState(null)
    setGimmickOn(false)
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
    sessionRef.current?.chooseP1(`move ${index + 1}${suffix}`)
  }

  function handleSwitch(index) {
    setGimmickOn(false)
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

  const p1HitNonce =
    battleState?.lastHit?.side === 'p1' ? battleState.lastHit.nonce : 0
  const p2HitNonce =
    battleState?.lastHit?.side === 'p2' ? battleState.lastHit.nonce : 0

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
        {!battleState ? (
          <div className={styles.setup}>
            <h2 className={styles.setupHeading}>{t.battle.setupTitle}</h2>

            <div className={styles.setupGrid}>
              <div className={styles.teamPicker}>
                <label htmlFor="battle-p1-team" className={styles.fieldLabel}>
                  {t.battle.playerTeam}
                </label>
                <select
                  id="battle-p1-team"
                  value={resolvedP1Id}
                  onChange={(e) => setP1Id(e.target.value)}
                >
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
                </select>
                <TeamPreviewStrip
                  team={selectedP1}
                  format={format}
                  lang={lang}
                />
              </div>

              <div className={styles.teamPicker}>
                <label htmlFor="battle-p2-team" className={styles.fieldLabel}>
                  {t.battle.opponentTeam}
                </label>
                <select
                  id="battle-p2-team"
                  value={resolvedP2Id}
                  onChange={(e) => setP2Id(e.target.value)}
                >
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
                </select>
                <TeamPreviewStrip
                  team={selectedP2}
                  format={format}
                  lang={lang}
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

                {autoMode && (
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
                )}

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
              <div className={styles.oppRow}>
                <CombatantHud
                  mon={p2Active}
                  pokemon={p2Side.pokemon}
                  isPlayer={false}
                  lang={lang}
                  t={t}
                />
                <BattleSprite
                  mon={p2Active}
                  back={false}
                  hitNonce={p2HitNonce}
                  lang={lang}
                />
              </div>

              <div className={styles.playerRow}>
                <BattleSprite
                  mon={p1Active}
                  back={true}
                  hitNonce={p1HitNonce}
                  lang={lang}
                />
                <CombatantHud
                  mon={p1Active}
                  pokemon={p1Side.pokemon}
                  isPlayer={true}
                  lang={lang}
                  t={t}
                />
              </div>
            </div>

            {battleState.status === 'ended' && (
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
                <div>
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
                              return (
                                <button
                                  key={`${m.id}-${idx}`}
                                  type="button"
                                  className={styles.moveBtn}
                                  disabled={Boolean(m.disabled)}
                                  style={{
                                    background: c.tint,
                                    borderColor: c.border,
                                  }}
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
                        </div>
                      )}

                      {(!activeReq?.trapped || isForceSwitch) &&
                        p1Side.pokemon.length > 1 && (
                          <div className={styles.switchSection}>
                            <span className={styles.fieldLabel}>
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
                                      src={frontSpriteUrl(
                                        mon.spriteId || mon.dexNum,
                                      )}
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
    </main>
  )
}
