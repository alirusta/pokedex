import { useEffect, useRef, useState } from 'react'
import { StatsLegend } from './CompetitiveStats'
import styles from './QuickGuideDialog.module.css'

const TABS = ['pokedex', 'teamLab', 'battleArena', 'data']

// Native <dialog> with one short tab per mode plus where saved data lives
export function QuickGuideDialog({ mode, t, onDownload, onClose }) {
  const dialogRef = useRef(null)
  const [tab, setTab] = useState(mode)

  useEffect(() => {
    const el = dialogRef.current
    if (el && !el.open) el.showModal()
  }, [])

  const label = (key) => (key === 'data' ? t.guide.dataTab : t.lab[key])

  function handleTabKey(e) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]
    setTab(next)
    document.getElementById(`guide-tab-${next}`)?.focus()
  }

  // close() first, so the browser hands focus back to the "?" button
  const close = () => dialogRef.current?.close()

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="guide-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className={styles.inner}>
        <div className={styles.header}>
          <h2 id="guide-title" className={styles.title}>
            {t.guide.title}
          </h2>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={close}
            aria-label={t.lab.close}
          >
            ×
          </button>
        </div>

        <div
          className={styles.tabs}
          role="tablist"
          aria-label={t.guide.title}
          onKeyDown={handleTabKey}
        >
          {TABS.map((key) => (
            <button
              key={key}
              id={`guide-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={tab === key}
              aria-controls="guide-panel"
              tabIndex={tab === key ? 0 : -1}
              className={styles.tab}
              onClick={() => setTab(key)}
            >
              {label(key)}
            </button>
          ))}
        </div>

        <div
          id="guide-panel"
          className={styles.panel}
          role="tabpanel"
          aria-labelledby={`guide-tab-${tab}`}
          tabIndex={0}
        >
          <ul className={styles.tips}>
            {t.guide[tab].map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
          {tab === 'teamLab' && <StatsLegend legend={t.lab.statsLegend} />}
          {tab === 'data' && (
            <>
              <button
                type="button"
                className={styles.download}
                onClick={onDownload}
              >
                {t.backup.download}
              </button>
              <p className={styles.note}>{t.guide.restoreHint}</p>
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}
