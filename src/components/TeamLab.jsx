import { useEffect, useMemo, useRef, useState } from 'react'
import { useMoveDetails, useTeamPokemonData } from '../hooks/useTeamPokemonData'
import {
  EDITIONS,
  getEdition,
  getEditionName,
  isMemberAvailableInEdition,
  resolveEditionSprite,
} from '../services/editions'
import { TEAM_SIZE, makeId, spriteUrl } from '../services/teams'
import { getEntryBySlug } from '../services/pokemonSearch'
import { buildTeamShareUrl, copyTextToClipboard } from '../services/teamShare'
import { MovePickerDialog } from './MovePickerDialog'
import { PokemonPickerDialog } from './PokemonPickerDialog'
import { TeamShareDialog } from './TeamShareDialog'
import { TeamSlot } from './TeamSlot'
import { TeamTypeMatrix } from './TeamTypeMatrix'
import { TrainingPlanDialog } from './TrainingPlanDialog'
import styles from './TeamLab.module.css'
import hw from './RotomHardware.module.css'
import { useBezelLight } from '../hooks/useBezelLight'
import { RotomChassisTop } from './RotomHardware'

/**
 * Team Lab workspace: multi-team bar + 3×2 editable 6-slot grid +
 * live 18-type matrix + Showdown export/import & shareable URLs.
 */
