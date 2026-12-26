import styles from './BattleArena.module.css'

// Which burst effect each weather key uses
const EFFECT = {
  rain: 'rain',
  heavyRain: 'rain',
  sun: 'sun',
  harshSun: 'sun',
  sand: 'sand',
  snow: 'snow',
  hail: 'snow',
  strongWinds: 'wind',
}

// Small inline SVG icon for the weather badge
function WeatherIcon({ effect }) {
  const common = {
    viewBox: '0 0 24 24',
    className: styles.weatherIcon,
    'aria-hidden': 'true',
  }
  if (effect === 'rain') {
    return (
      <svg {...common}>
        <path
          d="M7 15a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 17.3 8.2 3.5 3.5 0 0 1 17 15z"
          fill="currentColor"
          opacity="0.85"
        />
        <path
          d="M8 17.5l-1 3M12.5 17.5l-1 3M17 17.5l-1 3"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  if (effect === 'sun') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4.5" fill="currentColor" />
        <path
          d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  if (effect === 'sand') {
    return (
      <svg {...common}>
        <path
          d="M3 8c3-2 6 2 9 0s6-2 9 0M3 12.5c3-2 6 2 9 0s6-2 9 0M3 17c3-2 6 2 9 0s6-2 9 0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  if (effect === 'snow') {
    return (
      <svg {...common}>
        <path
          d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6M12 2.5L9.8 4.7M12 2.5l2.2 2.2M12 21.5l-2.2-2.2M12 21.5l2.2-2.2"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path
        d="M3 8h11a2.5 2.5 0 1 0-2.5-2.5M3 12.5h16a2.5 2.5 0 1 1-2.5 2.5M3 17h8a2 2 0 1 1-2 2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  )
}

// Falling streaks / flakes, spread across the stage by index
function Particles({ count, kind }) {
  return Array.from({ length: count }, (_, i) => (
    <span
      key={i}
      className={styles[kind]}
      style={{
        left: `${(i * 97) % 100}%`,
        '--delay': `${((i * 37) % 60) / 100}s`,
        '--dur': `${0.7 + ((i * 13) % 40) / 100}s`,
      }}
    />
  ))
}

// The short effect that plays once per weather start / end-of-turn upkeep
function WeatherBurst({ effect }) {
  if (effect === 'rain') {
    return (
      <div className={styles.rainLayer}>
        <Particles count={26} kind="rainDrop" />
      </div>
    )
  }
  if (effect === 'snow') {
    return (
      <div className={styles.snowLayer}>
        <Particles count={22} kind="snowFlake" />
      </div>
    )
  }
  if (effect === 'sand') {
    return (
      <div className={styles.sandLayer}>
        <Particles count={24} kind="sandGrain" />
      </div>
    )
  }
  if (effect === 'sun') {
    return (
      <div className={styles.sunLayer}>
        {/* Soft tapered rays around the top-left glare core */}
        <svg
          className={styles.sunRays}
          viewBox="0 0 200 200"
          aria-hidden="true"
        >
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d={
                i % 2
                  ? 'M100 100 L97 34 L103 34 Z'
                  : 'M100 100 L95.5 8 L104.5 8 Z'
              }
              transform={'rotate(' + i * 30 + ' 100 100)'}
            />
          ))}
        </svg>
        <span className={styles.sunCore} />
        {/* Faint lens-flare ghosts trailing down-right from the glare */}
        <span className={styles.sunGhost + ' ' + styles.sunGhost1} />
        <span className={styles.sunGhost + ' ' + styles.sunGhost2} />
        <span className={styles.sunGhost + ' ' + styles.sunGhost3} />
      </div>
    )
  }
  return (
    <svg
      className={styles.windLayer}
      viewBox="0 0 400 200"
      preserveAspectRatio="none"
    >
      {[40, 85, 130, 170].map((y, i) => (
        <path
          key={y}
          d={`M-60 ${y} C 40 ${y - 28}, 120 ${y + 28}, 220 ${y} S 400 ${y - 20}, 470 ${y}`}
          className={styles.windRibbon}
          style={{ '--delay': `${i * 0.12}s` }}
        />
      ))}
    </svg>
  )
}

/**
 * Weather on the battle stage: a calm badge + subtle tint while weather is active,
 * plus a ~1.5s SVG/CSS burst keyed by weatherBurstId (replays on each start/upkeep).
 */
export function BattleWeather({ weather, burstId, t }) {
  if (!weather) return null
  const effect = EFFECT[weather] ?? 'rain'
  const label = t.battle.weather?.[weather] ?? weather
  return (
    <>
      <div
        className={`${styles.weatherTint} ${styles[`tint_${weather}`] || ''}`}
        aria-hidden="true"
      />
      {burstId > 0 && (
        <div
          key={burstId}
          className={`${styles.weatherBurst} ${styles[`burst_${effect}`] || ''}`}
          aria-hidden="true"
        >
          <WeatherBurst effect={effect} />
        </div>
      )}
      <div
        className={`${styles.weatherBadge} ${styles[`badge_${weather}`] || ''}`}
        role="status"
      >
        <WeatherIcon effect={effect} />
        <span>{label}</span>
      </div>
    </>
  )
}
