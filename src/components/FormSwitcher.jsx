import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import styles from './FormSwitcher.module.css'

/**
 * Picks which form pills fit on one line.
 * Returns indexes into `forms` (already priority-sorted), or null when all fit.
 * The active form is always kept visible so users can see what is selected.
 */
function pickVisible(widths, available, gap, moreWidth, activeIndex) {
  const total =
    widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1)
  if (total <= available) return null

  // Room left after the "+N more" button, with the active pill reserved up front
  const budget = available - moreWidth
  let used = activeIndex >= 0 ? widths[activeIndex] + gap : 0
  const visible = activeIndex >= 0 ? [activeIndex] : []
  for (let i = 0; i < widths.length; i++) {
    if (i === activeIndex) continue
    if (used + widths[i] + gap > budget) break
    visible.push(i)
    used += widths[i] + gap
  }
  // Keep priority order; a promoted active form naturally lands last
  return visible.sort((a, b) => a - b)
}

/**
 * Single-line row of form pills (Base, Mega, Gigantamax, ...).
 * Forms that don't fit move into a "+N more ▾" dropdown.
 */
export default function FormSwitcher({
  forms,
  activeSlug,
  disabled,
  label,
  moreLabel,
  onSelect,
}) {
  const rowRef = useRef(null)
  const measureRef = useRef(null)
  const menuRef = useRef(null)
  const [visible, setVisible] = useState(null) // null = everything fits
  const [open, setOpen] = useState(false)
  const activeIndex = forms.findIndex((f) => f.slug === activeSlug)

  // Measure the hidden copy of all pills against the row width, on every resize
  useLayoutEffect(() => {
    const row = rowRef.current
    const measure = measureRef.current
    if (!row || !measure) return undefined
    const update = () => {
      const nodes = [...measure.children]
      const moreWidth = nodes.pop().offsetWidth + 1 // last child is the "+N more" pill
      const widths = nodes.map((n) => n.offsetWidth + 1) // +1 guards against subpixel rounding
      const gap = parseFloat(getComputedStyle(measure).columnGap) || 0
      setVisible(
        pickVisible(widths, row.clientWidth, gap, moreWidth, activeIndex),
      )
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(row)
    return () => observer.disconnect()
  }, [forms, activeIndex, label])

  // Close the dropdown on outside click or Escape
  useEffect(() => {
    if (!open) return undefined
    const onPointer = (e) => {
      if (!menuRef.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const shown = visible ? visible.map((i) => forms[i]) : forms
  const hidden = visible ? forms.filter((_, i) => !visible.includes(i)) : []

  const pill = (form) => {
    const active = form.slug === activeSlug
    return (
      <button
        key={form.slug}
        type="button"
        className={`${styles.pill} ${active ? styles.pillActive : ''}`}
        aria-pressed={active}
        disabled={disabled && !active}
        onClick={() => !active && onSelect(form.slug)}
      >
        {form.label}
      </button>
    )
  }

  return (
    <div className={styles.wrap}>
      {/* Invisible single-line copy clipped inside wrap so bayInner never gains horizontal scrollWidth */}
      <div className={styles.measureClip} aria-hidden="true">
        <div ref={measureRef} className={`${styles.row} ${styles.measure}`}>
          {forms.map((f) => (
            <span key={f.slug} className={styles.pill}>
              {f.label}
            </span>
          ))}
          <span className={styles.pill}>{moreLabel(forms.length)} ▾</span>
        </div>
      </div>

      <div ref={rowRef} className={styles.row} role="group" aria-label={label}>
        {shown.map(pill)}
        {hidden.length > 0 && (
          <div ref={menuRef} className={styles.moreWrap}>
            <button
              type="button"
              className={styles.pill}
              aria-haspopup="true"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              {moreLabel(hidden.length)} ▾
            </button>
            {open && (
              <ul className={styles.menu}>
                {hidden.map((f) => (
                  <li key={f.slug}>
                    <button
                      type="button"
                      className={styles.menuItem}
                      disabled={disabled}
                      onClick={() => {
                        setOpen(false)
                        onSelect(f.slug)
                      }}
                    >
                      {f.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
