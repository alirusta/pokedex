import { useId, useState } from 'react'
import { BADGE_META } from '../services/trainerCard'
import styles from './TrainerCardDialog.module.css'

// Palette per motif: [rim light, rim dark, enamel light, enamel dark, accent]
const PALETTES = {
  gymMedal: ['#fde68a', '#92400e', '#fbbf24', '#b45309', '#fff7ed'],
  iceCrystal: ['#e0f2fe', '#0369a1', '#7dd3fc', '#1d4ed8', '#ffffff'],
  fistCrest: ['#fcd34d', '#78350f', '#b45309', '#451a03', '#fef3c7'],
  ghostOrb: ['#ddd6fe', '#4c1d95', '#7c3aed', '#2e1065', '#f5f3ff'],
  darkMoon: ['#cbd5e1', '#1e1b4b', '#312e81', '#020617', '#facc15'],
  rocketShield: ['#e5e7eb', '#111827', '#374151', '#030712', '#ef4444'],
  silverShard: ['#f8fafc', '#475569', '#cbd5e1', '#64748b', '#ffffff'],
  cube: ['#fef9c3', '#a16207', '#fefce8', '#e5e7eb', '#0f172a'],
  starCrown: ['#fecaca', '#7f1d1d', '#1f2937', '#030712', '#f87171'],
  wingedCrest: ['#bfdbfe', '#1e3a8a', '#3b82f6', '#1e40af', '#f8fafc'],
  dragonFang: ['#fde68a', '#7c2d12', '#2563eb', '#1e3a8a', '#fef3c7'],
  steelDiamond: ['#e2e8f0', '#334155', '#94a3b8', '#475569', '#38bdf8'],
  lunarShield: ['#fef3c7', '#713f12', '#1e1b4b', '#0f172a', '#fde68a'],
  laurelCrown: ['#fde68a', '#854d0e', '#15803d', '#14532d', '#fef08a'],
  roseGem: ['#fbcfe8', '#9d174d', '#f472b6', '#be185d', '#fff1f2'],
  lionCrown: ['#fde68a', '#92400e', '#dc2626', '#7f1d1d', '#fef3c7'],
  trophy26: ['#fef08a', '#854d0e', '#eab308', '#a16207', '#422006'],
  trophy25: ['#fef08a', '#854d0e', '#f59e0b', '#b45309', '#451a03'],
  trophy24: ['#fef08a', '#854d0e', '#d97706', '#92400e', '#fefce8'],
  trophy23: ['#fef08a', '#854d0e', '#ca8a04', '#713f12', '#fef9c3'],
  ladderOne: ['#e2e8f0', '#334155', '#0ea5e9', '#075985', '#f8fafc'],
  ladderCrown: ['#e2e8f0', '#334155', '#6366f1', '#312e81', '#fde68a'],
}

const TROPHY =
  'M22 16h20v12c0 7-4 12-10 12s-10-5-10-12z M22 19h-6c0 7 3 10 7 10 M42 19h6c0 7-3 10-7 10 M29 40h6v6h-6z M23 46h18v5H23z'
const SHIELD = 'M32 5 55 13v17c0 14-10 24-23 29C19 54 9 44 9 30V13z'

function text(label, y, size, fill) {
  return (
    <text
      x="32"
      y={y}
      textAnchor="middle"
      fontSize={size}
      fontWeight="900"
      fontFamily="system-ui, sans-serif"
      fill={fill}
      stroke="#0f172a"
      strokeWidth="0.6"
    >
      {label}
    </text>
  )
}

function trophy(label, accent) {
  return (
    <>
      <path d={TROPHY} fill={accent} stroke="#422006" strokeWidth="1.5" />
      {text(label, 31, 11, '#422006')}
    </>
  )
}

