import { useEffect, useRef } from 'react'
import { triggerRotomPulse } from '../services/rotomActivity'
import { useBezelLight } from '../hooks/useBezelLight'
import { RotomLeds, RotomLens } from './RotomHardware'
import styles from './PokedexShell.module.css'

/**
 * Hardware shell styled after a classic red Pokédex.
 * Shows a compact closed state with the search bar, then smoothly unfolds
 * the display bay when a Pokémon is loaded.
 */
const pad = (id) => String(id).padStart(3, '0')

export function PokedexShell({
  isMuted,
  onToggleMute,
  t,
  isLoading,
  isOpen,
  // Widens the shell on desktop without unfolding the display bay
  isWide = isOpen,
  onClose,
  prevId,
  nextId,
  onNavigate,
  onRandom,
  // Optional overrides so Items mode can show ◀ / ▶ instead of Pokédex numbers
  navLabels = null,
  searchSlot,
  screenSlot,
}) {
  // On open, center the expanded shell once the 420 ms unfold settles;
  // taller than the viewport, align its top instead so the top bar stays visible
  const shellRef = useRef(null)
  useBezelLight(shellRef)
  useEffect(() => {
    if (!isOpen) return
    const timer = setTimeout(() => {
      const shell = shellRef.current
      if (!shell) return
      const reduce = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches
      shell.scrollIntoView({
        block: shell.offsetHeight <= window.innerHeight ? 'center' : 'start',
        behavior: reduce ? 'auto' : 'smooth',
      })
    }, 450)
    return () => clearTimeout(timer)
  }, [isOpen])

  return (
    <main
      ref={shellRef}
      className={`${styles.shell} ${isOpen ? '' : styles.shellClosed} ${
        isWide ? styles.shellWide : ''
      }`}
    >
      <div className={styles.topBar}>
        <div className={styles.hardwareCluster}>
          <RotomLens
            isLoading={isLoading}
            onReset={isOpen ? onClose : triggerRotomPulse}
            resetLabel={t.lensResetAria}
          />
          <RotomLeds />
        </div>

        <div className={styles.controlsCluster}>
          {onRandom && (
            <button
              type="button"
              className={styles.muteBtn}
              aria-label={navLabels?.random ?? t.randomAria}
              title={t.randomLabel}
              onClick={onRandom}
              disabled={isLoading}
            >
              <svg
                className={styles.muteIcon}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="18" height="18" rx="4.5" />
                <circle
                  cx="8.6"
                  cy="8.6"
                  r="1.7"
                  fill="currentColor"
                  stroke="none"
                />
                <circle
                  cx="15.4"
                  cy="8.6"
                  r="1.7"
                  fill="currentColor"
                  stroke="none"
                />
                <circle
                  cx="8.6"
                  cy="15.4"
                  r="1.7"
                  fill="currentColor"
                  stroke="none"
                />
                <circle
                  cx="15.4"
                  cy="15.4"
                  r="1.7"
                  fill="currentColor"
                  stroke="none"
                />
              </svg>
            </button>
          )}
          {/* Global sound mute toggle persisted in localStorage */}
          <button
            type="button"
            className={`${styles.muteBtn} ${isMuted ? styles.muteBtnMuted : ''}`}
            aria-pressed={isMuted}
            aria-label={isMuted ? t.soundOffAria : t.soundOnAria}
            title={isMuted ? t.soundOffAria : t.soundOnAria}
            onClick={onToggleMute}
          >
            {isMuted ? (
              <svg
                className={styles.muteIcon}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg
                className={styles.muteIcon}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>
        </div>
      </div>

      <div className={styles.body}>
        <header className={styles.header}>
          <h1 className={styles.title}>
            {/* Small Poké Ball marks flanking the title, decorative only */}
            <span className={styles.titleMark} aria-hidden="true" />
            <span>{t.title}</span>
            <span className={styles.titleMark} aria-hidden="true" />
          </h1>
          {!isOpen && <p className={styles.subtitle}>{t.subtitle}</p>}
        </header>

        {searchSlot}
      </div>

      {/* Hinge seam: the display bay below unfolds from here */}
      <div className={styles.hinge} aria-hidden="true">
        <span className={styles.hingeNotch} />
        <span className={styles.hingeNotch} />
      </div>

      {/* Display bay: closed (0 height) until a Pokémon is found.
          inert + aria-hidden keep the hidden card out of tab order and screen readers. */}
      <section
        className={`${styles.bay} ${isOpen ? styles.bayOpen : ''}`}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className={styles.bayInner}>
          <div className={styles.flap}>
            {screenSlot && (
              <div className={styles.bezel}>
                <div className={styles.bezelTop}>
                  <div className={styles.bezelDots} aria-hidden="true">
                    <span className={styles.bezelDot} />
                    <span className={styles.bezelDot} />
                  </div>
                  <button
                    type="button"
                    className={styles.closeBtn}
                    onClick={onClose}
                    aria-label={t.closeScreenAria}
                  >
                    <span aria-hidden="true">×</span>
                    <span>{t.closeScreen}</span>
                  </button>
                </div>

                <div className={styles.screen}>{screenSlot}</div>

                <div className={styles.bezelBottom}>
                  <span className={styles.powerDot} aria-hidden="true" />
                  {prevId && (
                    <nav
                      className={styles.dexNav}
                      aria-label={navLabels?.nav ?? 'Pokédex'}
                    >
                      <button
                        type="button"
                        className={styles.navBtn}
                        onClick={() => onNavigate(prevId)}
                        disabled={isLoading}
                        aria-label={
                          navLabels?.prev ??
                          t.prevAria.replace('{id}', pad(prevId))
                        }
                      >
                        {navLabels ? '◀' : `◀ #${pad(prevId)}`}
                      </button>
                      <button
                        type="button"
                        className={styles.navBtn}
                        onClick={onRandom}
                        disabled={isLoading}
                        aria-label={navLabels?.random ?? t.randomAria}
                      >
                        {t.randomLabel}
                      </button>
                      <button
                        type="button"
                        className={styles.navBtn}
                        onClick={() => onNavigate(nextId)}
                        disabled={isLoading}
                        aria-label={
                          navLabels?.next ??
                          t.nextAria.replace('{id}', pad(nextId))
                        }
                      >
                        {navLabels ? '▶' : `#${pad(nextId)} ▶`}
                      </button>
                    </nav>
                  )}
                  <div className={styles.speaker} aria-hidden="true">
                    <span className={styles.speakerSlit} />
                    <span className={styles.speakerSlit} />
                    <span className={styles.speakerSlit} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
