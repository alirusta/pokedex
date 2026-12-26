import { useId } from 'react'
import styles from './BattleArena.module.css'

// Sky/backdrop gradient plus a ground gradient, both scoped by a unique id
function Sky({ id, stops }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      {stops.map(([offset, color]) => (
        <stop key={offset} offset={offset} stopColor={color} />
      ))}
    </linearGradient>
  )
}

function Meadow() {
  return (
    <>
      <circle cx="690" cy="62" r="30" fill="#fef9c3" opacity="0.9" />
      <g fill="#ffffff" opacity="0.85">
        <ellipse cx="150" cy="60" rx="52" ry="16" />
        <ellipse cx="185" cy="50" rx="34" ry="18" />
        <ellipse cx="430" cy="40" rx="44" ry="13" />
      </g>
      <path
        d="M0 200 Q160 150 330 195 T660 185 T800 200 V420 H0Z"
        fill="#86efac"
      />
      <path d="M0 250 Q220 205 440 250 T800 240 V420 H0Z" fill="#4ade80" />
      <path d="M0 320 Q260 285 520 325 T800 310 V420 H0Z" fill="#22c55e" />
      <g fill="#fef08a" opacity="0.8">
        <circle cx="90" cy="350" r="4" />
        <circle cx="250" cy="380" r="3.5" />
        <circle cx="560" cy="360" r="4" />
        <circle cx="720" cy="385" r="3.5" />
      </g>
    </>
  )
}

function MtSilver() {
  return (
    <>
      <circle cx="640" cy="70" r="26" fill="#fde68a" opacity="0.75" />
      <g fill="#ffffff" opacity="0.7">
        <circle cx="80" cy="40" r="1.6" />
        <circle cx="210" cy="70" r="1.4" />
        <circle cx="330" cy="30" r="1.8" />
        <circle cx="520" cy="55" r="1.3" />
        <circle cx="740" cy="120" r="1.5" />
      </g>
      {/* Far ridge */}
      <path
        d="M0 230 L120 120 L200 190 L300 90 L400 200 L520 110 L620 195 L720 130 L800 210 V420 H0Z"
        fill="#64748b"
      />
      {/* Main peak with snow cap */}
      <path d="M180 260 L400 40 L620 260Z" fill="#475569" />
      <path
        d="M400 40 L470 110 L440 100 L415 130 L390 105 L360 125 L335 105Z"
        fill="#f8fafc"
      />
      <path d="M180 260 L400 40 L400 260Z" fill="#334155" opacity="0.55" />
      <path d="M0 270 Q200 240 400 272 T800 262 V420 H0Z" fill="#e2e8f0" />
      <path d="M0 330 Q240 300 480 335 T800 320 V420 H0Z" fill="#f1f5f9" />
    </>
  )
}

function Stadium({ uid }) {
  const seats = []
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 40; i++) {
      seats.push(
        <rect
          key={row + '-' + i}
          x={6 + i * 20 + (row % 2) * 8}
          y={118 + row * 16}
          width="9"
          height="7"
          rx="2"
          fill={
            ['#f87171', '#fbbf24', '#60a5fa', '#f8fafc', '#34d399'][
              (i + row) % 5
            ]
          }
          opacity="0.75"
        />,
      )
    }
  }
  return (
    <>
      {/* Crowd tiers */}
      <rect x="0" y="104" width="800" height="80" fill="#1e293b" />
      {seats}
      <rect x="0" y="184" width="800" height="10" fill="#cbd5e1" />
      {/* Floodlight beams */}
      <g transform="translate(0 104)">
        <polygon
          points="200,20 310,20 420,300 250,300"
          fill="#fef9c3"
          opacity="0.3"
        />
        <polygon
          points="490,20 600,20 550,300 380,300"
          fill="#fef9c3"
          opacity="0.3"
        />
        <g fill="#e2e8f0">
          <rect x="246" y="18" width="18" height="70" />
          <rect x="536" y="18" width="18" height="70" />
          <rect x="220" y="8" width="70" height="18" rx="3" fill="#fefce8" />
          <rect x="510" y="8" width="70" height="18" rx="3" fill="#fefce8" />
        </g>
      </g>
      {/* Pitch */}
      <rect
        x="0"
        y="194"
        width="800"
        height="226"
        fill={'url(#' + uid + '-ground)'}
      />
      <ellipse
        cx="400"
        cy="320"
        rx="190"
        ry="62"
        fill="none"
        stroke="#f8fafc"
        strokeWidth="4"
        opacity="0.7"
      />
      <line
        x1="400"
        y1="258"
        x2="400"
        y2="382"
        stroke="#f8fafc"
        strokeWidth="4"
        opacity="0.7"
      />
      <circle
        cx="400"
        cy="320"
        r="26"
        fill="none"
        stroke="#f8fafc"
        strokeWidth="4"
        opacity="0.7"
      />
    </>
  )
}