// Inner artwork for each custom emblem, drawn over its rim shape
const MOTIFS = {
  gymMedal: (a) => (
    <>
      <circle cx="32" cy="32" r="13" fill={a} stroke="#78350f" />
      <polygon
        points="32,22 35,29 42,29 36,33 38,40 32,36 26,40 28,33 22,29 29,29"
        fill="#b45309"
      />
    </>
  ),
  iceCrystal: (a) => (
    <>
      <polygon
        points="32,10 46,32 32,54 18,32"
        fill={a}
        stroke="#0c4a6e"
        strokeWidth="1.5"
      />
      <path d="M32 10v44M18 32h28M25 21l14 22M39 21 25 43" stroke="#0369a1" />
    </>
  ),
  fistCrest: (a) => (
    <>
      <rect
        x="20"
        y="24"
        width="24"
        height="20"
        rx="5"
        fill={a}
        stroke="#451a03"
        strokeWidth="1.5"
      />
      <path d="M26 24v8M32 24v8M38 24v8" stroke="#451a03" strokeWidth="1.5" />
      <rect
        x="17"
        y="30"
        width="7"
        height="9"
        rx="3"
        fill={a}
        stroke="#451a03"
      />
    </>
  ),
  ghostOrb: (a) => (
    <>
      <circle cx="32" cy="33" r="14" fill={a} />
      <path d="M20 40c3 6 6-2 8 3s5-3 8 1 5-4 8-1" fill={a} />
      <ellipse cx="27" cy="31" rx="2.5" ry="4" fill="#2e1065" />
      <ellipse cx="37" cy="31" rx="2.5" ry="4" fill="#2e1065" />
    </>
  ),
  darkMoon: (a) => (
    <>
      <path
        d="M40 14a18 18 0 1 0 8 30A15 15 0 0 1 40 14z"
        fill={a}
        stroke="#0f172a"
      />
      <polygon points="44,20 47,27 54,28 48,32 50,39 44,35" fill="#f8fafc" />
    </>
  ),
  rocketShield: (a) => (
    <>
      {text('R', 42, 28, a)}
      <path d="M44 20l8-4-3 8z" fill={a} />
    </>
  ),
  silverShard: (a) => (
    <polygon
      points="36,8 20,34 31,34 26,56 46,27 34,27"
      fill={a}
      stroke="#334155"
      strokeWidth="1.5"
    />
  ),
  cube: (a) => (
    <>
      <polygon
        points="32,14 48,23 32,32 16,23"
        fill="#ffffff"
        stroke={a}
        strokeWidth="1.5"
      />
      <polygon points="16,23 32,32 32,50 16,41" fill="#cbd5e1" stroke={a} />
      <polygon points="48,23 32,32 32,50 48,41" fill="#94a3b8" stroke={a} />
    </>
  ),
  starCrown: (a) => (
    <>
      <polygon
        points="14,26 22,32 26,18 32,28 38,18 42,32 50,26 47,42 17,42"
        fill={a}
        stroke="#7f1d1d"
      />
      <rect x="17" y="42" width="30" height="5" fill={a} />
    </>
  ),
  wingedCrest: (a) => (
    <>
      <path
        d="M26 30 6 20c2 10 6 16 18 18zM38 30l20-10c-2 10-6 16-18 18z"
        fill={a}
      />
      <circle
        cx="32"
        cy="33"
        r="10"
        fill="#1e3a8a"
        stroke={a}
        strokeWidth="2"
      />
    </>
  ),
  dragonFang: (a) => (
    <>
      <path
        d="M28 24 4 16c4 12 10 18 22 20zM36 24l24-8c-4 12-10 18-22 20z"
        fill="#fde68a"
      />
      <path
        d="M24 18c8 4 12 14 10 32-6-8-8-16-8-22-3 2-4 4-5 6 0-7 1-12 3-16z"
        fill={a}
        stroke="#fef3c7"
      />
      <path
        d="M40 18c-8 4-12 14-10 32 6-8 8-16 8-22 3 2 4 4 5 6 0-7-1-12-3-16z"
        fill={a}
        stroke="#fef3c7"
      />
    </>
  ),
  steelDiamond: (a) => (
    <>
      <polygon
        points="20,16 44,16 54,28 32,52 10,28"
        fill="#e2e8f0"
        stroke="#1e293b"
        strokeWidth="1.5"
      />
      <path
        d="M10 28h44M20 16l4 12 8 24 8-24 4-12M24 28l8-12 8 12"
        stroke="#475569"
      />
      <circle cx="32" cy="30" r="3" fill={a} />
    </>
  ),
  lunarShield: (a) => (
    <>
      <path d="M38 16a16 16 0 1 0 6 28A13 13 0 0 1 38 16z" fill={a} />
      <polygon points="40,30 52,36 41,40" fill="#f8fafc" />
    </>
  ),
  laurelCrown: (a) => (
    <>
      <path
        d="M20 16c-8 10-6 26 8 34M44 16c8 10 6 26-8 34"
        fill="none"
        stroke={a}
        strokeWidth="3"
      />
      <path
        d="M17 22l-6-2M15 30l-7 0M17 38l-6 3M47 22l6-2M49 30l7 0M47 38l6 3"
        stroke={a}
        strokeWidth="3"
      />
      <polygon
        points="32,22 35,29 42,30 36,34 38,41 32,37 26,41 28,34 22,30 29,29"
        fill="#fef08a"
      />
    </>
  ),
  roseGem: (a) => (
    <>
      <circle cx="32" cy="32" r="15" fill={a} />
      <path
        d="M32 32c-6-2-6-10 0-11s8 6 3 9c-7 3-12-4-8-10"
        fill="none"
        stroke="#fff1f2"
        strokeWidth="2.5"
      />
      <circle cx="32" cy="32" r="3" fill="#fff1f2" />
    </>
  ),
  lionCrown: (a) => (
    <>
      <path
        d="M18 20c-4 8-2 20 6 26M46 20c4 8 2 20-6 26"
        fill="none"
        stroke="#fde68a"
        strokeWidth="4"
      />
      <polygon
        points="20,24 26,30 32,18 38,30 44,24 42,42 22,42"
        fill={a}
        stroke="#fde68a"
        strokeWidth="1.5"
      />
    </>
  ),
  trophy26: (a) => trophy("'26", a),
  trophy25: (a) => trophy("'25", a),
  trophy24: (a) => trophy("'24", a),
  trophy23: (a) => trophy("'23", a),
  ladderOne: (a) => (
    <>
      <polygon
        points="32,8 38,24 55,24 41,34 46,51 32,41 18,51 23,34 9,24 26,24"
        fill={a}
        stroke="#0c4a6e"
      />
      {text('#1', 37, 12, '#0c4a6e')}
    </>
  ),
  ladderCrown: (a) => (
    <>
      <circle
        cx="32"
        cy="34"
        r="19"
        fill={a}
        stroke="#fde68a"
        strokeWidth="2"
      />
      <polygon
        points="22,22 26,27 32,18 38,27 42,22 41,31 23,31"
        fill="#fde68a"
      />
      {text('#1', 46, 13, '#fde68a')}
    </>
  ),
}

