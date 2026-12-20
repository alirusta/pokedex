import { useState } from 'react'
import { useTeamPokemonData } from '../hooks/useTeamPokemonData'
import { TEAM_SIZE, makeId } from '../services/teams'
import { MovePickerDialog } from './MovePickerDialog'
import { PokemonPickerDialog } from './PokemonPickerDialog'
import { TeamSlot } from './TeamSlot'
import styles from './TeamLab.module.css'

/**
 * Team Lab workspace: multi-team bar + 3×2 editable 6-slot grid + Pokémon/Move pickers.
 */
export function TeamLab({ t, lang, store }) {
  const { teams, activeTeam } = store
  const { bySlug, retry } = useTeamPokemonData(activeTeam.members)
  const [renaming, setRenaming] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  // pickerMode: null | { type: 'add' } | { type: 'swap', uid: string }
  const [pickerMode, setPickerMode] = useState(null)
  // movePicker: null | { uid: string, slug: string, moveIdx: number, pokemonName: string }
  const [movePicker, setMovePicker] = useState(null)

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

  function handlePickPokemon(slug) {
    if (!pickerMode) return
    if (pickerMode.type === 'swap') {
      store.replaceMember(pickerMode.uid, slug)
    } else {
      store.addMemberBySlug(slug)
    }
    setPickerMode(null)
  }

  function handleOpenMovePicker(member, moveIdx, pokemonName) {
    setMovePicker({
      uid: member.uid,
      slug: member.formSlug || member.slug,
      moveIdx,
      pokemonName,
    })
  }

  function handlePickMove(moveSlug) {
    if (!movePicker) return
    const target = activeTeam.members.find((m) => m.uid === movePicker.uid)
    if (target) {
      const next = [...target.moves]
      if (movePicker.moveIdx < next.length) {
        next[movePicker.moveIdx] = moveSlug
      } else {
        next.push(moveSlug)
      }
      store.updateMember(target.uid, { moves: next })
    }
    setMovePicker(null)
  }

  const movePickerMember = movePicker
    ? activeTeam.members.find((m) => m.uid === movePicker.uid)
    : null
  const movePickerLearnset = movePicker
    ? (bySlug[movePicker.slug]?.moves ?? [])
    : []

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
              <li key={`empty-${i}`} className={styles.emptySlotItem}>
                <button
                  type="button"
                  className={styles.emptySlotBtn}
                  onClick={() => setPickerMode({ type: 'add' })}
                >
                  <span className={styles.slotNumber}>#{i + 1}</span>
                  <span className={styles.emptyPlus} aria-hidden="true">
                    +
                  </span>
                  <span>{t.lab.addPokemon}</span>
                  <span className={styles.hint}>{t.lab.emptySlotHint}</span>
                </button>
              </li>
            )
          }
          const slug = member.formSlug || member.slug
          return (
            <TeamSlot
              key={member.uid}
              member={member}
              index={i}
              totalMembers={activeTeam.members.length}
              info={bySlug[slug]}
              lang={lang}
              t={t}
              onRetry={retry}
              onUpdate={store.updateMember}
              onMove={store.moveMember}
              onSwap={(uid) => setPickerMode({ type: 'swap', uid })}
              onRemove={store.removeMember}
              onOpenMovePicker={handleOpenMovePicker}
            />
          )
        })}
      </ol>

      {pickerMode ? (
        <PokemonPickerDialog
          title={
            pickerMode.type === 'swap' ? t.lab.changePokemon : t.lab.pickPokemon
          }
          lang={lang}
          t={t}
          onSelect={handlePickPokemon}
          onClose={() => setPickerMode(null)}
        />
      ) : null}

      {movePicker && movePickerMember ? (
        <MovePickerDialog
          pokemonName={movePicker.pokemonName}
          learnset={movePickerLearnset}
          equippedMoves={movePickerMember.moves}
          currentMove={movePickerMember.moves[movePicker.moveIdx] ?? null}
          lang={lang}
          t={t}
          onSelect={handlePickMove}
          onClose={() => setMovePicker(null)}
        />
      ) : null}
    </main>
  )
}