function ChampionHall({ uid }) {
  const pillars = [60, 200, 600, 740]
  return (
    <>
      <rect
        x="0"
        y="0"
        width="800"
        height="420"
        fill={'url(#' + uid + '-ground)'}
      />
      {/* Carpet runner */}
      <polygon points="330,200 470,200 560,420 240,420" fill="#991b1b" />
      <polygon points="345,200 455,200 530,420 270,420" fill="#b91c1c" />
      {pillars.map((x) => (
        <g key={x}>
          <rect x={x - 22} y="40" width="44" height="250" fill="#e7e5e4" />
          <rect
            x={x - 22}
            y="40"
            width="12"
            height="250"
            fill="#ffffff"
            opacity="0.5"
          />
          <rect x={x - 30} y="30" width="60" height="14" fill="#d6d3d1" />
          <rect x={x - 30} y="286" width="60" height="16" fill="#d6d3d1" />
          {/* Banner */}
          <path
            d={'M' + (x - 16) + ' 60 h32 v90 l-16 -12 -16 12Z'}
            fill="#7f1d1d"
          />
        </g>
      ))}
      <path
        d="M300 200 V110 a100 100 0 0 1 200 0 V200Z"
        fill="#0c0a09"
        opacity="0.6"
      />
      <circle cx="400" cy="120" r="34" fill="#fbbf24" opacity="0.35" />
    </>
  )
}

function DragonShrine() {
  return (
    <>
      <circle cx="400" cy="120" r="70" fill="#fde68a" opacity="0.18" />
      {/* Torii gate, kept low enough to stay visible on wide stages */}
      <g fill="#b91c1c" transform="translate(0 64)">
        <rect x="250" y="70" width="300" height="18" rx="3" />
        <rect x="270" y="104" width="260" height="12" />
        <rect x="290" y="86" width="18" height="210" />
        <rect x="492" y="86" width="18" height="210" />
        <rect x="392" y="86" width="16" height="20" fill="#1c1917" />
      </g>
      <rect x="236" y="126" width="328" height="10" rx="3" fill="#1c1917" />
      {/* Side pillars with lantern glow */}
      {[90, 710].map((x) => (
        <g key={x}>
          <rect x={x - 16} y="150" width="32" height="170" fill="#44403c" />
          <rect x={x - 24} y="140" width="48" height="12" fill="#57534e" />
          <circle cx={x} cy="128" r="12" fill="#fb923c" opacity="0.85" />
        </g>
      ))}
      <path d="M0 300 H800 V420 H0Z" fill="#292524" />
      <g fill="#1c1917" opacity="0.6">
        <rect x="0" y="330" width="800" height="3" />
        <rect x="0" y="370" width="800" height="3" />
      </g>
      {/* Embers */}
      <g fill="#fb923c">
        <circle cx="180" cy="250" r="3" opacity="0.8" />
        <circle cx="230" cy="190" r="2" opacity="0.7" />
        <circle cx="600" cy="220" r="2.5" opacity="0.8" />
        <circle cx="650" cy="160" r="2" opacity="0.6" />
        <circle cx="360" cy="150" r="2" opacity="0.6" />
      </g>
    </>
  )
}

