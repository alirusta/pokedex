import { useEffect, useId, useRef } from 'react'
import { onRotomPulse, useRotomBusy } from '../services/rotomActivity'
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

const LENS_MUTED = {
  filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.45)) brightness(1)',
  transform: 'scale(1)',
}
const LENS_BRIGHT = {
  filter: 'drop-shadow(0 0 14px rgba(125,211,252,0.95)) brightness(1.25)',
  transform: 'scale(1.05)',
}
// Fast bloom (~35% of 800ms), then a slow ease back to muted
const LENS_PULSE = [
  { ...LENS_MUTED, easing: 'ease-out' },
  { ...LENS_BRIGHT, offset: 0.35, easing: 'ease-in-out' },
  LENS_MUTED,
]
// Every wave starts and ends muted, so stopping at a wave end never snaps
const LENS_BREATH = [
  { ...LENS_MUTED, easing: 'ease-in-out' },
  { ...LENS_BRIGHT, easing: 'ease-in-out' },
  LENS_MUTED,
]

function lensCanAnimate(el) {
  return (
    el?.offsetParent &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

// Blue sensor lens: glows on every scan and breathes while PokéAPI is slow
export function RotomLens({ isLoading = false }) {
  const busy = useRotomBusy() || isLoading
  const gradientId = useId()
  const svgRef = useRef(null)

  useEffect(
    () =>
      onRotomPulse(() => {
        const el = svgRef.current
        if (lensCanAnimate(el)) el.animate(LENS_PULSE, { duration: 800 })
      }),
    [],
  )

  useEffect(() => {
    const el = svgRef.current
    if (!busy || !lensCanAnimate(el)) return
    const breath = el.animate(LENS_BREATH, {
      duration: 1100,
      iterations: Infinity,
    })
    return () => {
      // Let the current wave fade out instead of cutting it off
      const wave = breath.effect.getComputedTiming().currentIteration ?? 0
      breath.effect.updateTiming({ iterations: wave + 1 })
    }
  }, [busy])

  useEffect(
    () => () =>
      svgRef.current?.getAnimations().forEach((anim) => anim.cancel()),
    [],
  )

  return (
    <div className={styles.lensWrap} aria-hidden="true">
      <svg viewBox="0 0 64 64" ref={svgRef} className={styles.lensSvg}>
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
