import {
  STARTER_TEAMS,
  getLocalizedSpeciesName,
} from '../services/battlePresets'
import { TRAINER_GROUPS } from '../services/battleTrainers'
import { BADGE_META, countBadges } from '../services/trainerCard'
import { BATTLE_ARENAS, getArenaName } from '../utils/battleArenas'
import { BadgeIcon } from './BadgeIcon'
import { PreviewSprite } from './BattleArenaSprites'
import { TrainerSprite } from './TrainerSprite'
import styles from './BattleArena.module.css'

const BADGE_TOTAL = Object.keys(BADGE_META).length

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

// One side of the setup screen; P1 lists saved teams first, P2 starter teams first
function TeamPicker({ side, picker, savedTeams, defeated, format, lang, t }) {
  const isPlayer = side === 'p1'
  const { team, random } = picker
  const savedGroup = savedTeams.length > 0 && (
    <optgroup
      label={
        isPlayer ? t.battle.savedTeamsGroupBadges : t.battle.savedTeamsGroup
      }
    >
      {savedTeams.map((tm) => (
        <option key={tm.id} value={tm.id}>
          {tm.name} ({tm.members.length})
        </option>
      ))}
    </optgroup>
  )
  const starterGroup = (
    <optgroup
      label={
        isPlayer
          ? t.battle.starterTeamsGroupPractice
          : t.battle.starterTeamsGroup
      }
    >
      {STARTER_TEAMS.map((preset) => (
        <option key={preset.id} value={preset.id}>
          {preset.names[lang] || preset.names.en}
        </option>
      ))}
    </optgroup>
  )

  return (
    <div className={styles.teamPicker}>
      <label htmlFor={`battle-${side}-team`} className={styles.fieldLabel}>
        {isPlayer ? t.battle.playerTeam : t.battle.opponentTeam}
      </label>
      <select
        id={`battle-${side}-team`}
        value={random ? `random:${side}` : picker.teamId}
        onChange={(e) => picker.onSelect(e.target.value)}
      >
        {random && <option value={`random:${side}`}>{team.displayName}</option>}
        {isPlayer ? savedGroup : starterGroup}
        {isPlayer ? starterGroup : savedGroup}
        <TrainerOptions lang={lang} t={t} defeated={defeated} />
      </select>
      <TrainerBadge
        side={picker.trainer}
        badgeId={picker.badgeId}
        badgeLabel={picker.badgeLabel}
      />
      <RandomizePanel
        side={side.toUpperCase()}
        current={random}
        busy={picker.busy}
        onRoll={picker.onRoll}
        t={t}
      />
      {!team?.trainer && (
        <AvatarToggle
          label={isPlayer ? t.battle.trainerLabel : t.battle.rivalLabel}
          value={picker.avatar}
          onChange={picker.onAvatar}
          t={t}
        />
      )}
      <TeamPreviewStrip
        team={team}
        format={format}
        selectedIndex={picker.fighterIndex}
        onSelectFighter={picker.onSelectFighter}
        lang={lang}
        t={t}
      />
    </div>
  )
}

export function BattleArenaSetup({
  p1,
  p2,
  savedTeams,
  trainerCard,
  onOpenCard,
  format,
  setFormat,
  autoMode,
  setAutoMode,
  loadingSim,
  onStart,
  arenaSelection,
  setArenaSelection,
  activeArena,
  lang,
  t,
}) {
  return (
    <div className={styles.setup}>
      <div className={styles.setupHeadRow}>
        <h2 className={styles.setupHeading}>{t.battle.setupTitle}</h2>
        <button
          type="button"
          className={styles.trainerCardBtn}
          onClick={onOpenCard}
        >
          <BadgeIcon trainerId="red" size={20} />
          <span>{t.battle.trainerCard.button}</span>
          <span className={styles.trainerCardCount}>
            {countBadges(trainerCard)} / {BADGE_TOTAL}
          </span>
        </button>
      </div>

      <div className={styles.setupGrid}>
        <TeamPicker
          side="p1"
          picker={p1}
          savedTeams={savedTeams}
          format={format}
          lang={lang}
          t={t}
        />
        <TeamPicker
          side="p2"
          picker={p2}
          savedTeams={savedTeams}
          defeated={trainerCard.defeated}
          format={format}
          lang={lang}
          t={t}
        />
      </div>

      <div className={styles.optionRow}>
        <div className={styles.optionGroup}>
          <span className={styles.fieldLabel}>{t.battle.formatLabel}</span>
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
          <span className={styles.fieldLabel}>{t.battle.controlLabel}</span>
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
        {/* Arena: Auto follows the opponent trainer, otherwise a fixed backdrop */}
        <div className={`${styles.optionGroup} ${styles.arenaOption}`}>
          <label htmlFor="battle-arena" className={styles.fieldLabel}>
            {t.battle.arenaLabel}
          </label>
          <select
            id="battle-arena"
            className={styles.arenaSelect}
            value={arenaSelection}
            onChange={(e) => setArenaSelection(e.target.value)}
          >
            <option value="auto">{t.battle.arenaAuto}</option>
            {BATTLE_ARENAS.map((arena) => (
              <option key={arena.id} value={arena.id}>
                {arena.names[lang] || arena.names.en}
              </option>
            ))}
          </select>
          <span
            className={`${styles.arenaHint}${arenaSelection === 'auto' ? '' : ` ${styles.arenaHintHidden}`}`}
            data-active-arena={activeArena}
            aria-hidden={arenaSelection !== 'auto'}
          >
            {t.battle.arenaActive}: {getArenaName(activeArena, lang)}
          </span>
        </div>
      </div>

      {/* Start button with the badge rule note beside it, so both team cards line up */}
      <div className={styles.startRow}>
        <button
          type="button"
          className={styles.startBtn}
          disabled={loadingSim}
          onClick={onStart}
        >
          {loadingSim ? t.battle.loadingEngine : t.battle.startBattle}
        </button>
        <p className={styles.badgeRuleNote}>{t.battle.badgeRuleNote}</p>
      </div>
    </div>
  )
}