// Outer silhouette per motif
const SHAPES = {
  iceCrystal: 'M32 3 58 32 32 61 6 32z',
  steelDiamond: 'M20 6h24l16 20-28 35L4 26z',
  fistCrest: 'M32 4 58 19v26L32 60 6 45V19z',
  cube: 'M32 4 58 19v26L32 60 6 45V19z',
  rocketShield: SHIELD,
  lunarShield: SHIELD,
  ghostOrb: 'M32 5a27 27 0 1 1 0 54 27 27 0 0 1 0-54z',
  darkMoon: 'M32 5a27 27 0 1 1 0 54 27 27 0 0 1 0-54z',
  roseGem: 'M32 5a27 27 0 1 1 0 54 27 27 0 0 1 0-54z',
}

export function BadgeIcon({ trainerId, size = 40, locked = false, label }) {
  const uid = useId().replace(/:/g, '')
  const [failedId, setFailedId] = useState(null)
  const meta = BADGE_META[trainerId]
  if (!meta) return null
  const cls = `${styles.badgeIcon} ${locked ? styles.badgeLocked : ''}`

  if (meta.imageUrl && failedId !== trainerId) {
    return (
      <img
        src={meta.imageUrl}
        alt={label ?? ''}
        width={size}
        height={size}
        className={`${cls} ${styles.badgePng}`}
        loading="lazy"
        onError={() => setFailedId(trainerId)}
      />
    )
  }

  const motif = meta.motif
  const [rimL, rimD, faceL, faceD, accent] = PALETTES[motif]
  const shape = SHAPES[motif] ?? 'M32 4a28 28 0 1 1 0 56 28 28 0 0 1 0-56z'
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={cls}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={rimL} />
          <stop offset="0.5" stopColor={rimD} />
          <stop offset="1" stopColor={rimL} />
        </linearGradient>
        <radialGradient id={`${uid}-face`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor={faceL} />
          <stop offset="1" stopColor={faceD} />
        </radialGradient>
      </defs>
      <path
        d={shape}
        fill={`url(#${uid}-rim)`}
        stroke="#0f172a"
        strokeWidth="2"
      />
      <path
        d={shape}
        fill={`url(#${uid}-face)`}
        transform="translate(32 32) scale(0.8) translate(-32 -32)"
      />
      <path
        d="M16 20c4-8 12-12 20-11-8 2-14 6-17 13z"
        fill="#ffffff"
        opacity="0.45"
      />
      {MOTIFS[motif](accent)}
    </svg>
  )
}