function RocketHq() {
  return (
    <>
      {/* Metal wall panels */}
      <g stroke="#3f3f46" strokeWidth="2">
        <line x1="0" y1="90" x2="800" y2="90" />
        <line x1="0" y1="180" x2="800" y2="180" />
        <line x1="160" y1="0" x2="160" y2="290" />
        <line x1="640" y1="0" x2="640" y2="290" />
      </g>
      {/* Big R emblem */}
      <text
        x="400"
        y="175"
        textAnchor="middle"
        fontSize="150"
        fontWeight="900"
        fontFamily="Arial, sans-serif"
        fill="#dc2626"
        opacity="0.5"
      >
        R
      </text>
      {/* Console screens */}
      {[40, 660].map((x) => (
        <g key={x}>
          <rect
            x={x}
            y="110"
            width="100"
            height="64"
            rx="4"
            fill="#09090b"
            stroke="#52525b"
            strokeWidth="2"
          />
          <rect
            x={x + 10}
            y="122"
            width="60"
            height="5"
            fill="#ef4444"
            opacity="0.8"
          />
          <rect
            x={x + 10}
            y="136"
            width="80"
            height="5"
            fill="#ef4444"
            opacity="0.5"
          />
          <rect
            x={x + 10}
            y="150"
            width="40"
            height="5"
            fill="#f87171"
            opacity="0.6"
          />
        </g>
      ))}
      {/* Floor with red warning stripe */}
      <path d="M0 290 H800 V420 H0Z" fill="#18181b" />
      <path d="M0 290 H800 V298 H0Z" fill="#dc2626" opacity="0.7" />
      <g stroke="#27272a" strokeWidth="2">
        <line x1="200" y1="298" x2="80" y2="420" />
        <line x1="400" y1="298" x2="400" y2="420" />
        <line x1="600" y1="298" x2="720" y2="420" />
      </g>
    </>
  )
}

function PlasmaCastle() {
  const windows = [120, 680]
  return (
    <>
      {/* Gothic arches */}
      {[250, 400, 550].map((x) => (
        <path
          key={x}
          d={
            'M' +
            (x - 55) +
            ' 290 V140 Q' +
            x +
            ' 40 ' +
            (x + 55) +
            ' 140 V290Z'
          }
          fill="#1e1b4b"
          stroke="#4c1d95"
          strokeWidth="4"
        />
      ))}
      {/* Stained glass in the side windows */}
      {windows.map((x) => (
        <g key={x}>
          <path
            d={
              'M' +
              (x - 36) +
              ' 230 V110 Q' +
              x +
              ' 40 ' +
              (x + 36) +
              ' 110 V230Z'
            }
            fill="#312e81"
            stroke="#6d28d9"
            strokeWidth="3"
          />
          <path
            d={'M' + (x - 36) + ' 150 H' + (x + 36)}
            stroke="#a78bfa"
            strokeWidth="2"
          />
          <path d={'M' + x + ' 60 V230'} stroke="#a78bfa" strokeWidth="2" />
          <circle cx={x} cy="120" r="14" fill="#c4b5fd" opacity="0.6" />
        </g>
      ))}
      <path d="M0 290 H800 V420 H0Z" fill="#1e1b4b" />
      <g stroke="#312e81" strokeWidth="2">
        <line x1="0" y1="330" x2="800" y2="330" />
        <line x1="0" y1="375" x2="800" y2="375" />
        <line x1="260" y1="290" x2="160" y2="420" />
        <line x1="540" y1="290" x2="640" y2="420" />
      </g>
    </>
  )
}

