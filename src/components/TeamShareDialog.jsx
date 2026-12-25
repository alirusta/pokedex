import { useEffect, useMemo, useRef, useState } from 'react'
import {
  copyTextToClipboard,
  exportAllTeamsToShowdown,
  exportTeamToShowdown,
  MAX_BACKUP_BYTES,
  parseShowdownMultiTeam,
  parseShowdownTeam,
  parseTeamsBackupJson,
} from '../services/teamShare'
import { downloadText } from '../services/download'
import { backupErrorText, backupSummary } from './backupText'
import styles from './TeamLab.module.css'

function fileSlug(name) {
  return (
    String(name ?? '')
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'team'
  )
}

/**
 * Native <dialog> for Pokémon Showdown-compatible team Export and Import,
 * multi-team backups, JSON backups, and file upload.
 */
export function TeamShareDialog({
  team,
  teams,
  t,
  onImportNew,
  onReplaceCurrent,
  onImportTeams,
  onReplaceAllTeams,
  backup,
  onClose,
}) {
  const dialogRef = useRef(null)
  const fileRef = useRef(null)
  const [tab, setTab] = useState('export')
  const [copied, setCopied] = useState(false)
  const [importText, setImportText] = useState('')
  const [importName, setImportName] = useState('')
  const [error, setError] = useState(null)
  const [confirmReplaceAll, setConfirmReplaceAll] = useState(false)

  const exportText = useMemo(() => exportTeamToShowdown(team), [team])
  const allTeams = teams ?? [team]

  // JSON backups start with "{"; Showdown backups use "===" headers
  const detected = useMemo(() => {
    const text = importText.trim()
    if (!text) return null
    if (text.startsWith('{') || text.startsWith('[')) {
      const res = parseTeamsBackupJson(text)
      if (res.error) return { kind: 'jsonError', error: res.error }
      return { kind: 'multi', source: 'json', ...res }
    }
    const multi = parseShowdownMultiTeam(text)
    if (multi.isMulti) {
      return {
        kind: 'multi',
        source: 'showdown',
        teams: multi.teams,
        skipped: multi.totalSkipped,
      }
    }
    const single = parseShowdownTeam(text)
    return { kind: 'single', members: single.members, skipped: single.skipped }
  }, [importText])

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
    const members = detected?.kind === 'single' ? detected.members : []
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

  function handleMultiImport(mode) {
    if (detected?.kind !== 'multi' || !detected.teams.length) return
    const imported = detected.teams.map((tm) => ({
      ...tm,
      name: tm.name || t.lab.importedTeamName,
    }))
    if (mode === 'replace')
      onReplaceAllTeams(imported, detected.activeIndex ?? 0)
    else onImportTeams(imported)
    onClose()
  }

  function handleRestore() {
    backup.restore(detected)
    onClose()
  }

  async function handleFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setConfirmReplaceAll(false)
    if (file.size > MAX_BACKUP_BYTES) {
      setImportText('')
      setError(t.lab.fileTooLarge)
      return
    }
    try {
      const text = await file.text()
      setImportText(text)
      setError(null)
    } catch {
      setImportText('')
      setError(t.lab.fileReadError)
    }
  }

  function handleBackdropClick(e) {
    if (e.target === dialogRef.current) onClose()
  }

  const skipped = detected?.skipped ?? 0
  const skippedNote =
    skipped > 0 ? (
      <p className={styles.dialogNote} role="status">
        {t.lab.skippedNotice.replace('{count}', String(skipped))}
      </p>
    ) : null

  let importActions
  if (detected?.kind === 'multi') {
    const count = detected.teams.length
    const pokemon = detected.teams.reduce(
      (sum, tm) => sum + tm.members.length,
      0,
    )
    // A version 2 file also carries Favorites, the Trainer Card and avatars
    const full =
      detected.source === 'json' &&
      Boolean(detected.favorites || detected.trainerCard || detected.avatars)
    importActions = (
      <>
        {detected.source === 'json' ? (
          <ul className={styles.detectedSummary} role="status">
            {backupSummary(detected, t).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : (
          <p className={styles.detectedSummary} role="status">
            {t.lab.detectedTeams
              .replace('{count}', String(count))
              .replace('{pokemon}', String(pokemon))}
          </p>
        )}
        {skippedNote}
        {confirmReplaceAll ? (
          <div className={styles.shareActions} role="group">
            <span className={styles.confirmText}>
              {full ? t.backup.confirm : t.lab.replaceAllConfirm}
            </span>
            <button
              type="button"
              className={styles.dangerBtn}
              onClick={
                full ? handleRestore : () => handleMultiImport('replace')
              }
            >
              {full ? t.backup.restoreFull : t.lab.replaceAllTeams}
            </button>
            <button type="button" onClick={() => setConfirmReplaceAll(false)}>
              {t.lab.cancel}
            </button>
          </div>
        ) : (
          <div className={styles.shareActions}>
            {full ? (
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => setConfirmReplaceAll(true)}
              >
                {t.backup.restoreFull}
              </button>
            ) : null}
            <button
              type="button"
              className={full ? undefined : styles.primaryBtn}
              disabled={!count}
              onClick={() => handleMultiImport('new')}
            >
              {full ? t.backup.teamsOnly : t.lab.importAllNew}
            </button>
            {full ? null : (
              <button
                type="button"
                disabled={!count}
                onClick={() => setConfirmReplaceAll(true)}
              >
                {t.lab.replaceAllTeams}
              </button>
            )}
          </div>
        )}
      </>
    )
  } else {
    const canImport = detected?.kind === 'single' && detected.members.length > 0
    importActions = (
      <>
        {skippedNote}
        <div className={styles.shareActions}>
          <button
            type="button"
            className={styles.primaryBtn}
            disabled={!canImport}
            onClick={() => handleImport('new')}
          >
            {t.lab.importAsNew}
          </button>
          <button
            type="button"
            disabled={!canImport}
            onClick={() => handleImport('replace')}
          >
            {t.lab.replaceCurrent}
          </button>
        </div>
      </>
    )
  }

  const shownError =
    error ??
    (detected?.kind === 'jsonError' ? backupErrorText(detected.error, t) : null)

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog + ' ' + styles.shareDialog}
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
              <button
                type="button"
                disabled={!exportText}
                onClick={() =>
                  downloadText(
                    exportText,
                    fileSlug(team.name) + '.txt',
                    'text/plain',
                  )
                }
              >
                {t.lab.downloadTxt}
              </button>
              <button
                type="button"
                disabled={!allTeams.some((tm) => tm.members.length)}
                onClick={() =>
                  downloadText(
                    exportAllTeamsToShowdown(allTeams),
                    'pokedex-teams.txt',
                    'text/plain',
                  )
                }
              >
                {t.lab.exportAllTxt}
              </button>
              <button type="button" onClick={backup.download}>
                {t.backup.download}
              </button>
              <button type="button" onClick={onClose}>
                {t.lab.close}
              </button>
            </div>
            <p className={styles.dialogNote}>{t.backup.includes}</p>
          </div>
        ) : (
          <div className={styles.shareBody}>
            {detected?.kind === 'multi' ? null : (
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
            )}
            <textarea
              className={styles.shareTextarea}
              value={importText}
              placeholder={t.lab.importPlaceholder}
              aria-label={t.lab.importTab}
              rows={6}
              onChange={(e) => {
                setImportText(e.target.value)
                setConfirmReplaceAll(false)
                if (error) setError(null)
              }}
            />
            <div className={styles.shareActions}>
              <button type="button" onClick={() => fileRef.current?.click()}>
                {t.lab.uploadFile}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.json,text/plain,application/json"
                className={styles.hiddenFile}
                aria-label={t.lab.uploadFile}
                tabIndex={-1}
                onChange={handleFile}
              />
            </div>
            {shownError ? (
              <p className={styles.shareError} role="alert">
                {shownError}
              </p>
            ) : null}
            {importActions}

            <details className={styles.importGuide}>
              <summary>{t.lab.howToImport}</summary>
              <ol>
                <li>
                  <strong>{t.lab.guideShowdownTitle}</strong>{' '}
                  {t.lab.guideShowdown}
                </li>
                <li>
                  <strong>{t.lab.guidePkhexTitle}</strong> {t.lab.guidePkhex}
                </li>
                <li>
                  <strong>{t.lab.guideBackupTitle}</strong> {t.lab.guideBackup}
                </li>
                <li>
                  <strong>{t.lab.guideStockTitle}</strong> {t.lab.guideStock}
                </li>
              </ol>
            </details>
          </div>
        )}
      </div>
    </dialog>
  )
}
