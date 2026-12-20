import { useState } from 'react'
import { getEntryBySlug } from '../services/pokemonSearch'
import { TEAM_SIZE, makeId, spriteUrl } from '../services/teams'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import { TypeIcon } from './TypeIcon'
import { usePokemonTypes } from '../hooks/usePokemonTypes'
import styles from './TeamLab.module.css'

/**
 * Team Lab workspace (Slice 1): team bar + 6 read-only slots.
 * The full slot editor (level, ability, moves, item) lands in a follow-up.
 */
export function TeamLab({ t, lang, store }) {
  const { teams, activeTeam } = store
  const { bySlug, retry } = usePokemonTypes(activeTeam.members)
  const [renaming, setRenaming] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  function clearInlineState() {
    setRenaming(false)
    setConfirmDelete(false)
  }

  function startRename() {
    setConfirmDelete(false)
    setDraftName(activeTeam.name)
    setRenaming(true)
  }

  function submitRename(e) {
    e.preventDefault()
    const clean = draftName.trim().slice(0, 40)
    if (clean) store.renameTeam(clean)
    setRenaming(false)
  }

  function handleDuplicate() {
    clearInlineState()
    const suffix = ` (${t.lab.copySuffix})`
    const baseName = activeTeam.name.slice(0, Math.max(1, 40 - suffix.length))
    store.addTeam(
      `${baseName}${suffix}`,
      activeTeam.members.map((m) => ({ ...m, uid: makeId() })),
    )
  }

  function handleConfirmDelete() {
    store.deleteTeam()
    setConfirmDelete(false)
  }

  const slots = Array.from(
    { length: TEAM_SIZE },
    (_, i) => activeTeam.members[i] ?? null,
  )

  return (
    <main className={styles.lab} aria-label={t.lab.teamLab}>
      <div className={styles.teamBar}>
        <label className={styles.teamSelect}>
          <span className={styles.label}>{t.lab.activeTeam}</span>
          <select
            value={activeTeam.id}
            onChange={(e) => {
              clearInlineState()
              store.setActiveId(e.target.value)
            }}
          >
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name} ({team.members.length}/{TEAM_SIZE})
              </option>
            ))}
          </select>
        </label>

        {renaming ? (
          <form className={styles.inlineForm} onSubmit={submitRename}>
            <input
              type="text"
              className={styles.renameInput}
              aria-label={t.lab.renamePrompt}
              value={draftName}
              maxLength={40}
              autoFocus
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setRenaming(false)
              }}
            />
            <button type="submit" disabled={!draftName.trim()}>
              {t.lab.save}
            </button>
            <button type="button" onClick={() => setRenaming(false)}>
              {t.lab.cancel}
            </button>
          </form>
        ) : confirmDelete ? (
          <div className={styles.inlineConfirm} role="group">
            <span className={styles.confirmText}>{t.lab.deleteConfirm}</span>
            <button
              type="button"
              className={styles.dangerBtn}
              onClick={handleConfirmDelete}
            >
              {t.lab.delete}
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)}>
              {t.lab.cancel}
            </button>
          </div>
        ) : (
          <div className={styles.teamActions}>
            <button
              type="button"
              onClick={() => {
                clearInlineState()
                store.addTeam(t.lab.defaultTeamName)
              }}
            >
              {t.lab.newTeam}
            </button>
            <button type="button" onClick={startRename}>
              {t.lab.rename}
            </button>
            <button type="button" onClick={handleDuplicate}>
              {t.lab.duplicate}
            </button>
            <button
              type="button"
              onClick={() => {
                setRenaming(false)
                setConfirmDelete(true)
              }}
            >
              {t.lab.delete}
            </button>
          </div>
        )}
      </div>

      <ol className={styles.slots}>
        {slots.map((member, i) => {
          if (!member) {
            return (
              <li key={`empty-${i}`} className={styles.emptySlot}>
                <span className={styles.slotNumber}>{i + 1}</span>
                <span>{t.lab.emptySlot}</span>
                <span className={styles.hint}>{t.lab.emptySlotHint}</span>
              </li>
            )
          }
          const slug = member.formSlug || member.slug
          const entry = getEntryBySlug(slug)
          const name = entry?.names[lang] || entry?.names.en || member.slug
          const info = bySlug[slug]
          const fallbackSrc = spriteUrl(member.speciesId)
          const spriteSrc =
            info?.sprite || spriteUrl(member.spriteId ?? member.speciesId)
          return (
            <li key={member.uid} className={styles.slot}>
              <span className={styles.slotNumber}>{i + 1}</span>
              <img
                className={styles.sprite}
                src={spriteSrc}
                alt=""
                width="96"
                height="96"
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.onerror = null
                  e.currentTarget.src = fallbackSrc
                }}
              />
              <span className={styles.name}>{name}</span>
              <span className={styles.types}>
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
                    onClick={() => retry(slug)}
                  >
                    {t.lab.retryTypes}
                  </button>
                ) : (
                  <span className={styles.hint}>{t.lab.loading}</span>
                )}
              </span>
              <button
                type="button"
                className={styles.remove}
                onClick={() => store.removeMember(member.uid)}
                aria-label={`${t.lab.remove}: ${name}`}
              >
                {t.lab.remove}
              </button>
            </li>
          )
        })}
      </ol>
    </main>
  )
}
