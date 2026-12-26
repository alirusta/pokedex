import { useEffect, useMemo, useState } from 'react'
import { useMoveDetails } from '../hooks/useTeamPokemonData'
import {
  getActiveBattleBadge,
  getItemSuggestions,
  isGmaxEligible,
} from '../services/battleForms'
import { resolveEditionSprite } from '../services/editions'
import { formatSlug } from '../services/pokeapi'
import { getEntryBySlug } from '../services/pokemonSearch'
import { MAX_MOVES, clampLevel, spriteUrl } from '../services/teams'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import { TypeIcon } from './TypeIcon'
import { PokemonMatchups } from './PokemonMatchups'
import { CompetitiveStats } from './CompetitiveStats'
import { ItemPickerDialog } from './ItemPickerDialog'
import { getHeldItemDesc, getHeldItemName } from '../services/nameSearch'
import styles from './TeamLab.module.css'

/**
 * Full Team Lab editor card for one filled Pokémon slot:
 * reorder/swap/remove, battle-form badges, level, ability, held item, and 4 moves.
 */
export function TeamSlot({
  member,
  index,
  totalMembers,
  info,
  edition,
  isMuted,
  onPlayCry,
  lang,
  t,
  onRetry,
  onUpdate,
  onMove,
  onSwap,
  onRemove,
  onOpenMovePicker,
  onOpenTraining,
}) {
  const slug = member.formSlug || member.slug
  const entry = getEntryBySlug(slug)
  const name = entry?.names[lang] || entry?.names.en || member.slug
  const fallbackSrc = spriteUrl(member.speciesId)
  const { src: spriteSrc, pixelated } = resolveEditionSprite(
    info,
    edition,
    spriteUrl(member.spriteId ?? member.speciesId),
    Boolean(member.shiny),
  )
  const hasCry = Boolean(info?.cries?.latest || info?.cries?.legacy)

  const [draftLevel, setDraftLevel] = useState(null)
  const [itemPickerOpen, setItemPickerOpen] = useState(false)

  // Auto-default ability to the first real PokéAPI ability when none is selected yet
  const abilities = info?.status === 'ok' ? info.abilities : []
  const firstAbilitySlug = abilities[0]?.slug ?? null
  useEffect(() => {
    if (!member.abilitySlug && firstAbilitySlug) {
      onUpdate(member.uid, { abilitySlug: firstAbilitySlug })
    }
  }, [member.uid, member.abilitySlug, firstAbilitySlug, onUpdate])

  const equippedRefs = useMemo(
    () =>
      member.moves.map((moveSlug) => {
        const match = info?.moves?.find((m) => m.slug === moveSlug)
        return { slug: moveSlug, url: match?.url }
      }),
    [member.moves, info?.moves],
  )
  const moveDetails = useMoveDetails(equippedRefs)

  const battleBadgeKey = getActiveBattleBadge(member)
  const canGmax = isGmaxEligible(slug)
  const itemSuggestions = useMemo(() => getItemSuggestions(slug), [slug])
  const itemName = member.item ? getHeldItemName(member.item, lang) : ''
  const itemDesc = member.item ? getHeldItemDesc(member.item, lang) : ''

  function handleLevelChange(e) {
    const raw = e.target.value
    setDraftLevel(raw)
    if (raw === '') return
    const num = Number(raw)
    if (Number.isFinite(num) && num >= 1 && num <= 100) {
      onUpdate(member.uid, { level: Math.round(num) })
    }
  }

  function handleLevelBlur() {
    if (draftLevel !== null) {
      if (draftLevel.trim() !== '') {
        const clamped = clampLevel(draftLevel)
        if (clamped !== member.level) {
          onUpdate(member.uid, { level: clamped })
        }
      }
      setDraftLevel(null)
    }
  }

  function clearMove(moveIdx) {
    const next = member.moves.filter((_, i) => i !== moveIdx)
    onUpdate(member.uid, { moves: next })
  }

  const plan = member.trainingPlan ?? []
  const planDone = plan.filter((s) => s.done).length
  const planComplete = plan.length > 0 && planDone === plan.length
  const hasNotes = Boolean(member.notes?.trim())

  const moveSlots = Array.from(
    { length: MAX_MOVES },
    (_, i) => member.moves[i] ?? null,
  )

  return (
    <li className={styles.slot}>
      <div className={styles.slotTopBar}>
        <span className={styles.slotNumber}>#{index + 1}</span>
        <div className={styles.slotActions}>
          {hasCry ? (
            <button
              type="button"
              className={styles.miniBtn}
              disabled={isMuted}
              onClick={() => onPlayCry(info.cries, edition?.cry ?? 'latest')}
              aria-label={`${t.lab.playCry}: ${name}`}
              title={isMuted ? t.soundMuted : t.lab.playCry}
            >
              🔊
            </button>
          ) : null}
          <button
            type="button"
            className={
              member.shiny
                ? `${styles.miniBtn} ${styles.shinyActive}`
                : styles.miniBtn
            }
            aria-pressed={Boolean(member.shiny)}
            aria-label={`${t.shinyToggleAria}: ${name}`}
            title={t.shinyLabel}
            onClick={() => onUpdate(member.uid, { shiny: !member.shiny })}
          >
            <span aria-hidden="true">✨</span>
          </button>
          <button
            type="button"
            className={styles.miniBtn}
            disabled={index === 0}
            onClick={() => onMove(member.uid, -1)}
            aria-label={`${t.lab.moveLeft}: ${name}`}
            title={t.lab.moveLeft}
          >
            ←
          </button>
          <button
            type="button"
            className={styles.miniBtn}
            disabled={index >= totalMembers - 1}
            onClick={() => onMove(member.uid, 1)}
            aria-label={`${t.lab.moveRight}: ${name}`}
            title={t.lab.moveRight}
          >
            →
          </button>
          <button
            type="button"
            className={styles.miniBtn}
            onClick={() => onSwap(member.uid)}
            aria-label={`${t.lab.change}: ${name}`}
          >
            {t.lab.change}
          </button>
          <button
            type="button"
            className={`${styles.miniBtn} ${styles.removeMini}`}
            onClick={() => onRemove(member.uid)}
            aria-label={`${t.lab.remove}: ${name}`}
            title={t.lab.remove}
          >
            ×
          </button>
        </div>
      </div>

      <div className={styles.slotHeader}>
        <img
          className={
            pixelated
              ? styles.sprite
              : `${styles.sprite} ${styles.spriteSmooth}`
          }
          src={spriteSrc}
          alt=""
          width="72"
          height="72"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null
            e.currentTarget.src = fallbackSrc
          }}
        />
        <div className={styles.slotIdentity}>
          <div className={styles.nameRow}>
            <span className={styles.name}>{name}</span>
            {member.shiny ? (
              <span className={styles.shinyBadge} title={t.shinyActive}>
                <span aria-hidden="true">✨</span> {t.shinyLabel}
              </span>
            ) : null}
            {battleBadgeKey ? (
              <span className={styles.battleBadge}>
                {t.lab.badges[battleBadgeKey]}
              </span>
            ) : null}
            {canGmax ? (
              <button
                type="button"
                className={
                  member.gmax
                    ? `${styles.gmaxToggle} ${styles.gmaxActive}`
                    : styles.gmaxToggle
                }
                aria-pressed={Boolean(member.gmax)}
                onClick={() => onUpdate(member.uid, { gmax: !member.gmax })}
                title={t.lab.gmaxToggle}
              >
                {t.lab.badges.gmax}
              </button>
            ) : null}
          </div>

          <div className={styles.types}>
            {info?.status === 'ok' ? (
              info.types.map((type) => {
                const palette = TYPE_COLORS[type] ?? FALLBACK_TYPE_COLOR
                return (
                  <span
                    key={type}
                    className={styles.typeBadge}
                    style={{
                      backgroundColor: palette.bg,
                      color: palette.text,
                    }}
                  >
                    <TypeIcon type={type} />
                    {t.types[type] ?? type}
                  </span>
                )
              })
            ) : info?.status === 'error' ? (
              <button
                type="button"
                className={styles.retryBtn}
                onClick={() => onRetry(slug)}
              >
                {t.lab.retryData}
              </button>
            ) : (
              <span className={styles.hint}>{t.lab.loading}</span>
            )}
          </div>
        </div>
      </div>

      <div className={styles.fieldRow}>
        <label className={styles.levelField}>
          <span className={styles.fieldLabel}>{t.lab.level}</span>
          <input
            type="number"
            min={1}
            max={100}
            inputMode="numeric"
            value={draftLevel ?? String(member.level)}
            onChange={handleLevelChange}
            onBlur={handleLevelBlur}
          />
        </label>

        <label className={styles.abilityField}>
          <span className={styles.fieldLabel}>{t.lab.ability}</span>
          <select
            value={member.abilitySlug ?? ''}
            disabled={abilities.length === 0}
            onChange={(e) =>
              onUpdate(member.uid, { abilitySlug: e.target.value || null })
            }
          >
            {abilities.length === 0 ? (
              <option value="">
                {info?.status === 'error' ? '—' : t.lab.loading}
              </option>
            ) : (
              abilities.map((ab) => {
                const abName = ab.names?.[lang] || ab.names?.en || ab.label
                return (
                  <option key={ab.slug} value={ab.slug}>
                    {ab.isHidden ? `${abName} (${t.lab.hidden})` : abName}
                  </option>
                )
              })
            )}
          </select>
        </label>
      </div>

      <div className={styles.itemField}>
        <span className={styles.fieldLabel}>{t.lab.heldItem}</span>
        <div className={styles.itemInputWrap}>
          {/* Opens the searchable item picker (works on touch screens, shows effects) */}
          <button
            type="button"
            className={
              member.item
                ? styles.itemBtn
                : `${styles.itemBtn} ${styles.itemBtnEmpty}`
            }
            aria-haspopup="dialog"
            aria-label={`${t.lab.heldItem}: ${member.item ? itemName : t.lab.itemPlaceholder}`}
            title={itemDesc || undefined}
            onClick={() => setItemPickerOpen(true)}
          >
            <span className={styles.moveBtnText}>
              {member.item ? itemName : t.lab.itemPlaceholder}
            </span>
          </button>
          {member.item ? (
            <button
              type="button"
              className={styles.clearBtn}
              aria-label={t.lab.clearItem}
              onClick={() => onUpdate(member.uid, { item: '' })}
            >
              ×
            </button>
          ) : null}
        </div>
        {/* Effect caption stays visible on touch screens, where title tooltips never show */}
        {itemDesc ? <p className={styles.itemDesc}>{itemDesc}</p> : null}
      </div>

      <div className={styles.movesSection}>
        <span className={styles.fieldLabel}>{t.lab.moves}</span>
        <div className={styles.movesGrid}>
          {moveSlots.map((moveSlug, moveIdx) => {
            const detail = moveSlug ? moveDetails[moveSlug] : null
            const moveLabel = moveSlug
              ? detail?.names?.[lang] ||
                detail?.names?.en ||
                formatSlug(moveSlug)
              : `+ ${t.lab.moveSlot} ${moveIdx + 1}`
            const palette = detail?.type
              ? (TYPE_COLORS[detail.type] ?? FALLBACK_TYPE_COLOR)
              : null

            return (
              <div key={moveIdx} className={styles.moveSlotWrap}>
                <button
                  type="button"
                  className={moveSlug ? styles.moveBtn : styles.moveBtnEmpty}
                  disabled={info?.status !== 'ok'}
                  onClick={() => onOpenMovePicker(member, moveIdx, name)}
                >
                  {palette ? (
                    <span
                      className={styles.moveDot}
                      style={{ backgroundColor: palette.bg }}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className={styles.moveBtnText}>{moveLabel}</span>
                </button>
                {moveSlug ? (
                  <button
                    type="button"
                    className={styles.clearBtn}
                    aria-label={`${t.lab.clearMove}: ${moveLabel}`}
                    onClick={() => clearMove(moveIdx)}
                  >
                    ×
                  </button>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>

      {/* This slot's weaknesses, resistances and STAB advantages (chosen ability immunities included) */}
      {/* Collapsed by default, like Competitive stats, so slot cards stay lean */}
      {info?.status === 'ok' ? (
        <details className={styles.compStats}>
          <summary>{t.matchups.heading}</summary>
          <PokemonMatchups
            types={info.types}
            abilitySlug={member.abilitySlug}
            t={t}
            idPrefix={'slot-' + member.uid}
            hideHeading
          />
        </details>
      ) : null}

      <button
        type="button"
        className={
          planComplete
            ? `${styles.trainingBtn} ${styles.trainingBtnDone}`
            : styles.trainingBtn
        }
        onClick={() => onOpenTraining(member.uid)}
        aria-label={`${t.training.title}: ${name}${plan.length ? ` (${planDone}/${plan.length})` : ''}${hasNotes ? `, ${t.training.hasNotes}` : ''}`}
      >
        <span>{t.training.title}</span>
        {plan.length ? (
          <span>
            · {planComplete ? '✓ ' : ''}
            {planDone}/{plan.length}
          </span>
        ) : null}
        {hasNotes ? (
          <span
            className={styles.noteDot}
            title={t.training.hasNotes}
            aria-hidden="true"
          >
            ✎
          </span>
        ) : null}
      </button>
      <CompetitiveStats member={member} info={info} t={t} onUpdate={onUpdate} />
      {itemPickerOpen ? (
        <ItemPickerDialog
          pokemonName={name}
          items={itemSuggestions}
          currentItem={member.item}
          lang={lang}
          t={t}
          onSelect={(item) => {
            onUpdate(member.uid, { item })
            setItemPickerOpen(false)
          }}
          onClose={() => setItemPickerOpen(false)}
        />
      ) : null}
    </li>
  )
}
