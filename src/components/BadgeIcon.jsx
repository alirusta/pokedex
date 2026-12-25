import { useId, useState } from 'react'
import { BADGE_META } from '../services/trainerCard'
import styles from './TrainerCardDialog.module.css'

const BASE = import.meta.env?.BASE_URL ?? '/'

// High-contrast, faceted enamel badge artwork.
// Each motif defines its own silhouette, rim/enamel gradients, specular facet, and emblem
// so all 21 custom badges hold up next to the official PokéAPI Gym badge PNGs at 20–56px.
const SHAPES = {
  // Official offline fallback
  gymMedal: 'M32 4 52 13l7 19-7 19-20 9-20-9-7-19 7-19z',
  // Elite Four (4 distinct faceted silhouettes)
  iceCrystal: 'M32 3 56 32 32 61 8 32z',
  fistCrest: 'M32 4 57 17v30L32 60 7 47V17z',
  ghostOrb: 'M32 5a27 27 0 1 1 0 54 27 27 0 0 1 0-54z',
  darkMoon: 'M32 5 55 15l4 21c-2 12-12 20-27 24C17 56 7 48 5 36L9 15z',
  // Rivals & Villains (3)
  rocketShield: 'M12 6h40l5 12v14c0 15-11 24-25 28C18 56 7 47 7 32V18z',
  silverShard: 'M36 3 55 24 44 60 22 60 9 34 22 10z',
  cube: 'M32 4 57 18v28L32 60 7 46V18z',
  // Champions & Legends (8)
  starCrown: 'M32 3 41 11h13l6 13-4 17-11 13-13 7-13-7L8 41 4 24l6-13h13z',
  wingedCrest: 'M32 6 58 18 52 43 32 59 12 43 6 18z',
  dragonFang: 'M10 8h44l-4 28L32 60 14 36z',
  steelDiamond: 'M18 6h28l14 19-28 36L4 25z',
  lunarShield: 'M32 4 56 14v18c0 14-10 23-24 28C18 55 8 46 8 32V14z',
  laurelCrown: 'M32 5 50 11l9 18-7 21-20 9-20-9-7-21 9-18z',
  roseGem: 'M32 4 46 9l11 13v20L46 55 32 60 18 55 7 42V22L18 9z',
  lionCrown: 'M32 3 54 12l5 22-8 18-19 9-19-9-8-18 5-22z',
  // World Champions & #1 Ladder Leaders (6 prestige silhouettes)
  trophy26: 'M12 7h40l7 15-7 22-20 15-20-15L5 22z',
  trophy25: 'M32 3 55 15l4 23-12 18-15 5-15-5L5 38l4-23z',
  trophy24: 'M14 5h36l10 18-12 29-16 8-16-8L4 23z',
  trophy23: 'M32 4 56 14l4 22-10 17-18 7-18-7L4 36l4-22z',
  ladderOne: 'M32 3 40 19l18 2-13 13 3 18-16-9-16 9 3-18L6 21l18-2z',
  ladderCrown: 'M32 4 54 13l5 20-8 18-19 9-19-9-8-18 5-20z',
}

