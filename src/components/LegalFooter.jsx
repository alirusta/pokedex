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
  )
}
