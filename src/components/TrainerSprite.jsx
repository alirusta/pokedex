import { useState } from 'react'
import { trainerSpriteUrl } from '../services/battleTrainers'
import styles from './BattleArena.module.css'

const BASE = import.meta.env?.BASE_URL ?? '/'

// Pixel trainer portrait: local copy first, then Showdown, then a silhouette
export function TrainerSprite({ slug, alt, size = 68, className = '' }) {
  const [failure, setFailure] = useState({ slug, step: 0 })
  const step = failure.slug === slug ? failure.step : 0
  const cls = `${styles.trainerSprite} ${className}`.trim()

  if (step >= 2) {
    return (
      <svg
        viewBox="0 0 16 16"
        width={size}
        height={size}
        className={cls}
        role="img"
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        shapeRendering="crispEdges"
      >
        <path
          d="M5 1h6v1h1v4h-1v1H5V6H4V2h1z"
          fill="#475569"
          stroke="#0f172a"
          strokeWidth="0.6"
        />
        <path d="M6 7h4v1h3v1h1v5H2V9h1V8h3z" fill="#64748b" />
        <path
          d="M6 7h4v1h3v1h1v5H2V9h1V8h3z"
          fill="none"
          stroke="#0f172a"
          strokeWidth="0.6"
        />
        <path d="M4 3h8v1H4z" fill="#dc2626" />
      </svg>
    )
  }

  const src =
    step === 0 ? `${BASE}sprites/trainers/${slug}.png` : trainerSpriteUrl(slug)

  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      className={cls}
      onError={() => setFailure({ slug, step: step + 1 })}
    />
  )
}
