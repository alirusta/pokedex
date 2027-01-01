import { getMegaButtonState } from '../services/battleForms'
import { getLocalizedSpeciesName } from '../services/battlePresets'
import { getMoveDisplayName } from '../services/nameSearch'
import { SwitchSprite } from './BattleArenaSprites'
import { hpColorClass } from './battleArenaHp'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import styles from './BattleArena.module.css'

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
    case 'dynamax':
    case 'dynamaxEnd':
      return L[entry.kind].replace('{species}', name)
    case 'faint':
      return L.faint.replace('{species}', name)
    case 'win':
      return L.win.replace('{name}', entry.name)
    case 'tie':
      return L.tie
    case 'weather':
      return L.weather?.[entry.weather]?.[entry.phase] ?? ''
    case 'weatherDamage':
      return (
        entry.weather === 'hail' ? L.weatherDamageHail : L.weatherDamageSand
      ).replace('{species}', name)
    case 'error':
      return entry.message
    default:
      return ''
  }
}

// Move / switch buttons plus the battle log
export function BattleArenaControls({
  battleState,
  autoMode,
  setAutoMode,
  gimmickOn,
  setGimmickOn,
  inspectedMove,
  setInspectedMove,
  onMove,
  onSwitch,
  logEndRef,
  lang,
  t,
}) {
  const p1Side = battleState.sides?.p1
  const req = battleState.request
  const activeReq = req?.active?.[0]
  const isForceSwitch = Boolean(req?.forceSwitch)
  const canMega = Boolean(activeReq?.canMegaEvo)
  const p1ActiveMon = p1Side?.pokemon[p1Side.activeIndex]
  // 'used' = greyed-out reminder that the one Mega Evolution is already spent
  const megaUsed =
    getMegaButtonState({
      canMegaEvo: canMega,
      p1UsedMega: Boolean(battleState.p1UsedMega),
      mon: p1ActiveMon,
      moves: activeReq?.moves,
    }) === 'used'
  const canUltra = Boolean(activeReq?.canUltraBurst)
  const canDynamax = Boolean(activeReq?.canDynamax)
  const hasGimmick = canMega || megaUsed || canUltra || canDynamax
  const requestId = battleState.requestId ?? 0
  // While Dynamaxed the buttons show the Max Moves the sim will actually use
  const maxMoves = activeReq?.maxMoves?.maxMoves
  const moves =
    p1ActiveMon?.dynamax && maxMoves
      ? activeReq.moves.map((m, i) => {
          const mm = maxMoves[i]
          if (!mm?.name) return m
          const slug = mm.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
          return {
            ...m,
            move: getMoveDisplayName(slug, lang, mm.name),
            type: mm.type,
            category: mm.category,
            basePower: mm.basePower,
            accuracy: mm.accuracy,
            priority: mm.priority,
            shortDesc: mm.shortDesc,
            disabled: Boolean(m.disabled || mm.disabled),
          }
        })
      : activeReq?.moves
  const activeInspectedIdx =
    inspectedMove?.requestId === requestId ? inspectedMove.idx : null
  // Desktop hover/focus preview; a pinned ⓘ description stays until unpinned or the turn ends
  const pinnedActive =
    inspectedMove?.requestId === requestId && Boolean(inspectedMove.pinned)
  function previewMove(idx) {
    if (!pinnedActive) setInspectedMove({ requestId, idx })
  }
  const inspectedMoveData =
    activeInspectedIdx !== null ? (moves?.[activeInspectedIdx] ?? null) : null
  const megaUsedInfoShown =
    megaUsed &&
    inspectedMove?.requestId === requestId &&
    Boolean(inspectedMove.megaUsed)
  // Hover / focus / tap on the greyed-out button explains the 1-per-battle rule
  function previewMegaUsed() {
    if (!pinnedActive) setInspectedMove({ requestId, megaUsed: true })
  }

  return (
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
              {!isForceSwitch && moves && (
                <div className={styles.movesSection}>
                  <div className={styles.sectionHead}>
                    <span className={styles.fieldLabel}>
                      {t.battle.yourMove}
                    </span>
                    {megaUsed && !canUltra && !canDynamax ? (
                      <button
                        type="button"
                        className={styles.gimmickBtn + ' ' + styles.gimmickUsed}
                        aria-disabled="true"
                        onMouseEnter={previewMegaUsed}
                        onFocus={previewMegaUsed}
                        onClick={previewMegaUsed}
                      >
                        ✦ {t.battle.megaToggle}
                      </button>
                    ) : (
                      hasGimmick && (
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
                      )
                    )}
                  </div>
                  <div className={styles.moveGrid}>
                    {moves.map((m, idx) => {
                      const c = TYPE_COLORS[m.type] ?? FALLBACK_TYPE_COLOR
                      const catLabel =
                        m.category === 'Physical'
                          ? t.battle.catPhysical
                          : m.category === 'Special'
                            ? t.battle.catSpecial
                            : t.battle.catStatus
                      const isInspected = activeInspectedIdx === idx
                      const isPinned =
                        isInspected && Boolean(inspectedMove?.pinned)
                      return (
                        // Move button + separate ⓘ button (siblings, so ⓘ never fires the move)
                        <div key={`${m.id}-${idx}`} className={styles.moveCard}>
                          <button
                            type="button"
                            className={`${styles.moveBtn} ${isInspected ? styles.moveBtnInspected : ''}`}
                            style={{
                              background: c.tint,
                              borderColor: c.border,
                            }}
                            disabled={Boolean(m.disabled)}
                            onMouseEnter={() => previewMove(idx)}
                            onFocus={() => previewMove(idx)}
                            onClick={() => onMove(idx)}
                          >
                            <span className={styles.moveName}>{m.move}</span>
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
                          <button
                            type="button"
                            className={`${styles.moveInfoBtn} ${isPinned ? styles.moveInfoBtnPinned : ''}`}
                            aria-pressed={isPinned}
                            aria-label={t.battle.moveInfoAria.replace(
                              '{move}',
                              m.move,
                            )}
                            title={t.battle.moveInfoAria.replace(
                              '{move}',
                              m.move,
                            )}
                            onClick={() =>
                              setInspectedMove(
                                isPinned
                                  ? null
                                  : { requestId, idx, pinned: true },
                              )
                            }
                          >
                            <span aria-hidden="true">ⓘ</span>
                          </button>
                        </div>
                      )
                    })}
                  </div>

                  <div className={styles.moveInfoBar} aria-live="polite">
                    {megaUsedInfoShown ? (
                      <p className={styles.moveInfoDesc}>{t.battle.megaUsed}</p>
                    ) : inspectedMoveData ? (
                      <>
                        <div className={styles.moveInfoHead}>
                          <strong className={styles.moveInfoName}>
                            {inspectedMoveData.move}
                          </strong>
                          <span className={styles.moveInfoChips}>
                            <span className={styles.moveInfoChip}>
                              {t.types[inspectedMoveData.type] ||
                                inspectedMoveData.type}
                            </span>
                            <span className={styles.moveInfoChip}>
                              {inspectedMoveData.category === 'Physical'
                                ? t.battle.catPhysical
                                : inspectedMoveData.category === 'Special'
                                  ? t.battle.catSpecial
                                  : t.battle.catStatus}
                            </span>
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
                        {/* Desktop hint omits ⓘ, which is hidden for mouse users */}
                        <span className={styles.moveInfoIdleHover}>
                          {t.battle.moveInfoIdleHover}
                        </span>
                        <span className={styles.moveInfoIdleTap}>
                          {t.battle.moveInfoIdle}
                        </span>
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
                            onClick={() => onSwitch(idx)}
                          >
                            <SwitchSprite mon={mon} />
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
  )
}