function IceChamber() {
  return (
    <>
      {/* Icicles */}
      <path
        d="M0 0 H800 V30 L770 80 L745 30 L700 110 L660 30 L610 70 L570 30 L520 120 L480 30 L430 75 L390 30 L340 105 L300 30 L250 70 L210 30 L160 115 L120 30 L70 80 L40 30 L0 60Z"
        fill="#e0f2fe"
        opacity="0.9"
      />
      {/* Crystal clusters */}
      <g>
        <polygon points="60,300 90,150 120,300" fill="#7dd3fc" opacity="0.8" />
        <polygon
          points="100,300 135,190 165,300"
          fill="#bae6fd"
          opacity="0.85"
        />
        <polygon
          points="650,300 690,140 725,300"
          fill="#7dd3fc"
          opacity="0.8"
        />
        <polygon
          points="700,300 730,200 760,300"
          fill="#bae6fd"
          opacity="0.85"
        />
      </g>
      <path d="M0 290 Q200 270 400 292 T800 285 V420 H0Z" fill="#e0f2fe" />
      <path d="M0 340 Q250 320 500 345 T800 335 V420 H0Z" fill="#f0f9ff" />
      <g stroke="#bae6fd" strokeWidth="2" opacity="0.8">
        <path d="M300 360 l30 -8 l20 14" fill="none" />
        <path d="M520 380 l26 -10 l24 12" fill="none" />
      </g>
    </>
  )
}

function RockCavern() {
  return (
    <>
      {/* Cave ceiling */}
      <path
        d="M0 0 H800 V50 L740 90 L690 55 L620 110 L560 60 L480 100 L400 50 L330 105 L260 60 L190 100 L120 55 L60 95 L0 50Z"
        fill="#292524"
      />
      {/* Stratified cliff walls */}
      <path d="M0 60 L110 90 L90 300 L0 320Z" fill="#57534e" />
      <path d="M800 60 L690 90 L710 300 L800 320Z" fill="#57534e" />
      <g stroke="#44403c" strokeWidth="4" opacity="0.8">
        <path d="M0 140 L100 160" />
        <path d="M0 210 L95 225" />
        <path d="M800 140 L700 160" />
        <path d="M800 210 L705 225" />
      </g>
      {/* Stalagmites */}
      <polygon points="150,300 175,200 200,300" fill="#78716c" />
      <polygon points="610,300 630,215 655,300" fill="#78716c" />
      <path d="M0 290 Q200 275 400 292 T800 285 V420 H0Z" fill="#a8a29e" />
      <path d="M0 350 Q250 335 500 355 T800 345 V420 H0Z" fill="#8f8880" />
    </>
  )
}

function ShadowSanctum() {
  return (
    <>
      <circle cx="400" cy="110" r="60" fill="#a78bfa" opacity="0.12" />
      {/* Runes */}
      <g
        stroke="#c4b5fd"
        strokeWidth="3"
        fill="none"
        opacity="0.45"
        strokeLinecap="round"
      >
        <path d="M120 80 v50 M120 95 l-18 14 M120 105 l18 12" />
        <path d="M680 90 l-16 30 h32Z M680 120 v22" />
        <path d="M200 200 l14 -24 l14 24 M214 176 v40" />
        <path d="M590 190 h30 M605 175 v40 M592 215 l26 -10" />
      </g>
      {/* Spectral mist */}
      <path
        d="M0 250 Q100 220 200 250 T400 245 T600 250 T800 240 V300 H0Z"
        fill="#6d28d9"
        opacity="0.25"
      />
      <path d="M0 290 Q200 270 400 292 T800 285 V420 H0Z" fill="#1e1b4b" />
      <path
        d="M0 340 Q150 320 300 342 T600 338 T800 330 V420 H0Z"
        fill="#4c1d95"
        opacity="0.35"
      />
    </>
  )
}

