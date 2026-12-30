import styles from './BattleArena.module.css'

// Which burst effect each weather key uses
const EFFECT = {
  rain: 'rain',
  heavyRain: 'heavyRain',
  sun: 'sun',
  harshSun: 'harshSun',
  sand: 'sand',
  snow: 'snow',
  hail: 'hail',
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

// Badge icon family for each burst effect
const ICON = {
  rain: 'rain',
  heavyRain: 'rain',
  sun: 'sun',
  harshSun: 'sun',
  sand: 'sand',
  snow: 'snow',
  hail: 'snow',
  wind: 'wind',
}

// Even slot across -4%..104% plus a small deterministic jitter, so particles
// cover the full stage width (the old i * 97 pattern left the left third empty)
function spreadX(i, count) {
  const slot = count > 1 ? i / (count - 1) : 0.5
  const jitter = (((i * 37) % 11) - 5) * 0.35
  return (-4 + slot * 108 + jitter).toFixed(1)
}

// Falling streaks / flakes, spread across the stage by index
function Particles({ count, kind, sand = false }) {
  return Array.from({ length: count }, (_, i) => (
    <span
      key={i}
      className={styles[kind]}
      style={
        sand
          ? {
              // Sand sweeps sideways, so spread it vertically instead
              '--y': `${(6 + (i / (count - 1)) * 88 + (((i * 29) % 7) - 3) * 0.6).toFixed(1)}%`,
              '--w': `${28 + ((i * 17) % 40)}px`,
              '--o': `${(0.55 + ((i * 7) % 5) * 0.1).toFixed(2)}`,
              '--delay': `${((i * 37) % 60) / 100}s`,
              '--dur': `${0.6 + ((i * 13) % 50) / 100}s`,
            }
          : {
              left: `${spreadX(i, count)}%`,
              '--delay': `${((i * 37) % 60) / 100}s`,
              '--dur': `${0.7 + ((i * 13) % 40) / 100}s`,
            }
      }
    />
  ))
}

// The short effect that plays once per weather start / end-of-turn upkeep
function WeatherBurst({ effect }) {
  if (effect === 'rain' || effect === 'heavyRain') {
    const heavy = effect === 'heavyRain'
    return (
      <div
        className={`${styles.rainLayer} ${heavy ? styles.heavyRainLayer : ''}`}
      >
        <Particles count={heavy ? 44 : 26} kind="rainDrop" />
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
  if (effect === 'hail') {
    return (
      <div className={styles.snowLayer}>
        <Particles count={30} kind="hailStone" />
      </div>
    )
  }
  if (effect === 'sand') {
    return (
      <div className={styles.sandLayer}>
        <Particles count={36} kind="sandGrain" sand />
      </div>
    )
  }
  if (effect === 'sun' || effect === 'harshSun') {
    // Flat-top hexagon points around (cx, cy)
    const hex = (cx, cy, r) =>
      Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 3) * i
        return (
          (cx + r * Math.cos(a)).toFixed(1) +
          ',' +
          (cy + r * Math.sin(a)).toFixed(1)
        )
      }).join(' ')
    // 20 slender rays of varying length around the core
    const rays = Array.from({ length: 20 }, (_, i) => {
      const a = (Math.PI / 10) * i + 0.12
      const len = [92, 48, 70, 40, 80][i % 5]
      const w = 0.02
      return [
        [14 * Math.cos(a), 14 * Math.sin(a)],
        [len * Math.cos(a - w), len * Math.sin(a - w)],
        [len * Math.cos(a + w), len * Math.sin(a + w)],
      ]
        .map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1))
        .join(' ')
    })
    return (
      <svg
        className={`${styles.sunFlare} ${effect === 'harshSun' ? styles.harshSunFlare : ''}`}
        viewBox="0 0 1000 400"
        preserveAspectRatio="xMinYMin slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="sunFlareCore">
            <stop offset="0" stopColor="#fffdf2" stopOpacity="0.95" />
            <stop offset="0.3" stopColor="#fef08a" stopOpacity="0.6" />
            <stop offset="0.65" stopColor="#fbbf24" stopOpacity="0.2" />
            <stop offset="1" stopColor="#fbbf24" stopOpacity="0" />
          </radialGradient>
          {/* Prismatic rim: warm orange -> green/teal -> violet-blue */}
          <linearGradient id="sunFlarePrism" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fb923c" stopOpacity="0.9" />
            <stop offset="0.45" stopColor="#2dd4bf" stopOpacity="0.75" />
            <stop offset="1" stopColor="#818cf8" stopOpacity="0.8" />
          </linearGradient>
          <radialGradient id="sunFlareAmber">
            <stop offset="0" stopColor="#fcd34d" stopOpacity="0.55" />
            <stop offset="1" stopColor="#f59e0b" stopOpacity="0.22" />
          </radialGradient>
        </defs>

        {/* Top-left starburst: fine rays, bright core and a soft halo ring */}
        <g className={styles.sunBurstCore}>
          <g className={styles.sunRayGroup}>
            {rays.map((points, i) => (
              <polygon
                key={i}
                points={points}
                fill="#f59e0b"
                fillOpacity={i % 2 ? 0.32 : 0.45}
              />
            ))}
          </g>
          <circle r="62" fill="url(#sunFlareCore)" />
          <circle
            r="50"
            fill="none"
            stroke="#fcd34d"
            strokeOpacity="0.6"
            strokeWidth="1.5"
          />
          <circle r="13" fill="#fffef6" fillOpacity="0.9" />
        </g>

        {/* Overlapping hexagons and pinpoints trailing down-right */}
        <g className={styles.sunGhostGroup + ' ' + styles.sunGhostA}>
          <polygon points={hex(232, 112, 17)} fill="url(#sunFlareAmber)" />
          <polygon
            points={hex(256, 128, 23)}
            fill="#f59e0b"
            fillOpacity="0.2"
            stroke="url(#sunFlarePrism)"
            strokeOpacity="0.55"
            strokeWidth="2"
          />
        </g>
        <circle
          className={styles.sunGhostGroup + ' ' + styles.sunGhostB}
          cx="318"
          cy="160"
          r="4"
          fill="#fdba74"
          fillOpacity="0.7"
        />
        <g className={styles.sunGhostGroup + ' ' + styles.sunGhostC}>
          <polygon
            points={hex(440, 222, 34)}
            fill="#f59e0b"
            fillOpacity="0.2"
            stroke="url(#sunFlarePrism)"
            strokeOpacity="0.5"
            strokeWidth="2.5"
          />
          <polygon
            points={hex(482, 244, 27)}
            fill="url(#sunFlareAmber)"
            fillOpacity="0.85"
          />
        </g>
        <circle
          className={styles.sunGhostGroup + ' ' + styles.sunGhostB}
          cx="560"
          cy="282"
          r="3"
          fill="#c4b5fd"
          fillOpacity="0.6"
        />
        <g className={styles.sunGhostGroup + ' ' + styles.sunGhostD}>
          <polygon
            points={hex(680, 330, 46)}
            fill="#fb923c"
            fillOpacity="0.1"
            stroke="url(#sunFlarePrism)"
            strokeOpacity="0.4"
            strokeWidth="3"
          />
          <circle
            cx="716"
            cy="346"
            r="30"
            fill="none"
            stroke="url(#sunFlarePrism)"
            strokeOpacity="0.28"
            strokeWidth="8"
          />
        </g>
      </svg>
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
        <WeatherIcon effect={ICON[effect] ?? 'rain'} />
        <span>{label}</span>
      </div>
    </>
  )
}
