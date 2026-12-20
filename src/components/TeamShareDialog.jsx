import { useEffect, useMemo, useRef, useState } from 'react'
import {
  copyTextToClipboard,
  exportTeamToShowdown,
  parseShowdownTeam,
} from '../services/teamShare'
import styles from './TeamLab.module.css'

/**
 * Native <dialog> for Pokémon Showdown-compatible team Export and Import.
 */
export function TeamShareDialog({
  team,
  t,
  onImportNew,
  onReplaceCurrent,
  onClose,
}) {
  const dialogRef = useRef(null)
  const [tab, setTab] = useState('export')
  const [copied, setCopied] = useState(false)
  const [importText, setImportText] = useState('')
  const [importName, setImportName] = useState('')
  const [error, setError] = useState(null)

  const exportText = useMemo(() => exportTeamToShowdown(team), [team])

  useEffect(() => {
    const el = dialogRef.current
    if (!el) return
    if (!el.open) el.showModal()
    return () => {
      if (el.open) el.close()
    }
  }, [])

  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), 1800)
    return () => clearTimeout(timer)
  }, [copied])

  async function handleCopy() {
    if (!exportText) return
    const ok = await copyTextToClipboard(exportText)
    if (ok) setCopied(true)
  }

  function handleImport(mode) {
    const { members } = parseShowdownTeam(importText)
    if (!members.length) {
      setError(t.lab.importError)
      return
    }
    setError(null)
    if (mode === 'new') {
      const cleanName = importName.trim().slice(0, 40) || t.lab.importedTeamName
      onImportNew(cleanName, members)
    } else {
      onReplaceCurrent(members)
    }
    onClose()
  }

  function handleBackdropClick(e) {
    if (e.target === dialogRef.current) onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-label={t.lab.exportImport}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={handleBackdropClick}
    >
      <div className={styles.dialogInner}>
        <div className={styles.dialogHeader}>
          <h2 className={styles.dialogTitle}>{t.lab.exportImport}</h2>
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
          className={styles.matrixToggle}
          role="tablist"
          aria-label={t.lab.exportImport}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'export'}
            className={
              tab === 'export'
                ? styles.matrixTab + ' ' + styles.matrixTabActive
                : styles.matrixTab
            }
            onClick={() => {
              setTab('export')
              setError(null)
            }}
          >
            {t.lab.exportTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'import'}
            className={
              tab === 'import'
                ? styles.matrixTab + ' ' + styles.matrixTabActive
                : styles.matrixTab
            }
            onClick={() => {
              setTab('import')
              setError(null)
            }}
          >
            {t.lab.importTab}
          </button>
        </div>

        {tab === 'export' ? (
          <div className={styles.shareBody}>
            <p className={styles.dialogNote}>{t.lab.exportHint}</p>
            <textarea
              className={styles.shareTextarea}
              readOnly
              value={exportText || t.lab.exportEmpty}
              aria-label={t.lab.exportTab}
              rows={10}
              onFocus={(e) => {
                if (exportText) e.target.select()
              }}
            />
            <div className={styles.shareActions}>
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={!exportText}
                onClick={handleCopy}
              >
                {copied ? t.lab.copied : t.lab.copyPaste}
              </button>
              <button type="button" onClick={onClose}>
                {t.lab.close}
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.shareBody}>
            <label className={styles.shareField}>
              <span className={styles.fieldLabel}>{t.lab.renamePrompt}</span>
              <input
                type="text"
                className={styles.dialogSearch}
                value={importName}
                maxLength={40}
                placeholder={t.lab.importedTeamName}
                onChange={(e) => setImportName(e.target.value)}
              />
            </label>
            <textarea
              className={styles.shareTextarea}
              value={importText}
              placeholder={t.lab.importPlaceholder}
              aria-label={t.lab.importTab}
              rows={9}
              onChange={(e) => {
                setImportText(e.target.value)
                if (error) setError(null)
              }}
            />
            {error ? (
              <p className={styles.shareError} role="alert">
                {error}
              </p>
            ) : null}
            <div className={styles.shareActions}>
              <button
                type="button"
                className={styles.primaryBtn}
                disabled={!importText.trim()}
                onClick={() => handleImport('new')}
              >
                {t.lab.importAsNew}
              </button>
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={() => handleImport('replace')}
              >
                {t.lab.replaceCurrent}
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  )
}
