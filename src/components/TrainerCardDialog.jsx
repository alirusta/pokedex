import { useEffect, useRef, useState } from 'react'
import {
  AVATAR_SPRITES,
  ICONIC_TRAINERS,
  trainerSpriteUrl,
} from '../services/battleTrainers'
import {
  BADGE_GROUP_ORDER,
  BADGE_META,
  MAX_TRAINER_NAME,
  countBadges,
  getRankKey,
} from '../services/trainerCard'
import { BadgeIcon } from './BadgeIcon'
import styles from './TrainerCardDialog.module.css'

const TOTAL_BADGES = Object.keys(BADGE_META).length
const TRAINERS = new Map(
  ICONIC_TRAINERS.map((tr) => [tr.id.replace('trainer:', ''), tr]),
)

const GROUP_LABEL_KEYS = {
  gym: 'gymGroup',
  elite: 'eliteGroup',
  rivals: 'rivalsGroup',
  champions: 'championsGroup',
  worldChampions: 'worldChampionsGroup',
}

const ORIGIN_KEYS = {
  official: 'originOfficial',
  custom: 'originCustom',
  worldChampion: 'originWorld',
}

function TrainerPortrait({ slug, alt }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return <span className={styles.portraitFallback} aria-hidden="true" />
  }
  return (
    <img
      src={trainerSpriteUrl(slug)}
      alt={alt}
      width={56}
      height={56}
      className={styles.portrait}
      onError={() => setFailed(true)}
    />
  )
}

