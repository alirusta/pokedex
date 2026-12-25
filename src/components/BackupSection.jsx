import { useRef, useState } from 'react'
import { MAX_BACKUP_BYTES, parseTeamsBackupJson } from '../services/teamShare'
import { backupErrorText, backupSummary } from './backupText'
import styles from './TrainerCardDialog.module.css'

// Download / restore of the full JSON backup, shown inside the Trainer Card
export function BackupSection({ backup, t }) {
  const b = t.backup
  const fileRef = useRef(null)
  const [pending, setPending] = useState(null)
  const [status, setStatus] = useState(null)

  async function handleFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setPending(null)
    setStatus(null)
    let parsed
    try {
      parsed =
        file.size > MAX_BACKUP_BYTES
          ? { error: 'tooLarge' }
          : parseTeamsBackupJson(await file.text())
    } catch {
      setStatus({ error: true, text: t.lab.fileReadError })
      return
    }
    if (parsed.error) {
      setStatus({ error: true, text: backupErrorText(parsed.error, t) })
    } else {
      setPending(parsed)
    }
  }

  function apply() {
    backup.restore(pending)
    setPending(null)
    setStatus({ error: false, text: b.restored })
  }

  return (
    <section className={styles.backup} aria-labelledby="backup-title">
      <h3 id="backup-title" className={styles.caseTitle}>
        {b.heading}
      </h3>
      <p className={styles.backupNote}>{b.includes}</p>
      <div className={styles.backupActions}>
        <button type="button" onClick={backup.download}>
          {b.download}
        </button>
        <button type="button" onClick={() => fileRef.current?.click()}>
          {b.restore}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={handleFile}
        />
      </div>
      {pending && (
        <div className={styles.backupPreview}>
          <ul>
            {backupSummary(pending, t).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p>{b.confirm}</p>
          <div className={styles.backupActions}>
            <button type="button" className={styles.confirmBtn} onClick={apply}>
              {b.restoreFull}
            </button>
            <button type="button" onClick={() => setPending(null)}>
              {t.lab.cancel}
            </button>
          </div>
        </div>
      )}
      {status && (
        <p
          className={status.error ? styles.backupError : styles.backupOk}
          role={status.error ? 'alert' : 'status'}
        >
          {status.text}
        </p>
      )}
    </section>
  )
}
