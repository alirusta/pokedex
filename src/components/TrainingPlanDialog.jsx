import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useMoveDetails } from '../hooks/useTeamPokemonData'
import {
  fetchEvolutionChain,
  fetchPokemon,
  formatSlug,
} from '../services/pokeapi'
import {
  MAX_NOTES,
  MAX_TRAINING_STEPS,
  TRAINING_KINDS,
  clampLevel,
  makeId,
} from '../services/teams'
import {
  CURATED_TRAINING_ITEMS,
  findNextEvolutions,
  formatVersionGroupLabel,
  getEditionLearnset,
} from '../services/trainingData'
import { formatEvolutionTriggers } from '../utils/evolutionFormat'
import { getMoveNames, moveMatchesQuery } from '../services/nameSearch'
import styles from './TeamLab.module.css'

const VISIBLE_DROPDOWN_LIMIT = 24

function norm(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()
}

/**
 * Native <dialog> with a smart guided training checklist and personal notes for one team member.
 */
export function TrainingPlanDialog({
  member,
  name,
  spriteSrc,
  spritePixelated = true,
  info,
  edition,
  lang,
  t,
  onUpdate,
  onClose,
}) {
  const dialogRef = useRef(null)
  const listboxId = useId()
  const [kind, setKind] = useState('evolution')
  const [label, setLabel] = useState('')
  const [level, setLevel] = useState('')
  const [forgetMove, setForgetMove] = useState('')
  const [includeEvolved, setIncludeEvolved] = useState(false)
  const [pickedOption, setPickedOption] = useState(null)

  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  // Evolution chain state keyed by URL (lazily fetched and cached in pokeapi.js)
  const [evoState, setEvoState] = useState({
    url: null,
    status: 'idle',
    chain: null,
  })
  // Evolved species PokéAPI move lists (lazily fetched only when toggle is enabled)
  const [evolvedMovesBySlug, setEvolvedMovesBySlug] = useState({})

  const tp = t.training
  const steps = member.trainingPlan ?? []
  const doneCount = steps.filter((s) => s.done).length
  const atCap = steps.length >= MAX_TRAINING_STEPS

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (!el.open) el.showModal()
    return () => {
      if (el.open) el.close()
    }
  }, [])

  const chainUrl = info?.evolutionChainUrl ?? null
  useEffect(() => {
    if (!chainUrl) return undefined
    let cancelled = false
    fetchEvolutionChain(chainUrl)
      .then((chain) => {
        if (!cancelled) setEvoState({ url: chainUrl, status: 'ok', chain })
      })
      .catch(() => {
        if (!cancelled) {
          setEvoState({ url: chainUrl, status: 'error', chain: null })
        }
      })
    return () => {
      cancelled = true
    }
  }, [chainUrl])

  const evoReady = !chainUrl
    ? info?.status === 'ok'
    : evoState.url === chainUrl && evoState.status === 'ok'
  const activeChain =
    chainUrl && evoState.url === chainUrl ? evoState.chain : null

  const nextEvolutions = useMemo(
    () => findNextEvolutions(activeChain, member.slug, member.speciesId),
    [activeChain, member.slug, member.speciesId],
  )

  // Lazy-fetch next evolution(s)' PokéAPI learnsets only when the user enables the toggle
  useEffect(() => {
    if (!includeEvolved || nextEvolutions.length === 0) return undefined
    let cancelled = false
    const pending = nextEvolutions.filter(
      (evo) => !evolvedMovesBySlug[evo.slug],
    )
    if (!pending.length) return undefined

    Promise.all(
      pending.map((evo) =>
        fetchPokemon(evo.slug)
          .then((p) => [evo.slug, p.moves ?? []])
          .catch(() => [evo.slug, []]),
      ),
    ).then((entries) => {
      if (cancelled) return
      setEvolvedMovesBySlug((prev) => {
        const next = { ...prev }
        for (const [slug, moves] of entries) next[slug] = moves
        return next
      })
    })
    return () => {
      cancelled = true
    }
  }, [includeEvolved, nextEvolutions, evolvedMovesBySlug])

  // Edition-filtered learnsets for level-up and TM/HM modes
  const baseLevelLearnset = useMemo(
    () => getEditionLearnset(info?.moves, edition?.id, 'level-up'),
    [info?.moves, edition?.id],
  )
  const baseTmLearnset = useMemo(
    () => getEditionLearnset(info?.moves, edition?.id, 'machine'),
    [info?.moves, edition?.id],
  )

  // Merge optional evolved form moves (clearly tagged with the evolved species name)
  const activeMoveLearnset = useMemo(() => {
    if (kind !== 'levelMove' && kind !== 'tm') {
      return { moves: [], usedVersionGroup: null }
    }
    const method = kind === 'levelMove' ? 'level-up' : 'machine'
    const base = kind === 'levelMove' ? baseLevelLearnset : baseTmLearnset
    const combined = base.moves.map((m) => ({ ...m, fromSpecies: null }))

    if (includeEvolved && nextEvolutions.length > 0) {
      const baseSlugs = new Set(combined.map((m) => m.slug))
      for (const evo of nextEvolutions) {
        const evoMoves = evolvedMovesBySlug[evo.slug]
        if (!evoMoves) continue
        const evoName =
          evo.names?.[lang] || evo.names?.en || formatSlug(evo.slug)
        const evoSet = getEditionLearnset(evoMoves, edition?.id, method)
        for (const m of evoSet.moves) {
          if (baseSlugs.has(m.slug)) continue
          baseSlugs.add(m.slug)
          combined.push({ ...m, fromSpecies: evoName })
        }
      }
      if (method === 'level-up') {
        combined.sort(
          (a, b) => a.level - b.level || a.slug.localeCompare(b.slug),
        )
      } else {
        combined.sort((a, b) => a.slug.localeCompare(b.slug))
      }
    }

    return { moves: combined, usedVersionGroup: base.usedVersionGroup }
  }, [
    kind,
    baseLevelLearnset,
    baseTmLearnset,
    includeEvolved,
    nextEvolutions,
    evolvedMovesBySlug,
    edition?.id,
    lang,
  ])

  // Lazily fetch localized move details for equipped moves + currently visible dropdown moves
  const moveRefsToLoad = useMemo(() => {
    const map = new Map()
    for (const moveSlug of member.moves) {
      const match = info?.moves?.find((m) => m.slug === moveSlug)
      map.set(moveSlug, { slug: moveSlug, url: match?.url })
    }
    if (kind === 'levelMove' || kind === 'tm') {
      const q = norm(label)
      const list = activeMoveLearnset.moves
      // Trilingual match so localized names load for moves found via DE / JA queries
      const filtered = q
        ? list.filter(
            (m) =>
              moveMatchesQuery(m, label) ||
              (m.fromSpecies && norm(m.fromSpecies).includes(q)),
          )
        : list
      for (const m of filtered.slice(0, VISIBLE_DROPDOWN_LIMIT)) {
        if (!map.has(m.slug)) map.set(m.slug, { slug: m.slug, url: m.url })
      }
    }
    return [...map.values()]
  }, [member.moves, info?.moves, kind, label, activeMoveLearnset.moves])

  const moveDetails = useMoveDetails(moveRefsToLoad)

  // Build guided autocomplete options for the active kind
  const guidedOptions = useMemo(() => {
    const q = norm(label)

    if (kind === 'evolution') {
      return nextEvolutions
        .map((evo) => {
          const evoName =
            evo.names?.[lang] || evo.names?.en || formatSlug(evo.slug)
          const triggerText = formatEvolutionTriggers(
            evo.details,
            lang,
            t,
          ).join(' · ')
          const primary = `${evoName} — ${triggerText}`
          return {
            key: `evo-${evo.slug}`,
            primary,
            meta: null,
            fillValue: primary,
            searchText: `${evo.names?.en ?? ''} ${evo.names?.de ?? ''} ${evo.names?.ja ?? ''} ${triggerText}`,
          }
        })
        .filter((opt) => !q || norm(opt.searchText).includes(q))
    }

    if (kind === 'levelMove' || kind === 'tm') {
      return activeMoveLearnset.moves
        .map((m) => {
          const detail = moveDetails[m.slug]
          const staticNames = getMoveNames(m.slug)
          const moveName =
            detail?.names?.[lang] || staticNames?.[lang] || m.label
          const prefix = kind === 'levelMove' ? `${tp.lv} ${m.level} — ` : ''
          return {
            key: `mv-${m.slug}-${m.fromSpecies ?? 'base'}`,
            primary: `${prefix}${moveName}`,
            meta: m.fromSpecies,
            fillValue: moveName,
            moveLevel: kind === 'levelMove' ? m.level : null,
            searchText: `${moveName} ${m.label} ${m.slug} ${staticNames?.en ?? ''} ${staticNames?.de ?? ''} ${staticNames?.ja ?? ''} ${m.fromSpecies ?? ''}`,
            move: m,
          }
        })
        .filter(
          (opt) =>
            !q ||
            norm(opt.searchText).includes(q) ||
            moveMatchesQuery(opt.move, label),
        )
        .slice(0, VISIBLE_DROPDOWN_LIMIT)
    }

    if (kind === 'item') {
      return CURATED_TRAINING_ITEMS.map((item) => {
        const itemName = item.names[lang] || item.names.en
        return {
          key: `item-${item.id}`,
          primary: itemName,
          meta: null,
          fillValue: itemName,
          searchText: `${item.names.en} ${item.names.de} ${item.names.ja} ${item.id}`,
        }
      })
        .filter((opt) => !q || norm(opt.searchText).includes(q))
        .slice(0, VISIBLE_DROPDOWN_LIMIT)
    }

    return []
  }, [
    kind,
    label,
    nextEvolutions,
    activeMoveLearnset.moves,
    moveDetails,
    lang,
    t,
    tp.lv,
  ])

  const isGuided = kind !== 'custom'
  const isFullyEvolved =
    kind === 'evolution' && evoReady && nextEvolutions.length === 0
  const showDropdown =
    dropdownOpen && isGuided && !isFullyEvolved && guidedOptions.length > 0

  function handleKindChange(nextKind) {
    setKind(nextKind)
    setLabel('')
    setLevel('')
    setForgetMove('')
    setPickedOption(null)
    setDropdownOpen(false)
    setActiveIndex(0)
  }

  function handlePickOption(opt) {
    setLabel(opt.fillValue)
    setPickedOption(opt)
    if (kind === 'levelMove' && opt.moveLevel != null) {
      setLevel(String(Math.max(1, opt.moveLevel)))
    }
    setDropdownOpen(false)
    setActiveIndex(0)
  }

  function handleInputKeyDown(e) {
    if (!showDropdown) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => (i + 1) % guidedOptions.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex(
        (i) => (i - 1 + guidedOptions.length) % guidedOptions.length,
      )
    } else if (e.key === 'Enter') {
      const target = guidedOptions[activeIndex]
      if (target && (!pickedOption || pickedOption.fillValue !== label)) {
        e.preventDefault()
        handlePickOption(target)
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setDropdownOpen(false)
    }
  }

  const setSteps = (next) => onUpdate(member.uid, { trainingPlan: next })

  function buildStepLabel(rawClean) {
    if (kind === 'levelMove' && pickedOption?.fillValue === rawClean) {
      if (forgetMove) {
        const forgetDetail = moveDetails[forgetMove]
        const forgetName =
          forgetDetail?.names?.[lang] ||
          forgetDetail?.names?.en ||
          formatSlug(forgetMove)
        return tp.learnForgetTemplate
          .replace('{move}', rawClean)
          .replace('{forget}', forgetName)
      }
      return tp.learnTemplate.replace('{move}', rawClean)
    }
    if (kind === 'tm' && pickedOption?.fillValue === rawClean) {
      return tp.teachTmTemplate.replace('{move}', rawClean)
    }
    return rawClean
  }

  function handleAdd(e) {
    e.preventDefault()
    const clean = label.trim()
    if (!clean || atCap) return
    const stepLevel =
      kind === 'levelMove' && level.trim() !== '' ? clampLevel(level) : null
    const finalLabel = buildStepLabel(clean).slice(0, 120)
    setSteps([
      ...steps,
      { id: makeId(), kind, label: finalLabel, level: stepLevel, done: false },
    ])
    setLabel('')
    setLevel('')
    setForgetMove('')
    setPickedOption(null)
    setDropdownOpen(false)
  }

  function moveStep(idx, dir) {
    const target = idx + dir
    if (target < 0 || target >= steps.length) return
    const next = [...steps]
    ;[next[idx], next[target]] = [next[target], next[idx]]
    setSteps(next)
  }

  function badgeText(step) {
    if (step.kind === 'levelMove') {
      return step.level ? `${tp.lv} ${step.level}` : tp.lv
    }
    return tp.badges[step.kind]
  }

  const percent = steps.length
    ? Math.round((doneCount / steps.length) * 100)
    : 0
  const notes = member.notes ?? ''
  const usedVgLabel = activeMoveLearnset.usedVersionGroup
    ? formatVersionGroupLabel(activeMoveLearnset.usedVersionGroup, lang)
    : null

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label={`${tp.title}: ${name}`}
      onCancel={(e) => {
        e.preventDefault()
        if (dropdownOpen) {
          setDropdownOpen(false)
          return
        }
        onClose()
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose()
      }}
    >
      <div className={styles.dialogInner}>
        <div className={styles.dialogHeader}>
          <div className={styles.trainingHead}>
            <img
              className={
                spritePixelated
                  ? styles.trainingSprite
                  : `${styles.trainingSprite} ${styles.spriteSmooth}`
              }
              src={spriteSrc}
              alt=""
              width="48"
              height="48"
            />
            <div className={styles.trainingHeadText}>
              <h2 className={styles.dialogTitle}>
                {tp.title} · {name}
              </h2>
              <span className={styles.dialogNote}>
                {doneCount} / {steps.length} {tp.completed}
              </span>
            </div>
          </div>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            aria-label={t.lab.close}
          >
            ×
          </button>
        </div>
        <div
          className={styles.trainingProgress}
          role="progressbar"
          aria-label={tp.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <span style={{ width: `${percent}%` }} />
        </div>

        <div className={styles.trainingScroll}>
          <form className={styles.trainingComposer} onSubmit={handleAdd}>
            <select
              value={kind}
              aria-label={tp.kindLabel}
              onChange={(e) => handleKindChange(e.target.value)}
            >
              {TRAINING_KINDS.map((k) => (
                <option key={k} value={k}>
                  {tp.kinds[k]}
                </option>
              ))}
            </select>

            {kind === 'levelMove' ? (
              <input
                className={styles.trainingLevel}
                type="number"
                min={1}
                max={100}
                inputMode="numeric"
                placeholder={tp.lv}
                aria-label={tp.levelLabel}
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              />
            ) : null}

            {isFullyEvolved ? (
              <p className={styles.fullyEvolvedNote}>{tp.fullyEvolved}</p>
            ) : (
              <div className={styles.guidedWrap}>
                <input
                  className={styles.trainingInput}
                  type="text"
                  role={isGuided ? 'combobox' : undefined}
                  aria-expanded={isGuided ? showDropdown : undefined}
                  aria-controls={isGuided ? listboxId : undefined}
                  aria-autocomplete={isGuided ? 'list' : undefined}
                  aria-activedescendant={
                    showDropdown && guidedOptions[activeIndex]
                      ? `${listboxId}-${activeIndex}`
                      : undefined
                  }
                  maxLength={120}
                  value={label}
                  placeholder={tp.placeholders[kind]}
                  aria-label={tp.stepLabel}
                  disabled={atCap}
                  onFocus={() => {
                    if (isGuided) setDropdownOpen(true)
                  }}
                  onClick={() => {
                    if (isGuided) setDropdownOpen(true)
                  }}
                  onBlur={() => {
                    // Brief delay so clicking a dropdown option registers before closing
                    setTimeout(() => setDropdownOpen(false), 120)
                  }}
                  onChange={(e) => {
                    setLabel(e.target.value)
                    setPickedOption(null)
                    setActiveIndex(0)
                    if (isGuided) setDropdownOpen(true)
                  }}
                  onKeyDown={handleInputKeyDown}
                />
                {showDropdown ? (
                  <ul
                    id={listboxId}
                    role="listbox"
                    className={styles.guidedDropdown}
                  >
                    {guidedOptions.map((opt, idx) => {
                      const isActive = idx === activeIndex
                      return (
                        <li
                          key={opt.key}
                          id={`${listboxId}-${idx}`}
                          role="option"
                          aria-selected={isActive}
                        >
                          <button
                            type="button"
                            tabIndex={-1}
                            className={
                              isActive
                                ? `${styles.guidedOption} ${styles.guidedOptionActive}`
                                : styles.guidedOption
                            }
                            onMouseDown={(e) => {
                              e.preventDefault()
                              handlePickOption(opt)
                            }}
                            onMouseEnter={() => setActiveIndex(idx)}
                          >
                            <span className={styles.guidedPrimary}>
                              {opt.primary}
                            </span>
                            {opt.meta ? (
                              <span className={styles.guidedMeta}>
                                {opt.meta}
                              </span>
                            ) : null}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                ) : null}
              </div>
            )}

            <button
              type="submit"
              className={styles.primaryBtn}
              disabled={atCap || isFullyEvolved || !label.trim()}
            >
              {tp.add}
            </button>

            {kind === 'levelMove' && member.moves.length > 0 ? (
              <label className={styles.trainingSubRow}>
                <span className={styles.fieldLabel}>{tp.forgetMoveLabel}</span>
                <select
                  value={forgetMove}
                  onChange={(e) => setForgetMove(e.target.value)}
                >
                  <option value="">{tp.forgetNone}</option>
                  {member.moves.map((mvSlug) => {
                    const detail = moveDetails[mvSlug]
                    const mvName =
                      detail?.names?.[lang] ||
                      detail?.names?.en ||
                      formatSlug(mvSlug)
                    return (
                      <option key={mvSlug} value={mvSlug}>
                        {mvName}
                      </option>
                    )
                  })}
                </select>
              </label>
            ) : null}

            {(kind === 'levelMove' || kind === 'tm') &&
            nextEvolutions.length > 0 ? (
              <label className={styles.trainingToggle}>
                <input
                  type="checkbox"
                  checked={includeEvolved}
                  onChange={(e) => {
                    setIncludeEvolved(e.target.checked)
                    setActiveIndex(0)
                  }}
                />
                <span>{tp.includeEvolvedMoves}</span>
              </label>
            ) : null}

            {(kind === 'levelMove' || kind === 'tm') && usedVgLabel ? (
              <span className={styles.learnsetNote}>
                {tp.learnsetSource.replace('{edition}', usedVgLabel)}
                {activeMoveLearnset.moves.length === 0
                  ? ` · ${tp.noEditionMoves}`
                  : ''}
              </span>
            ) : null}
          </form>
          {atCap ? <p className={styles.dialogNote}>{tp.capNote}</p> : null}

          {steps.length === 0 ? (
            <p className={styles.dialogEmpty}>{tp.empty}</p>
          ) : (
            <ol className={styles.trainingList}>
              {steps.map((step, idx) => (
                <li
                  key={step.id}
                  className={
                    step.done
                      ? `${styles.trainingStep} ${styles.trainingDone}`
                      : styles.trainingStep
                  }
                >
                  <label className={styles.trainingCheck}>
                    <input
                      type="checkbox"
                      checked={step.done}
                      onChange={() =>
                        setSteps(
                          steps.map((s) =>
                            s.id === step.id ? { ...s, done: !s.done } : s,
                          ),
                        )
                      }
                    />
                    <span className={styles.trainingBadge}>
                      {badgeText(step)}
                    </span>
                    <span className={styles.trainingLabel}>{step.label}</span>
                  </label>
                  <div className={styles.slotActions}>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      disabled={idx === 0}
                      onClick={() => moveStep(idx, -1)}
                      aria-label={`${tp.moveUp}: ${step.label}`}
                      title={tp.moveUp}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={styles.miniBtn}
                      disabled={idx === steps.length - 1}
                      onClick={() => moveStep(idx, 1)}
                      aria-label={`${tp.moveDown}: ${step.label}`}
                      title={tp.moveDown}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className={`${styles.miniBtn} ${styles.removeMini}`}
                      onClick={() =>
                        setSteps(steps.filter((s) => s.id !== step.id))
                      }
                      aria-label={`${tp.delete}: ${step.label}`}
                      title={tp.delete}
                    >
                      ×
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {doneCount > 0 ? (
            <button
              type="button"
              className={styles.trainingClear}
              onClick={() => setSteps(steps.filter((s) => !s.done))}
            >
              {tp.clearCompleted}
            </button>
          ) : null}

          <label className={styles.trainingNotes}>
            <span className={styles.fieldLabel}>{tp.notes}</span>
            <textarea
              className={styles.shareTextarea}
              rows={4}
              maxLength={MAX_NOTES}
              value={notes}
              placeholder={tp.notesPlaceholder}
              onChange={(e) => onUpdate(member.uid, { notes: e.target.value })}
            />
            <span className={styles.trainingCounter}>
              {notes.length} / {MAX_NOTES}
            </span>
          </label>
        </div>
      </div>
    </dialog>
  )
}