export function TrainerCardDialog({
  card,
  avatar = 'male',
  lang,
  t,
  initialBadgeId = null,
  onSaveName,
  onReset,
  onClose,
}) {
  const tc = t.battle.trainerCard
  const dialogRef = useRef(null)
  const skipBlurRef = useRef(false)
  const [selected, setSelected] = useState(
    initialBadgeId && BADGE_META[initialBadgeId]
      ? initialBadgeId
      : BADGE_GROUP_ORDER.flatMap((g) =>
          Object.keys(BADGE_META).filter((id) => BADGE_META[id].group === g),
        )[0],
  )
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(card.trainerName)
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return undefined
    if (!el.open) el.showModal()
    return () => {
      if (el.open) el.close()
    }
  }, [])

  function commitName() {
    onSaveName(draft)
    setEditing(false)
  }

  const badges = countBadges(card)
  const rank = tc.ranks[getRankKey(badges)]
  const played = card.wins + card.losses + card.draws
  const winPct = played ? Math.round((card.wins / played) * 100) : 0
  const stats = [
    [tc.wins, card.wins],
    [tc.losses, card.losses],
    [tc.draws, card.draws],
    [tc.winRate, `${winPct}%`],
    [tc.currentStreak, card.currentStreak],
    [tc.bestStreak, card.bestStreak],
  ]

  const meta = BADGE_META[selected]
  const trainer = TRAINERS.get(selected)
  const record = card.defeated[selected]
  const badgeName = tc.badges[selected]
  const firstDate = record
    ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(
        new Date(record.firstBeatAt),
      )
    : ''
  const formatBits = record
    ? ['6v6', '1v1']
        .filter((fmt) => record.formats?.[fmt])
        .map((fmt) => `${fmt} ×${record.formats[fmt]}`)
        .join(' · ')
    : ''

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="trainer-card-title"
      onCancel={(e) => {
        e.preventDefault()
        if (editing) {
          skipBlurRef.current = true
          setDraft(card.trainerName)
          setEditing(false)
          return
        }
        onClose()
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose()
      }}
    >
      <div className={styles.inner}>
        <div className={styles.header}>
          <h2 id="trainer-card-title" className={styles.title}>
            {tc.title}
          </h2>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label={tc.close}
          >
            ×
          </button>
        </div>

        <div className={styles.body}>
          <section className={styles.card} aria-label={tc.title}>
            <div className={styles.cardTop}>
              <img
                src={trainerSpriteUrl(AVATAR_SPRITES[avatar] ?? 'ethan')}
                alt=""
                width={64}
                height={64}
                className={styles.avatar}
              />
              <div className={styles.identity}>
                <span className={styles.cardLabel}>{tc.cardLabel}</span>
                {editing ? (
                  <form
                    className={styles.nameForm}
                    onSubmit={(e) => {
                      e.preventDefault()
                      commitName()
                    }}
                  >
                    <input
                      className={styles.nameInput}
                      value={draft}
                      maxLength={MAX_TRAINER_NAME}
                      placeholder={tc.namePlaceholder}
                      aria-label={tc.nameLabel}
                      autoFocus
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => {
                        if (skipBlurRef.current) {
                          skipBlurRef.current = false
                          return
                        }
                        commitName()
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault()
                          e.stopPropagation()
                          skipBlurRef.current = true
                          setDraft(card.trainerName)
                          setEditing(false)
                        }
                      }}
                    />
                    <button
                      type="submit"
                      className={styles.smallBtn}
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      {tc.save}
                    </button>
                  </form>
                ) : (
                  <div className={styles.nameRow}>
                    <strong className={styles.name}>
                      {card.trainerName || tc.namePlaceholder}
                    </strong>
                    <button
                      type="button"
                      className={styles.smallBtn}
                      onClick={() => {
                        setDraft(card.trainerName)
                        setEditing(true)
                      }}
                    >
                      {tc.edit}
                    </button>
                  </div>
                )}
                <span className={styles.rank}>
                  {tc.rankLabel}: {rank}
                </span>
              </div>
            </div>

            <div className={styles.progressRow}>
              <span>
                {tc.badgesLabel} {badges} / {TOTAL_BADGES}
              </span>
              <div
                className={styles.progressTrack}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={TOTAL_BADGES}
                aria-valuenow={badges}
                aria-label={tc.badgesLabel}
              >
                <span
                  className={styles.progressFill}
                  style={{ width: `${(badges / TOTAL_BADGES) * 100}%` }}
                />
              </div>
            </div>

            <dl className={styles.stats}>
              {stats.map(([label, value]) => (
                <div key={label} className={styles.stat}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>

            <div className={styles.resetRow}>
              {confirmReset ? (
                <>
                  <span className={styles.confirmText}>{tc.resetConfirm}</span>
                  <button
                    type="button"
                    className={styles.dangerBtn}
                    onClick={() => {
                      onReset()
                      setConfirmReset(false)
                    }}
                  >
                    {tc.resetYes}
                  </button>
                  <button
                    type="button"
                    className={styles.smallBtn}
                    onClick={() => setConfirmReset(false)}
                  >
                    {tc.cancel}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className={styles.smallBtn}
                  onClick={() => setConfirmReset(true)}
                >
                  {tc.reset}
                </button>
              )}
            </div>
          </section>

          {meta && trainer && (
            <section
              className={styles.detail}
              aria-live="polite"
              aria-label={badgeName}
            >
              <BadgeIcon
                trainerId={selected}
                size={56}
                locked={!record}
                label={badgeName}
              />
              <div className={styles.detailText}>
                <strong className={styles.detailName}>{badgeName}</strong>
                <span className={styles.origin}>
                  {tc[ORIGIN_KEYS[meta.kind]]}
                </span>
                <span className={styles.detailTrainer}>
                  <TrainerPortrait
                    slug={trainer.spriteSlug}
                    alt={trainer.names[lang] || trainer.names.en}
                  />
                  <span>
                    <strong>{trainer.names[lang] || trainer.names.en}</strong>
                    <span className={styles.detailTitle}>
                      {trainer.title[lang] || trainer.title.en}
                    </span>
                  </span>
                </span>
                <span
                  className={`${styles.status} ${record ? styles.statusEarned : ''}`}
                >
                  {record
                    ? `${tc.defeated} · ${record.wins} ${record.wins === 1 ? tc.winOne : tc.winsShort} · ${tc.firstBeaten} ${firstDate}`
                    : tc.locked}
                </span>
                {formatBits && (
                  <span className={styles.formats}>{formatBits}</span>
                )}
              </div>
            </section>
          )}

          <section className={styles.case} aria-label={tc.badgeCase}>
            <h3 className={styles.caseTitle}>{tc.badgeCase}</h3>
            {BADGE_GROUP_ORDER.map((group) => {
              const ids = Object.keys(BADGE_META).filter(
                (id) => BADGE_META[id].group === group,
              )
              const earned = ids.filter((id) => card.defeated[id]).length
              return (
                <div key={group} className={styles.group}>
                  <div className={styles.groupHead}>
                    <span>{t.battle[GROUP_LABEL_KEYS[group]]}</span>
                    <span className={styles.groupCount}>
                      {earned}/{ids.length}
                    </span>
                  </div>
                  <div className={styles.grid}>
                    {ids.map((id) => {
                      const got = Boolean(card.defeated[id])
                      const name = tc.badges[id]
                      return (
                        <button
                          key={id}
                          type="button"
                          className={`${styles.slot} ${selected === id ? styles.slotSelected : ''}`}
                          aria-pressed={selected === id}
                          aria-label={`${name} · ${got ? tc.defeated : tc.locked}`}
                          title={name}
                          onClick={() => setSelected(id)}
                        >
                          <BadgeIcon trainerId={id} size={40} locked={!got} />
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </section>
        </div>
      </div>
    </dialog>
  )
}