export function TeamLab({
  t,
  lang,
  store,
  isMuted,
  onPlayCry,
  notice,
  onDismissNotice,
  onReset,
  backup,
}) {
  const chassisRef = useRef(null)
  useBezelLight(chassisRef)
  const { teams, activeTeam } = store
  const activeEdition = getEdition(activeTeam.edition)
  const { bySlug, retry } = useTeamPokemonData(activeTeam.members)
  const [renaming, setRenaming] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [pendingEdition, setPendingEdition] = useState(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [shareFeedback, setShareFeedback] = useState(null)

  // pickerMode: null | { type: 'add' } | { type: 'swap', uid: string }
  const [pickerMode, setPickerMode] = useState(null)
  // movePicker: null | { uid: string, slug: string, moveIdx: number, pokemonName: string }
  const [movePicker, setMovePicker] = useState(null)
  const [trainingUid, setTrainingUid] = useState(null)

  // Collect all unique equipped moves across the active team for live offensive coverage
  const allEquippedMoveRefs = useMemo(() => {
    const map = new Map()
    for (const member of activeTeam.members) {
      const slug = member.formSlug || member.slug
      const learnset = bySlug[slug]?.moves
      for (const moveSlug of member.moves) {
        if (!map.has(moveSlug)) {
          const match = learnset?.find((m) => m.slug === moveSlug)
          map.set(moveSlug, { slug: moveSlug, url: match?.url })
        }
      }
    }
    return [...map.values()]
  }, [activeTeam.members, bySlug])
  const allMoveDetails = useMoveDetails(allEquippedMoveRefs)

  useEffect(() => {
    if (!shareFeedback) return undefined
    const timer = setTimeout(() => setShareFeedback(null), 2200)
    return () => clearTimeout(timer)
  }, [shareFeedback])

  function clearInlineState() {
    setRenaming(false)
    setConfirmDelete(false)
    setPendingEdition(null)
  }

  function handleEditionChange(nextId) {
    clearInlineState()
    const nextEd = getEdition(nextId)
    const incompatibleCount = activeTeam.members.filter(
      (m) => !isMemberAvailableInEdition(m, nextEd),
    ).length
    if (incompatibleCount > 0) {
      setPendingEdition({ id: nextId, count: incompatibleCount })
      return
    }
    store.setTeamEdition(nextId)
  }

  function handleConfirmEditionPrune() {
    if (!pendingEdition) return
    store.setTeamEdition(pendingEdition.id, { pruneIncompatible: true })
    setPendingEdition(null)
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
    const suffix = ' (' + t.lab.copySuffix + ')'
    const baseName = activeTeam.name.slice(0, Math.max(1, 40 - suffix.length))
    store.addTeam(
      baseName + suffix,
      activeTeam.members.map((m) => ({
        ...m,
        uid: makeId(),
        moves: [...m.moves],
        trainingPlan: (m.trainingPlan ?? []).map((s) => ({
          ...s,
          id: makeId(),
        })),
      })),
      activeTeam.edition,
    )
  }

  function handleConfirmDelete() {
    store.deleteTeam()
    setConfirmDelete(false)
  }

  async function handleShareLink() {
    clearInlineState()
    const url = buildTeamShareUrl(activeTeam)
    const ok = await copyTextToClipboard(url)
    setShareFeedback(ok ? 'copied' : 'failed')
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

  const trainingMember = trainingUid
    ? activeTeam.members.find((m) => m.uid === trainingUid)
    : null
  const trainingEntry =
    trainingMember &&
    getEntryBySlug(trainingMember.formSlug || trainingMember.slug)
  const trainingName =
    trainingEntry?.names[lang] ||
    trainingEntry?.names.en ||
    trainingMember?.slug
  const trainingSlug = trainingMember
    ? trainingMember.formSlug || trainingMember.slug
    : null
  const trainingInfo = trainingSlug ? bySlug[trainingSlug] : null
  const trainingSprite = trainingMember
    ? resolveEditionSprite(
        trainingInfo,
        activeEdition,
        spriteUrl(trainingMember.spriteId ?? trainingMember.speciesId),
        Boolean(trainingMember.shiny),
      )
    : null

  return (
    <main
      ref={chassisRef}
      className={`${hw.chassis} ${styles.chassis}`}
      aria-label={t.lab.teamLab}
    >
      <RotomChassisTop
        title={t.lab.teamLab}
        onReset={onReset}
        resetLabel={t.lensResetAria}
      />
      <div className={`${hw.lcd} ${styles.lab}`}>
        {notice ? (
          <div
            className={
              notice.kind === 'error'
                ? styles.noticeBar + ' ' + styles.noticeError
                : styles.noticeBar
            }
            role="status"
          >
            <span>
              {notice.kind === 'error'
                ? t.lab.sharedTeamInvalid
                : t.lab.sharedTeamImported}
            </span>
            <button
              type="button"
              className={styles.noticeClose}
              onClick={onDismissNotice}
              aria-label={t.lab.close}
            >
              ×
            </button>
          </div>
        ) : null}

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

          <label className={styles.editionSelect}>
            <span className={styles.label}>{t.lab.gameEdition}</span>
            <select
              value={activeEdition.id}
              onChange={(e) => handleEditionChange(e.target.value)}
            >
              {EDITIONS.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {getEditionName(ed, lang)}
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
                  clearInlineState()
                  setShareOpen(true)
                }}
              >
                {t.lab.exportImport}
              </button>
              <button
                type="button"
                onClick={handleShareLink}
                disabled={!activeTeam.members.length}
              >
                {shareFeedback === 'copied'
                  ? t.lab.linkCopied
                  : shareFeedback === 'failed'
                    ? t.lab.copyFailed
                    : t.lab.shareLink}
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

        {pendingEdition ? (
          <div className={styles.editionWarnBar} role="alert">
            <span>
              {t.lab.editionIncompatible
                .replace('{count}', String(pendingEdition.count))
                .replace('{edition}', getEditionName(pendingEdition.id, lang))}
            </span>
            <div className={styles.editionWarnActions}>
              <button
                type="button"
                className={styles.dangerBtn}
                onClick={handleConfirmEditionPrune}
              >
                {t.lab.removeIncompatible}
              </button>
              <button type="button" onClick={() => setPendingEdition(null)}>
                {t.lab.cancel}
              </button>
            </div>
          </div>
        ) : null}

        <ol className={styles.slots}>
          {slots.map((member, i) => {
            if (!member) {
              return (
                <li key={'empty-' + i} className={styles.emptySlotItem}>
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
                edition={activeEdition}
                isMuted={isMuted}
                onPlayCry={onPlayCry}
                lang={lang}
                t={t}
                onRetry={retry}
                onUpdate={store.updateMember}
                onMove={store.moveMember}
                onSwap={(uid) => setPickerMode({ type: 'swap', uid })}
                onRemove={store.removeMember}
                onOpenMovePicker={handleOpenMovePicker}
                onOpenTraining={setTrainingUid}
              />
            )
          })}
        </ol>

        <TeamTypeMatrix
          members={activeTeam.members}
          bySlug={bySlug}
          moveDetails={allMoveDetails}
          edition={activeEdition}
          t={t}
        />

        {pickerMode ? (
          <PokemonPickerDialog
            title={
              pickerMode.type === 'swap'
                ? t.lab.changePokemon
                : t.lab.pickPokemon
            }
            edition={activeEdition}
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

        {trainingMember ? (
          <TrainingPlanDialog
            member={trainingMember}
            name={trainingName}
            spriteSrc={trainingSprite.src}
            spritePixelated={trainingSprite.pixelated}
            info={trainingInfo}
            edition={activeEdition}
            lang={lang}
            t={t}
            onUpdate={store.updateMember}
            onClose={() => setTrainingUid(null)}
          />
        ) : null}

        {shareOpen ? (
          <TeamShareDialog
            backup={backup}
            team={activeTeam}
            t={t}
            onImportNew={(name, members) => store.addTeam(name, members)}
            onReplaceCurrent={(members) => store.replaceActiveMembers(members)}
            teams={teams}
            onImportTeams={store.importTeams}
            onReplaceAllTeams={store.replaceAllTeams}
            onClose={() => setShareOpen(false)}
          />
        ) : null}
      </div>
    </main>
  )
}
