import { useEffect, useId, useRef } from 'react'
import { useRotomBusy } from '../services/rotomActivity'
import styles from './RotomHardware.module.css'

const INPUT_TARGETS = 'button, input, select, textarea, summary, [role="tab"]'
const LED_GLOW = [
  {
    filter: 'brightness(1)',
    boxShadow: 'inset 2px 2px 3px rgba(255,255,255,0.55)',
  },
  {
    filter: 'brightness(1.45)',
    boxShadow:
      'inset 2px 2px 3px rgba(255,255,255,0.7), 0 0 8px 1px currentColor',
  },
  {
    filter: 'brightness(1)',
    boxShadow: 'inset 2px 2px 3px rgba(255,255,255,0.55)',
  },
]

// Blue sensor lens: scans while any PokéAPI request is in flight
export function RotomLens({ isLoading = false }) {
  const busy = useRotomBusy() || isLoading
  const gradientId = useId()
  return (
    <div className={styles.lensWrap} aria-hidden="true">
      <svg
        viewBox="0 0 64 64"
        className={`${styles.lensSvg} ${busy ? styles.lensBusy : ''}`}
      >
        <defs>
          <radialGradient id={gradientId} cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#bae6fd" />
            <stop offset="45%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#0369a1" />
          </radialGradient>
        </defs>
        <circle
          cx="32"
          cy="32"
          r="30"
          fill="#f1f5f9"
          stroke="#1e293b"
          strokeWidth="3"
        />
        <circle
          cx="32"
          cy="32"
          r="24"
          fill={`url(#${gradientId})`}
          stroke="#0c4a6e"
          strokeWidth="2"
        />
        <ellipse
          cx="24"
          cy="22"
          rx="7"
          ry="4.5"
          fill="rgba(255,255,255,0.72)"
          transform="rotate(-24 24 22)"
        />
      </svg>
    </div>
  )
}

// Red / yellow / green LEDs: brief staggered glow on any user input in the app
export function RotomLeds() {
  const ledsRef = useRef(null)
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let last = 0
    function pulse(event) {
      const leds = ledsRef.current
      if (motion.matches || !leds?.offsetParent) return
      if (!(event.target instanceof Element)) return
      if (!event.target.closest(INPUT_TARGETS)) return
      // Typing fires per key; keep it a gentle flicker, never a strobe
      const now = performance.now()
      if (now - last < 160) return
      last = now
      for (const led of leds.children) {
        led.animate(LED_GLOW, {
          duration: 250 + Math.random() * 130,
          delay: Math.random() * 140,
          easing: 'ease-in-out',
        })
      }
    }
    document.addEventListener('click', pulse, true)
    document.addEventListener('input', pulse, true)
    return () => {
      document.removeEventListener('click', pulse, true)
      document.removeEventListener('input', pulse, true)
    }
  }, [])

  return (
    <div ref={ledsRef} className={styles.leds} aria-hidden="true">
      <span className={`${styles.led} ${styles.ledRed}`} />
      <span className={`${styles.led} ${styles.ledYellow}`} />
      <span className={`${styles.led} ${styles.ledGreen}`} />
    </div>
  )
}

// Shared chassis header strip for wide views (Team Lab, fullscreen viewer)
export function RotomChassisTop({ title, children }) {
  return (
    <div className={styles.chassisTop}>
      <div className={styles.cluster}>
        <RotomLens />
        <RotomLeds />
      </div>
      {title ? <span className={styles.chassisTitle}>{title}</span> : null}
      {children}
    </div>
  )
}
