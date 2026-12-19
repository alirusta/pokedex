import { useEffect, useRef } from 'react'
import { RotomIcon } from './SearchBar'
import footer from './LegalFooter.module.css'
import styles from './RotomOverheatModal.module.css'

// Easter egg shown when Rotom's scan cooldown hits its 5 s cap; only its button dismisses it
export function RotomOverheatModal({ t, open, onClose }) {
  const dialogRef = useRef(null)
  const copy = t.rotomOverheat

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && dialog && !dialog.open) dialog.showModal()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      className={footer.dialog}
      aria-labelledby="rotom-overheat-title"
      onClose={onClose}
      // Unskippable: Escape does nothing, and there is no backdrop close
      onCancel={(event) => event.preventDefault()}
    >
      <div className={[footer.content, styles.content].join(' ')}>
        <span className={styles.icon} aria-hidden="true">
          <RotomIcon excited />
        </span>
        <h2 id="rotom-overheat-title" className={footer.title}>
          {copy.title}
        </h2>
        <p>{copy.body}</p>
        <button
          type="button"
          className={footer.close}
          onClick={() => dialogRef.current.close()}
        >
          {copy.button}
        </button>
      </div>
    </dialog>
  )
}
