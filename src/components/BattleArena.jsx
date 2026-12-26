import { useEffect, useMemo, useRef, useState } from 'react'
import { useBezelLight } from '../hooks/useBezelLight'
import { BattleSession, loadSim } from '../services/battleEngine'
import { STARTER_TEAMS } from '../services/battlePresets'
import { TRAINER_GROUPS } from '../services/battleTrainers'
import {
  playBattleBeatCue,
  playSfx,
  stopBattleSfx,
  unlockBattleAudio,
} from '../services/battleAudio'
import { setMusicEnabled, stopBattleMusic } from '../services/battleMusic'
import { LEGACY_KEYS, STORAGE_KEYS, readStorage } from '../services/storageKeys'
import {
  AVATAR_SPRITES,
  BADGE_META,
  loadTrainerCard,
  recordBattleResult,
  resetTrainerCard,
  saveTrainerName,
} from '../services/trainerCard'
import { BadgeIcon } from './BadgeIcon'
import { isDarkArena, resolveBattleArena } from '../utils/battleArenas'
import { BattleArenaBackdrop } from './BattleArenaBackdrop'
import { BattleArenaControls } from './BattleArenaControls'
import { BattleArenaSetup } from './BattleArenaSetup'
import { BattleArenaStage, VsIntro } from './BattleArenaStage'
import { TrainerSprite } from './TrainerSprite'
import { TrainerCardDialog } from './TrainerCardDialog'
import { RotomChassisTop } from './RotomHardware'
import hw from './RotomHardware.module.css'
import styles from './BattleArena.module.css'

// Short pause between completed turn playback and next Auto-Battle AI decision
const AUTO_DELAY_MS = { '1x': 260, '2x': 120, instant: 0 }

const INTRO_MS = 1000

export default function BattleArena({
  t,
  lang,
  teams,
  onReset,
  isMuted = false,
  onToggleMute,
  isActive = true,
  profile,
  backup,
}) {
  const { trainerCard, setTrainerCard, avatars } = profile
  const avatar = avatars.p1
  const p2Avatar = avatars.p2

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
  // 'auto' follows the opponent trainer's lore arena; any arena id overrides it
  const [arenaSelection, setArenaSelection] = useState('auto')
  const [autoMode, setAutoMode] = useState(false)
  const [speed, setSpeed] = useState('1x')
  const [loadingSim, setLoadingSim] = useState(false)
  const [battleState, setBattleState] = useState(null)
  const [gimmickOn, setGimmickOn] = useState(false)
  const [inspectedMove, setInspectedMove] = useState(null)
  const [intro, setIntro] = useState(null)
  const [randomP1, setRandomP1] = useState(null)
  const [randomP2, setRandomP2] = useState(null)
  const [randomBusy, setRandomBusy] = useState({ p1: false, p2: false })
  // Held-item info: hover/focus wins over a tapped pill
  const [itemPinned, setItemPinned] = useState(null)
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

  // Backdrop for this battle: the manual pick, otherwise the P2 trainer's arena
  const activeArena = resolveBattleArena(
    arenaSelection,
    !randomP2 && selectedP2?.trainer ? selectedP2.id : null,
  )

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
    // Nothing reads the saved music choice right now; this only carries it over to the new key
    readStorage(STORAGE_KEYS.battleMusic, LEGACY_KEYS.battleMusic)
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
      awardBadge: meta.awardBadge,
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
      // Only the player's own Team Lab teams can earn badges
      awardBadge:
        !randomP1 && usableSavedTeams.some((tm) => tm.id === resolvedP1Id),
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
    unlockBattleAudio()
    onToggleMute?.()
  }

  function handleMove(index) {
    // Move taps are gestures too, so an interrupted iOS context can recover
    unlockBattleAudio()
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
    unlockBattleAudio()
    setGimmickOn(false)
    setInspectedMove(null)
    sessionRef.current?.chooseP1(`switch ${index + 1}`)
  }

  function handleItemInfo(side) {
    setItemPinned((prev) => (prev === side ? null : side))
  }

  // Everything one setup column needs for its side
  function pickerProps(side) {
    const isPlayer = side === 'p1'
    const team = isPlayer ? selectedP1 : selectedP2
    const setRandom = isPlayer ? setRandomP1 : setRandomP2
    const setTeamId = isPlayer ? setP1Id : setP2Id
    const setFighter = isPlayer ? setP1FighterIndex : setP2FighterIndex
    return {
      team,
      teamId: isPlayer ? resolvedP1Id : resolvedP2Id,
      random: isPlayer ? randomP1 : randomP2,
      onSelect: (id) => {
        setRandom(null)
        setTeamId(id)
        setFighter(0)
      },
      trainer: trainerSide(team, isPlayer),
      badgeId: earnedBadgeId(team),
      badgeLabel: earnedBadgeLabel(team),
      busy: randomBusy[side],
      onRoll: (mode) => rollRandom(side, mode),
      avatar: isPlayer ? avatar : p2Avatar,
      onAvatar: (g) => profile.setAvatar(side, g),
      fighterIndex: isPlayer ? p1FighterIndex : p2FighterIndex,
      onSelectFighter: setFighter,
    }
  }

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
            <div
              className={`${styles.stage} ${styles.stageIntro} ${isDarkArena(activeArena) ? styles.stageDark : ''}`}
              data-arena={activeArena}
            >
              <BattleArenaBackdrop arena={activeArena} />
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
          <BattleArenaSetup
            p1={pickerProps('p1')}
            p2={pickerProps('p2')}
            savedTeams={usableSavedTeams}
            trainerCard={trainerCard}
            onOpenCard={() => setCardOpen({ badgeId: null })}
            format={format}
            setFormat={setFormat}
            autoMode={autoMode}
            setAutoMode={setAutoMode}
            loadingSim={loadingSim}
            onStart={startBattle}
            arenaSelection={arenaSelection}
            setArenaSelection={setArenaSelection}
            activeArena={activeArena}
            lang={lang}
            t={t}
          />
        ) : (
          <div className={styles.arena}>
            <BattleArenaStage
              battleState={battleState}
              intro={intro}
              onSkipIntro={() => finishIntro()}
              speed={speed}
              setSpeed={setSpeed}
              autoMode={autoMode}
              setAutoMode={setAutoMode}
              isMuted={isMuted}
              onToggleSfx={handleToggleSfx}
              onNewSetup={handleNewSetup}
              arena={activeArena}
              itemPinned={itemPinned}
              onItemInfo={handleItemInfo}
              lang={lang}
              t={t}
            />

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
                      ? t.battle.victorySub.replace(
                          '{team}',
                          battleState.sides.p1.name,
                        )
                      : battleState.winner === 'p2'
                        ? t.battle.defeatSub.replace(
                            '{team}',
                            battleState.sides.p2.name,
                          )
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

            <BattleArenaControls
              battleState={battleState}
              autoMode={autoMode}
              setAutoMode={setAutoMode}
              gimmickOn={gimmickOn}
              setGimmickOn={setGimmickOn}
              inspectedMove={inspectedMove}
              setInspectedMove={setInspectedMove}
              onMove={handleMove}
              onSwitch={handleSwitch}
              logEndRef={logEndRef}
              lang={lang}
              t={t}
            />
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
          backup={backup}
          onClose={() => setCardOpen(null)}
        />
      )}
    </main>
  )
}
