import { useRef, useState } from 'react'
import { LEGAL_LINKS } from '../config/legal'
import styles from './LegalFooter.module.css'

const ITEMS = [
  { key: 'credits', url: '' },
  { key: 'privacy', url: LEGAL_LINKS.privacyUrl },
  { key: 'impressum', url: LEGAL_LINKS.impressumUrl },
]

export function LegalFooter({ t }) {
  const dialogRef = useRef(null)
  const [openKey, setOpenKey] = useState(null)
  const legal = t.legal

  function open(key) {
    setOpenKey(key)
    // Native modal dialog: focus trap, Escape to close and focus return come built in
    dialogRef.current?.showModal()
  }

  function close() {
    dialogRef.current?.close()
  }

  const page = openKey ? legal[openKey] : null

  return (
    <div className={styles.bottom}>
      {/* Standout link to the public source repo, in its own row above the legal links */}
      <div className={styles.githubRow}>
        <a
          className={styles.githubBtn}
          href="https://github.com/alirusta/pokedex"
          target="_blank"
          rel="noopener noreferrer"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
          </svg>
          <span>{t.githubCta}</span>
        </a>
      </div>

      <footer className={styles.footer}>
        <p className={styles.line}>
          <span>{legal.fanProject}</span>
          {ITEMS.map(({ key, url }) => (
            <span key={key} className={styles.item}>
              <span aria-hidden="true">·</span>
              {url ? (
                <a
                  className={styles.link}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {legal[key].label}
                </a>
              ) : (
                <button
                  type="button"
                  className={styles.link}
                  aria-haspopup="dialog"
                  onClick={() => open(key)}
                >
                  {legal[key].label}
                </button>
              )}
            </span>
          ))}
        </p>

        <dialog
          ref={dialogRef}
          className={styles.dialog}
          aria-labelledby="legal-dialog-title"
          onClose={() => setOpenKey(null)}
          // Clicks on the backdrop land on the dialog element itself
          onClick={(e) => e.target === e.currentTarget && close()}
        >
          {page && (
            <div className={styles.content}>
              <h2 id="legal-dialog-title" className={styles.title}>
                {page.title}
              </h2>
              {page.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              <button type="button" className={styles.close} onClick={close}>
                {legal.close}
              </button>
            </div>
          )}
        </dialog>
      </footer>
    </div>
  )
}
