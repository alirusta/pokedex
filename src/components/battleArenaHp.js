import styles from './BattleArena.module.css'

export function hpColorClass(pct) {
  if (pct > 50) return styles.hpHigh
  if (pct > 20) return styles.hpMid
  return styles.hpLow
}