function WaterPool() {
  return (
    <>
      {/* Pool hall wall and windows */}
      <rect x="0" y="0" width="800" height="150" fill="#e0f2fe" />
      {[80, 250, 550, 720].map((x) => (
        <rect
          key={x}
          x={x - 45}
          y="25"
          width="90"
          height="90"
          rx="6"
          fill="#bae6fd"
          stroke="#7dd3fc"
          strokeWidth="3"
        />
      ))}
      <rect x="0" y="150" width="800" height="30" fill="#f8fafc" />
      {/* Water */}
      <rect x="0" y="180" width="800" height="240" fill="#38bdf8" />
      {/* Lane ropes */}
      {[215, 270, 330, 395].map((y, i) => (
        <g key={y}>
          {Array.from({ length: 26 }, (_, k) => (
            <rect
              key={k}
              x={k * 32}
              y={y}
              width="22"
              height={5 + i}
              rx="3"
              fill={k % 2 ? '#f8fafc' : '#ef4444'}
              opacity="0.85"
            />
          ))}
        </g>
      ))}
      <g stroke="#e0f2fe" strokeWidth="3" fill="none" opacity="0.6">
        <path d="M40 240 q20 -8 40 0 t40 0" />
        <path d="M600 360 q20 -8 40 0 t40 0" />
        <path d="M300 300 q20 -8 40 0 t40 0" />
      </g>
    </>
  )
}

function ElectricGym() {
  return (
    <>
      {/* Grid wall */}
      <g stroke="#ca8a04" strokeWidth="1.5" opacity="0.35">
        {Array.from({ length: 9 }, (_, i) => (
          <line key={'h' + i} x1="0" y1={i * 32} x2="800" y2={i * 32} />
        ))}
        {Array.from({ length: 17 }, (_, i) => (
          <line key={'v' + i} x1={i * 50} y1="0" x2={i * 50} y2="290" />
        ))}
      </g>
      {/* Tesla coils */}
      {[110, 690].map((x) => (
        <g key={x}>
          <rect x={x - 26} y="270" width="52" height="20" fill="#44403c" />
          <rect x={x - 10} y="150" width="20" height="120" fill="#a8a29e" />
          {[160, 180, 200, 220, 240].map((y) => (
            <rect
              key={y}
              x={x - 18}
              y={y}
              width="36"
              height="6"
              rx="3"
              fill="#78716c"
            />
          ))}
          <ellipse cx={x} cy="142" rx="30" ry="12" fill="#d6d3d1" />
          <path
            d={'M' + x + ' 130 l-10 -22 l14 -6 l-8 -24'}
            stroke="#fde047"
            strokeWidth="3"
            fill="none"
          />
        </g>
      ))}
      {/* Lightning bolt emblem */}
      <polygon
        points="420,40 370,140 400,140 380,210 440,105 408,105"
        fill="#facc15"
        opacity="0.55"
      />
      <path d="M0 290 H800 V420 H0Z" fill="#713f12" />
      <g stroke="#a16207" strokeWidth="2">
        <line x1="0" y1="335" x2="800" y2="335" />
        <line x1="0" y1="380" x2="800" y2="380" />
      </g>
    </>
  )
}

function GardenGym() {
  const bush = (x, y, s) => (
    <g
      key={x + '-' + y}
      transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
    >
      <circle cx="0" cy="0" r="34" fill="#15803d" />
      <circle cx="-26" cy="12" r="24" fill="#16a34a" />
      <circle cx="26" cy="12" r="24" fill="#16a34a" />
      <circle cx="6" cy="-14" r="20" fill="#22c55e" />
      <circle cx="-10" cy="4" r="5" fill="#f9a8d4" />
      <circle cx="18" cy="-2" r="5" fill="#fda4af" />
    </g>
  )
  return (
    <>
      {/* Conservatory glass roof */}
      <g stroke="#f0fdf4" strokeWidth="3" opacity="0.7">
        <path d="M0 0 L400 120 L800 0" fill="none" />
        <path d="M200 0 L400 120 L600 0" fill="none" />
        <path d="M0 60 L800 60" />
      </g>
      {bush(70, 230, 1.3)}
      {bush(200, 250, 0.9)}
      {bush(730, 230, 1.3)}
      {bush(600, 250, 0.9)}
      {/* Hedges */}
      <path d="M0 270 Q200 250 400 272 T800 265 V310 H0Z" fill="#166534" />
      <path d="M0 305 Q250 290 500 310 T800 300 V420 H0Z" fill="#86efac" />
      <g fill="#fbcfe8" opacity="0.9">
        <circle cx="320" cy="360" r="5" />
        <circle cx="470" cy="380" r="5" />
        <circle cx="150" cy="385" r="4" />
        <circle cx="660" cy="365" r="4" />
      </g>
    </>
  )
}