// [rimLight, rimDark, faceLight, faceMid, faceDark, ink]
const PALETTES = {
  gymMedal: ['#fef08a', '#92400e', '#fde047', '#f59e0b', '#92400e', '#422006'],
  iceCrystal: [
    '#f0f9ff',
    '#0284c7',
    '#7dd3fc',
    '#0ea5e9',
    '#075985',
    '#082f49',
  ],
  fistCrest: ['#fde68a', '#7c2d12', '#f97316', '#c2410c', '#7c2d12', '#431407'],
  ghostOrb: ['#f5d0fe', '#4c1d95', '#a855f7', '#6d28d9', '#3b0764', '#1e1b4b'],
  darkMoon: ['#e2e8f0', '#1e1b4b', '#4338ca', '#1e1b4b', '#020617', '#020617'],
  rocketShield: [
    '#cbd5e1',
    '#1f2937',
    '#334155',
    '#111827',
    '#030712',
    '#020617',
  ],
  silverShard: [
    '#ffffff',
    '#475569',
    '#e2e8f0',
    '#94a3b8',
    '#475569',
    '#1e293b',
  ],
  cube: ['#fef08a', '#15803d', '#86efac', '#16a34a', '#14532d', '#052e16'],
  starCrown: ['#fef08a', '#991b1b', '#ef4444', '#b91c1c', '#7f1d1d', '#450a0a'],
  wingedCrest: [
    '#e0f2fe',
    '#1d4ed8',
    '#38bdf8',
    '#2563eb',
    '#1e3a8a',
    '#172554',
  ],
  dragonFang: [
    '#fde68a',
    '#9a3412',
    '#3b82f6',
    '#1d4ed8',
    '#1e1b4b',
    '#0f172a',
  ],
  steelDiamond: [
    '#ffffff',
    '#334155',
    '#cbd5e1',
    '#64748b',
    '#334155',
    '#0f172a',
  ],
  lunarShield: [
    '#fde68a',
    '#78350f',
    '#312e81',
    '#0f172a',
    '#020617',
    '#020617',
  ],
  laurelCrown: [
    '#fef08a',
    '#b45309',
    '#f97316',
    '#dc2626',
    '#7c2d12',
    '#451a03',
  ],
  roseGem: ['#fff1f2', '#9d174d', '#f9a8d4', '#ec4899', '#9d174d', '#500724'],
  lionCrown: ['#fef08a', '#854d0e', '#9333ea', '#6b21a8', '#3b0764', '#1e1b4b'],
  trophy26: ['#fef9c3', '#a16207', '#38bdf8', '#1d4ed8', '#1e3a8a', '#0f172a'],
  trophy25: ['#fef9c3', '#a16207', '#fb7185', '#dc2626', '#7f1d1d', '#450a0a'],
  trophy24: ['#fef9c3', '#a16207', '#a78bfa', '#6d28d9', '#3b0764', '#1e1b4b'],
  trophy23: ['#fef9c3', '#a16207', '#34d399', '#059669', '#064e3b', '#022c22'],
  ladderOne: ['#f8fafc', '#475569', '#f87171', '#b91c1c', '#7f1d1d', '#0f172a'],
  ladderCrown: [
    '#cffafe',
    '#0e7490',
    '#22d3ee',
    '#0284c7',
    '#0f172a',
    '#020617',
  ],
}

function BoldLabel({
  label,
  y,
  size = 13,
  fill = '#fef9c3',
  stroke = '#0f172a',
}) {
  return (
    <text
      x="32"
      y={y}
      textAnchor="middle"
      fontSize={size}
      fontWeight="900"
      fontFamily="system-ui, -apple-system, sans-serif"
      fill={fill}
      stroke={stroke}
      strokeWidth="2.8"
      paintOrder="stroke"
      strokeLinejoin="round"
    >
      {label}
    </text>
  )
}

function WorldCup({ year, cupFill = '#fde047' }) {
  return (
    <>
      {/* Laurel arcs */}
      <path
        d="M17 44c-5-8-4-19 2-26M47 44c5-8 4-19-2-26"
        fill="none"
        stroke="#fef08a"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      {/* Cup handles */}
      <path
        d="M22 20h-5c0 7 2 11 6 12M42 20h5c0 7-2 11-6 12"
        fill="none"
        stroke={cupFill}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Cup bowl */}
      <path
        d="M21 15h22v12c0 8-5 13-11 13s-11-5-11-13z"
        fill={cupFill}
        stroke="#422006"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Cup highlight */}
      <path
        d="M24 18h4v9c0 3 1 6 2 8-4-1-6-5-6-9z"
        fill="#ffffff"
        opacity="0.55"
      />
      {/* Stem & plinth */}
      <rect
        x="29"
        y="40"
        width="6"
        height="5"
        fill={cupFill}
        stroke="#422006"
        strokeWidth="1.5"
      />
      <rect
        x="23"
        y="45"
        width="18"
        height="5"
        rx="1.5"
        fill={cupFill}
        stroke="#422006"
        strokeWidth="1.8"
      />
      <BoldLabel
        label={year}
        y={32}
        size={11.5}
        fill="#ffffff"
        stroke="#1e1b4b"
      />
    </>
  )
}

