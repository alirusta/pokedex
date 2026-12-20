import { useEffect, useRef, useState } from 'react'
import {
  MAX_NOTES,
  MAX_TRAINING_STEPS,
  TRAINING_KINDS,
  clampLevel,
  makeId,
} from '../services/teams'
import styles from './TeamLab.module.css'

/**
 * Native <dialog> with an ordered training checklist and personal notes for one team member.
 */
export function TrainingPlanDialog({
  member,
  name,
  spriteSrc,
  t,
  onUpdate,
  onClose,
}) {
  const dialogRef = useRef(null)
  const [kind, setKind] = useState('evolution')
  const [label, setLabel] = useState('')
  const [level, setLevel] = useState('')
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

  const setSteps = (next) => onUpdate(member.uid, { trainingPlan: next })

  function handleAdd(e) {
    e.preventDefault()
    const clean = label.trim()
    if (!clean || atCap) return
    const stepLevel =
      kind === 'levelMove' && level.trim() !== '' ? clampLevel(level) : null
    setSteps([
      ...steps,
      { id: makeId(), kind, label: clean, level: stepLevel, done: false },
    ])
    setLabel('')
    setLevel('')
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

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label={`${tp.title}: ${name}`}
      onCancel={(e) => {
        e.preventDefault()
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
              className={styles.trainingSprite}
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
              onChange={(e) => setKind(e.target.value)}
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
            <input
              className={styles.trainingInput}
              type="text"
              maxLength={120}
              value={label}
              placeholder={tp.placeholders[kind]}
              aria-label={tp.stepLabel}
              disabled={atCap}
              onChange={(e) => setLabel(e.target.value)}
            />
            <button
              type="submit"
              className={styles.primaryBtn}
              disabled={atCap || !label.trim()}
            >
              {tp.add}
            </button>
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