function PsychicGym() {
  return (
    <>
      {/* Floating rings */}
      <g fill="none" stroke="#e879f9" opacity="0.55">
        <ellipse cx="400" cy="150" rx="150" ry="46" strokeWidth="4" />
        <ellipse cx="400" cy="150" rx="100" ry="30" strokeWidth="3" />
        <ellipse
          cx="150"
          cy="110"
          rx="60"
          ry="18"
          strokeWidth="3"
          transform="rotate(-18 150 110)"
        />
        <ellipse
          cx="660"
          cy="120"
          rx="60"
          ry="18"
          strokeWidth="3"
          transform="rotate(18 660 120)"
        />
      </g>
      <g fill="#f0abfc" opacity="0.7">
        <circle cx="250" cy="150" r="5" />
        <circle cx="550" cy="150" r="5" />
        <circle cx="400" cy="60" r="4" />
        <circle cx="90" cy="220" r="3" />
        <circle cx="720" cy="230" r="3" />
      </g>
      {/* Checker floor fading into the void */}
      <path d="M0 280 H800 V420 H0Z" fill="#2e1065" />
      <g fill="#4c1d95" opacity="0.7">
        {Array.from({ length: 3 }, (_, r) =>
          Array.from({ length: 10 }, (_, c) =>
            (r + c) % 2 ? (
              <polygon
                key={r + '-' + c}
                points={
                  400 +
                  (c - 5) * (80 + r * 30) -
                  r * 0 +
                  ',' +
                  (280 + r * 46) +
                  ' ' +
                  (400 + (c - 4) * (80 + r * 30)) +
                  ',' +
                  (280 + r * 46) +
                  ' ' +
                  (400 + (c - 4) * (80 + (r + 1) * 30)) +
                  ',' +
                  (326 + r * 46) +
                  ' ' +
                  (400 + (c - 5) * (80 + (r + 1) * 30)) +
                  ',' +
                  (326 + r * 46)
                }
              />
            ) : null,
          ),
        )}
      </g>
    </>
  )
}

function GoldenrodGym() {
  return (
    <>
      {/* Warm wood wall with pink trim */}
      <g stroke="#92400e" strokeWidth="2" opacity="0.35">
        {Array.from({ length: 8 }, (_, i) => (
          <line key={i} x1={i * 110} y1="0" x2={i * 110} y2="270" />
        ))}
      </g>
      <rect x="0" y="60" width="800" height="10" fill="#f9a8d4" opacity="0.8" />
      {/* Curtains */}
      {[0, 700].map((x) => (
        <g key={x}>
          <path
            d={'M' + x + ' 0 h100 v230 q-25 20 -50 0 q-25 20 -50 0Z'}
            fill="#db2777"
            opacity="0.55"
          />
          <path
            d={'M' + (x + 30) + ' 0 v225 M' + (x + 66) + ' 0 v225'}
            stroke="#9d174d"
            strokeWidth="3"
            opacity="0.5"
          />
        </g>
      ))}
      {/* Stage platform */}
      <rect x="0" y="270" width="800" height="14" fill="#f9a8d4" />
      <path d="M0 284 H800 V420 H0Z" fill="#d6a15c" />
      <g stroke="#b07d3e" strokeWidth="2" opacity="0.7">
        <line x1="0" y1="320" x2="800" y2="320" />
        <line x1="0" y1="360" x2="800" y2="360" />
        <line x1="0" y1="398" x2="800" y2="398" />
      </g>
    </>
  )
}