const MOTIFS = {
  gymMedal: () => (
    <>
      <circle
        cx="32"
        cy="32"
        r="14"
        fill="#fef3c7"
        stroke="#78350f"
        strokeWidth="2"
      />
      <polygon
        points="32,20 35.5,28 44,28.5 37.5,34 39.5,42.5 32,38 24.5,42.5 26.5,34 20,28.5 28.5,28"
        fill="#f59e0b"
        stroke="#78350f"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </>
  ),
  iceCrystal: () => (
    <>
      <polygon
        points="32,10 47,32 32,54 17,32"
        fill="#e0f2fe"
        stroke="#082f49"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon points="32,10 47,32 32,32" fill="#7dd3fc" opacity="0.8" />
      <polygon points="17,32 32,32 32,54" fill="#0284c7" opacity="0.5" />
      <path d="M32 10v44M17 32h30" stroke="#082f49" strokeWidth="1.4" />
      <polygon points="32,20 38,32 32,44 26,32" fill="#ffffff" opacity="0.9" />
    </>
  ),
  fistCrest: () => (
    <>
      <path
        d="M17 26a4 4 0 0 1 8 0v-3a4 4 0 0 1 8 0v-1a4 4 0 0 1 8 0v2a4 4 0 0 1 7 2v11c0 7-6 11-15 11s-16-4-16-12z"
        fill="#fef3c7"
        stroke="#431407"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M25 25v11M33 24v12M41 25v10"
        stroke="#9a3412"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M18 37c4-3 11-3 15 0"
        fill="none"
        stroke="#9a3412"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  ghostOrb: () => (
    <>
      {/* Swirling spectral body */}
      <path
        d="M32 13c11 0 18 8 18 18 0 6-2 10-4 14l-5-4-4 6-5-5-5 5-4-6-5 4c-2-4-4-8-4-14 0-10 7-18 18-18z"
        fill="#f3e8ff"
        stroke="#2e1065"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Glowing eyes + mischievous grin */}
      <polygon points="22,27 29,31 23,35" fill="#4c1d95" />
      <polygon points="42,27 35,31 41,35" fill="#4c1d95" />
      <circle cx="24" cy="30" r="1.4" fill="#e879f9" />
      <circle cx="40" cy="30" r="1.4" fill="#e879f9" />
      <path
        d="M24 39c4 3 12 3 16 0"
        fill="none"
        stroke="#2e1065"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  darkMoon: () => (
    <>
      <path
        d="M39 14a18 18 0 1 0 8 29A14.5 14.5 0 0 1 39 14z"
        fill="#fde047"
        stroke="#020617"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon
        points="44,18 46.5,24.5 53,25.5 48,30 49.5,36.5 44,33 38.5,36.5 40,30 35,25.5 41.5,24.5"
        fill="#f8fafc"
        stroke="#020617"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </>
  ),
  rocketShield: () => (
    <>
      {/* Diagonal Team Rocket sash */}
      <path d="M10 42 52 14l4 8-42 28z" fill="#dc2626" opacity="0.9" />
      <text
        x="32"
        y="46"
        textAnchor="middle"
        fontSize="36"
        fontWeight="900"
        fontFamily="system-ui, -apple-system, sans-serif"
        fill="#ef4444"
        stroke="#020617"
        strokeWidth="4"
        paintOrder="stroke"
        strokeLinejoin="round"
      >
        R
      </text>
      <path
        d="M24 22h11c4 0 6 2 6 5"
        fill="none"
        stroke="#fca5a5"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  silverShard: () => (
    <>
      <polygon
        points="38,9 19,35 31,35 25,55 46,27 34,27"
        fill="#ef4444"
        stroke="#0f172a"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <polygon points="36,14 25,33 33,33" fill="#fca5a5" opacity="0.7" />
    </>
  ),
  cube: () => (
    <>
      <polygon
        points="32,12 49,22 32,32 15,22"
        fill="#f8fafc"
        stroke="#052e16"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon
        points="15,22 32,32 32,52 15,42"
        fill="#cbd5e1"
        stroke="#052e16"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon
        points="49,22 32,32 32,52 49,42"
        fill="#475569"
        stroke="#052e16"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon points="32,22 40,27 32,32 24,27" fill="#fde047" />
    </>
  ),
  starCrown: () => (
    <>
      {/* Iconic Red Pokéball base + Legend Crown */}
      <path
        d="M15 39a17 17 0 0 1 34 0z"
        fill="#ffffff"
        stroke="#450a0a"
        strokeWidth="2"
      />
      <rect x="14" y="38" width="36" height="4.5" rx="2" fill="#1e293b" />
      <circle
        cx="32"
        cy="40"
        r="5.5"
        fill="#ffffff"
        stroke="#1e293b"
        strokeWidth="2.5"
      />
      <polygon
        points="15,32 19,17 26,25 32,11 38,25 45,17 49,32"
        fill="#fde047"
        stroke="#450a0a"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="24" r="2.2" fill="#ef4444" />
    </>
  ),
  wingedCrest: () => (
    <>
      <path
        d="M28 31 8 19c2 11 7 18 19 20zM36 31l20-12c-2 11-7 18-19 20z"
        fill="#f8fafc"
        stroke="#172554"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <polygon
        points="32,16 36,26 46,26 38,33 41,44 32,38 23,44 26,33 18,26 28,26"
        fill="#fde047"
        stroke="#172554"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </>
  ),
  dragonFang: () => (
    <>
      {/* Bold golden dragon wings + crimson crest gem */}
      <path
        d="M30 28 11 16c1 13 6 22 18 24zM34 28l19-12c-1 13-6 22-18 24z"
        fill="#ef4444"
        stroke="#0f172a"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon
        points="32,12 42,27 32,52 22,27"
        fill="#fde047"
        stroke="#451a03"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon points="32,17 37,27 32,43 27,27" fill="#ffffff" opacity="0.65" />
    </>
  ),
  steelDiamond: () => (
    <>
      <polygon
        points="20,15 44,15 53,27 32,51 11,27"
        fill="#e2e8f0"
        stroke="#0f172a"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon points="20,15 32,15 24,27 11,27" fill="#ffffff" />
      <polygon points="32,15 44,15 53,27 40,27" fill="#94a3b8" />
      <polygon
        points="24,27 40,27 32,51"
        fill="#38bdf8"
        stroke="#0f172a"
        strokeWidth="1.4"
      />
      <polygon
        points="24,27 32,15 40,27"
        fill="#bae6fd"
        stroke="#0f172a"
        strokeWidth="1.2"
      />
    </>
  ),
  lunarShield: () => (
    <>
      {/* Cynthia: Obsidian & Gold Star-Crescent */}
      <path
        d="M38 14a17 17 0 1 0 7 29A13.5 13.5 0 0 1 38 14z"
        fill="#fde047"
        stroke="#020617"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <polygon
        points="32,21 35,28 42,29 36.5,33.5 38.5,41 32,37 25.5,41 27.5,33.5 22,29 29,28"
        fill="#38bdf8"
        stroke="#020617"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </>
  ),
  laurelCrown: () => (
    <>
      {/* Alder: Blazing Sun/Flame Crest */}
      <path
        d="M32 10c4 9 13 10 13 22a13 13 0 0 1-26 0c0-7 3-11 6-15 1 4 3 5 3 5 0-6 2-9 4-12z"
        fill="#fde047"
        stroke="#451a03"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M32 23c2 5 7 6 7 12a7 7 0 0 1-14 0c0-4 2-6 4-8 0 2 1 3 1 3 0-3 1-5 2-7z"
        fill="#ef4444"
      />
    </>
  ),
  roseGem: () => (
    <>
      {/* Diantha: Faceted Star Diamond Jewel */}
      <polygon
        points="32,11 41,24 54,32 41,40 32,53 23,40 10,32 23,24"
        fill="#fff1f2"
        stroke="#500724"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon
        points="32,19 38,29 47,32 38,35 32,45 26,35 17,32 26,29"
        fill="#f472b6"
        stroke="#831843"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle
        cx="32"
        cy="32"
        r="4"
        fill="#fef08a"
        stroke="#500724"
        strokeWidth="1.2"
      />
    </>
  ),
  lionCrown: () => (
    <>
      {/* Leon: Royal Gold Monarch Crown */}
      <path
        d="M15 41c-1-10 1-18 3-23l9 9 5-14 5 14 9-9c2 5 4 13 3 23z"
        fill="#fde047"
        stroke="#1e1b4b"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <rect
        x="16"
        y="39"
        width="32"
        height="6"
        rx="2"
        fill="#f59e0b"
        stroke="#1e1b4b"
        strokeWidth="1.8"
      />
      <circle
        cx="32"
        cy="31"
        r="4"
        fill="#ef4444"
        stroke="#1e1b4b"
        strokeWidth="1.5"
      />
      <circle cx="21" cy="33" r="2.2" fill="#38bdf8" />
      <circle cx="43" cy="33" r="2.2" fill="#38bdf8" />
    </>
  ),
  trophy26: () => <WorldCup year="'26" cupFill="#fde047" />,
  trophy25: () => <WorldCup year="'25" cupFill="#fcd34d" />,
  trophy24: () => <WorldCup year="'24" cupFill="#fde047" />,
  trophy23: () => <WorldCup year="'23" cupFill="#fcd34d" />,
  ladderOne: () => (
    <>
      <circle
        cx="32"
        cy="32"
        r="14"
        fill="#0f172a"
        stroke="#f8fafc"
        strokeWidth="2.2"
      />
      <BoldLabel label="#1" y={38} size={18} fill="#fde047" stroke="#0f172a" />
      <BoldLabel
        label="'25"
        y={52}
        size={8.5}
        fill="#ffffff"
        stroke="#0f172a"
      />
    </>
  ),
  ladderCrown: () => (
    <>
      {/* Twin crossed blades + Crown #1 */}
      <path
        d="M17 45 45 17M47 45 19 17"
        stroke="#e0f2fe"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M17 45 45 17M47 45 19 17"
        stroke="#0284c7"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <polygon
        points="22,22 27,27 32,16 37,27 42,22 40,30 24,30"
        fill="#fde047"
        stroke="#0f172a"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <BoldLabel label="#1" y={46} size={16} fill="#ffffff" stroke="#0f172a" />
    </>
  ),
}

export function BadgeIcon({ trainerId, size = 40, locked = false, label }) {
  const uid = useId().replace(/:/g, '')
  const [failure, setFailure] = useState({ id: trainerId, step: 0 })
  const step = failure.id === trainerId ? failure.step : 0
  const meta = BADGE_META[trainerId]
  if (!meta) return null
  const cls = `${styles.badgeIcon} ${locked ? styles.badgeLocked : ''}`

  if (meta.imageUrl && step < 2) {
    const file = meta.imageUrl.slice(meta.imageUrl.lastIndexOf('/') + 1)
    return (
      <img
        src={step === 0 ? `${BASE}sprites/badges/${file}` : meta.imageUrl}
        alt={label ?? ''}
        width={size}
        height={size}
        className={`${cls} ${styles.badgePng}`}
        loading="lazy"
        onError={() => setFailure({ id: trainerId, step: step + 1 })}
      />
    )
  }

  const motif = meta.motif
  const [rimL, rimD, faceL, faceM, faceD, ink] = PALETTES[motif]
  const shape = SHAPES[motif] ?? SHAPES.gymMedal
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
          <stop offset="0.45" stopColor={rimD} />
          <stop offset="1" stopColor={rimL} />
        </linearGradient>
        <radialGradient id={`${uid}-face`} cx="0.32" cy="0.26" r="0.82">
          <stop offset="0" stopColor={faceL} />
          <stop offset="0.55" stopColor={faceM} />
          <stop offset="1" stopColor={faceD} />
        </radialGradient>
      </defs>
      <path
        d={shape}
        fill={`url(#${uid}-rim)`}
        stroke={ink}
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d={shape}
        fill={`url(#${uid}-face)`}
        stroke={rimL}
        strokeWidth="0.9"
        strokeOpacity="0.6"
        transform="translate(32 32) scale(0.81) translate(-32 -32)"
      />
      <path
        d="M16 19c4-7 12-10 21-9-8 2-15 6-18 12z"
        fill="#ffffff"
        opacity="0.42"
      />
      {MOTIFS[motif]()}
    </svg>
  )
}