// Sky and ground colours per arena: [sky stops, optional ground stops]
const PALETTE = {
  meadow: [
    [
      ['0', '#bfdbfe'],
      ['0.5', '#dbeafe'],
    ],
  ],
  'mt-silver': [
    [
      ['0', '#1e1b4b'],
      ['0.45', '#6d5b8a'],
      ['0.62', '#fbcfe8'],
    ],
  ],
  stadium: [
    [
      ['0', '#0f172a'],
      ['0.3', '#1e3a8a'],
    ],
    [
      ['0', '#4d9a3a'],
      ['1', '#2f6b2a'],
    ],
  ],
  'champion-hall': [
    [
      ['0', '#1c1917'],
      ['1', '#292524'],
    ],
    [
      ['0', '#44403c'],
      ['1', '#292524'],
    ],
  ],
  'dragon-shrine': [
    [
      ['0', '#1c1917'],
      ['0.6', '#451a03'],
      ['1', '#292524'],
    ],
  ],
  'rocket-hq': [
    [
      ['0', '#27272a'],
      ['1', '#18181b'],
    ],
  ],
  'plasma-castle': [
    [
      ['0', '#0f0a2e'],
      ['1', '#1e1b4b'],
    ],
  ],
  'ice-chamber': [
    [
      ['0', '#7dd3fc'],
      ['0.6', '#bae6fd'],
      ['1', '#e0f2fe'],
    ],
  ],
  'rock-cavern': [
    [
      ['0', '#44403c'],
      ['0.6', '#78716c'],
      ['1', '#a8a29e'],
    ],
  ],
  'shadow-sanctum': [
    [
      ['0', '#09090b'],
      ['0.6', '#1e1b4b'],
      ['1', '#2e1065'],
    ],
  ],
  'water-pool': [
    [
      ['0', '#e0f2fe'],
      ['1', '#38bdf8'],
    ],
  ],
  'electric-gym': [
    [
      ['0', '#fef08a'],
      ['0.6', '#fde047'],
      ['1', '#eab308'],
    ],
  ],
  'garden-gym': [
    [
      ['0', '#dcfce7'],
      ['0.6', '#bbf7d0'],
      ['1', '#86efac'],
    ],
  ],
  'psychic-gym': [
    [
      ['0', '#1e1b4b'],
      ['0.6', '#3b0764'],
      ['1', '#581c87'],
    ],
  ],
  'goldenrod-gym': [
    [
      ['0', '#fde68a'],
      ['0.6', '#fcd9a6'],
      ['1', '#f5c98a'],
    ],
  ],
}

const SCENES = {
  meadow: Meadow,
  'mt-silver': MtSilver,
  stadium: Stadium,
  'champion-hall': ChampionHall,
  'dragon-shrine': DragonShrine,
  'rocket-hq': RocketHq,
  'plasma-castle': PlasmaCastle,
  'ice-chamber': IceChamber,
  'rock-cavern': RockCavern,
  'shadow-sanctum': ShadowSanctum,
  'water-pool': WaterPool,
  'electric-gym': ElectricGym,
  'garden-gym': GardenGym,
  'psychic-gym': PsychicGym,
  'goldenrod-gym': GoldenrodGym,
}

// Decorative stage backdrop drawn with inline SVG only (no images).
// Sits behind the weather tint, sprites and HUD; purely visual, so hidden from screen readers.
export function BattleArenaBackdrop({ arena }) {
  const uid = useId().replace(/:/g, '')
  const id = SCENES[arena] ? arena : 'meadow'
  const Scene = SCENES[id]
  const [sky, ground] = PALETTE[id]
  return (
    <div
      className={styles.backdrop}
      aria-hidden="true"
      data-arena-backdrop={id}
    >
      <svg
        className={styles.backdropSvg}
        viewBox={'0 0 800 420'}
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <defs>
          <Sky id={uid + '-sky'} stops={sky} />
          {ground && <Sky id={uid + '-ground'} stops={ground} />}
        </defs>
        <rect width="800" height="420" fill={'url(#' + uid + '-sky)'} />
        <Scene uid={uid} />
      </svg>
    </div>
  )
}
