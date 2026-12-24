// Handcrafted retro SFX for the Battle Arena. Everything fails silently when
// Web Audio or Audio elements are missing (headless / blocked autoplay).

let ctx = null
let sfxBus = null
let masterBus = null

// Shared lazy AudioContext + gentle compressor so layered sounds never clip
export function getBattleAudioContext() {
  if (ctx) return ctx
  try {
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.ratio.value = 6
    comp.connect(ctx.destination)
    masterBus = comp
    sfxBus = ctx.createGain()
    sfxBus.gain.value = 0.35
    sfxBus.connect(comp)
  } catch {
    ctx = null
  }
  return ctx
}

export function getSfxBus() {
  getBattleAudioContext()
  return sfxBus
}

export function getMasterBus() {
  getBattleAudioContext()
  return masterBus
}

export function unlockBattleAudio() {
  const c = getBattleAudioContext()
  try {
    if (c && c.state === 'suspended') c.resume()?.catch?.(() => {})
  } catch {
    // Autoplay blocked: stay silent
  }
  return c
}

const CRY_BASE =
  'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon'

// [freq, start offset s, duration s, type, gain, end freq (optional slide)]
const t = (freq, at, dur, type = 'square', gain = 0.5, to) => [
  freq,
  at,
  dur,
  type,
  gain,
  to,
]

const SFX = {
  ballThrow: [
    t(900, 0, 0.12, 'square', 0.4, 300),
    t(1400, 0.12, 0.06, 'triangle', 0.4),
  ],
  ballRecall: [t(300, 0, 0.16, 'square', 0.4, 1100)],
  transform: [
    t(523, 0, 0.1, 'triangle', 0.5),
    t(659, 0.07, 0.1, 'triangle', 0.5),
    t(784, 0.14, 0.1, 'triangle', 0.5),
    t(1047, 0.21, 0.22, 'square', 0.35),
    t(1568, 0.21, 0.22, 'triangle', 0.25),
  ],
  hitNormal: [t(220, 0, 0.12, 'square', 0.55, 90), ['noise', 0, 0.09, 0.5]],
  hitSuper: [
    t(260, 0, 0.2, 'square', 0.6, 60),
    ['noise', 0, 0.18, 0.7],
    t(130, 0.02, 0.18, 'triangle', 0.5, 50),
  ],
  hitResisted: [
    t(420, 0, 0.08, 'triangle', 0.4, 300),
    ['noise', 0, 0.04, 0.25],
  ],
  crit: [t(2093, 0, 0.06, 'square', 0.35), t(2637, 0.05, 0.12, 'square', 0.35)],
  miss: [t(1200, 0, 0.18, 'sine', 0.4, 500)],
  immune: [t(330, 0, 0.07, 'square', 0.35), t(262, 0.08, 0.12, 'square', 0.35)],
  fail: [t(196, 0, 0.18, 'sawtooth', 0.3, 150)],
  heal: [
    t(784, 0, 0.07, 'triangle', 0.5),
    t(988, 0.06, 0.07, 'triangle', 0.5),
    t(1319, 0.12, 0.14, 'triangle', 0.5),
  ],
  statUp: [t(659, 0, 0.06, 'square', 0.3), t(880, 0.06, 0.09, 'square', 0.3)],
  statDown: [t(587, 0, 0.06, 'square', 0.3), t(440, 0.06, 0.09, 'square', 0.3)],
  brn: [t(300, 0, 0.22, 'sawtooth', 0.3, 180), ['noise', 0, 0.2, 0.25]],
  par: [
    t(1800, 0, 0.04, 'square', 0.35),
    t(1500, 0.06, 0.04, 'square', 0.35),
    t(1900, 0.12, 0.06, 'square', 0.35),
  ],
  psn: [
    t(500, 0, 0.1, 'sine', 0.45, 250),
    t(460, 0.11, 0.1, 'sine', 0.45, 230),
  ],
  frz: [
    t(2400, 0, 0.08, 'triangle', 0.4),
    t(2800, 0.07, 0.08, 'triangle', 0.4),
    t(3200, 0.14, 0.1, 'triangle', 0.35),
  ],
  slp: [
    t(520, 0, 0.1, 'sine', 0.4),
    t(440, 0.1, 0.1, 'sine', 0.4),
    t(370, 0.2, 0.12, 'sine', 0.35),
  ],
  statusDefault: [t(600, 0, 0.14, 'square', 0.3, 480)],
  victoryFanfare: [
    t(523, 0, 0.12),
    t(523, 0.14, 0.12),
    t(523, 0.28, 0.12),
    t(523, 0.42, 0.3),
    t(415, 0.76, 0.3),
    t(466, 1.08, 0.3),
    t(523, 1.4, 0.18),
    t(466, 1.58, 0.1),
    t(523, 1.68, 0.5),
    t(131, 0, 0.4, 'triangle', 0.5),
    t(131, 0.42, 0.3, 'triangle', 0.5),
    t(104, 0.76, 0.3, 'triangle', 0.5),
    t(117, 1.08, 0.3, 'triangle', 0.5),
    t(131, 1.4, 0.78, 'triangle', 0.5),
  ],
  defeatSting: [
    t(440, 0, 0.3),
    t(415, 0.32, 0.3),
    t(392, 0.64, 0.3),
    t(330, 0.96, 0.5),
    t(110, 0, 0.3, 'triangle', 0.5),
    t(104, 0.32, 0.3, 'triangle', 0.5),
    t(98, 0.64, 0.3, 'triangle', 0.5),
    t(82, 0.96, 0.5, 'triangle', 0.5),
  ],
}

// Subtle per-type flavor on the move beat
export const MOVE_TYPE_RECIPES = {
  normal: [t(660, 0, 0.08, 'square', 0.22)],
  fire: [['noise', 0, 0.16, 0.22], t(500, 0, 0.16, 'sawtooth', 0.18, 900)],
  water: [t(900, 0, 0.14, 'sine', 0.25, 400)],
  electric: [
    t(2200, 0, 0.04, 'square', 0.2),
    t(1700, 0.05, 0.04, 'square', 0.2),
    t(2400, 0.1, 0.05, 'square', 0.2),
  ],
  grass: [
    t(700, 0, 0.07, 'triangle', 0.28),
    t(880, 0.07, 0.09, 'triangle', 0.28),
  ],
  ice: [
    t(2600, 0, 0.06, 'triangle', 0.2),
    t(3100, 0.06, 0.08, 'triangle', 0.18),
  ],
  fighting: [t(180, 0, 0.1, 'square', 0.28, 80)],
  poison: [t(420, 0, 0.14, 'sine', 0.25, 200)],
  ground: [t(90, 0, 0.18, 'triangle', 0.4, 50), ['noise', 0, 0.12, 0.2]],
  flying: [['noise', 0, 0.14, 0.16], t(1000, 0, 0.14, 'sine', 0.18, 1600)],
  psychic: [
    t(1200, 0, 0.18, 'sine', 0.22, 1500),
    t(1212, 0, 0.18, 'sine', 0.18),
  ],
  bug: [
    t(1400, 0, 0.03, 'square', 0.18),
    t(1400, 0.05, 0.03, 'square', 0.18),
    t(1400, 0.1, 0.03, 'square', 0.18),
  ],
  rock: [['noise', 0, 0.08, 0.3], t(240, 0.02, 0.1, 'square', 0.22, 120)],
  ghost: [t(600, 0, 0.2, 'sine', 0.22, 300), t(606, 0, 0.2, 'triangle', 0.15)],
  dragon: [t(330, 0, 0.18, 'sawtooth', 0.2, 220)],
  dark: [t(160, 0, 0.16, 'square', 0.25, 110)],
  steel: [
    t(1800, 0, 0.05, 'square', 0.2),
    t(2700, 0.03, 0.12, 'triangle', 0.18),
  ],
  fairy: [
    t(1568, 0, 0.06, 'triangle', 0.22),
    t(2093, 0.06, 0.1, 'triangle', 0.22),
  ],
}

export function hasMoveTypeRecipe(type) {
  return Object.hasOwn(MOVE_TYPE_RECIPES, String(type ?? '').toLowerCase())
}

let noiseBuffer = null
const activeNodes = new Set()
let cry = null
let cryToken = 0

function track(node) {
  activeNodes.add(node)
  node.onended = () => activeNodes.delete(node)
}

export function getNoiseBuffer(ctx) {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * 0.5),
      ctx.sampleRate,
    )
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  return noiseBuffer
}

function getNoise(ctx) {
  const src = ctx.createBufferSource()
  src.buffer = getNoiseBuffer(ctx)
  return src
}

function playRecipe(recipe) {
  const ctx = getBattleAudioContext()
  const bus = getSfxBus()
  if (!ctx || !bus || !recipe || ctx.state !== 'running') return
  try {
    const now = ctx.currentTime + 0.01
    for (const n of recipe) {
      const isNoise = n[0] === 'noise'
      const [at, dur, gain] = isNoise ? [n[1], n[2], n[3]] : [n[1], n[2], n[4]]
      const env = ctx.createGain()
      const start = now + at
      env.gain.setValueAtTime(0.0001, start)
      env.gain.exponentialRampToValueAtTime(gain, start + 0.008)
      env.gain.exponentialRampToValueAtTime(0.0001, start + dur)
      env.connect(bus)
      let node
      if (isNoise) {
        node = getNoise(ctx)
      } else {
        node = ctx.createOscillator()
        node.type = n[3]
        node.frequency.setValueAtTime(n[0], start)
        if (n[5]) node.frequency.exponentialRampToValueAtTime(n[5], start + dur)
      }
      node.connect(env)
      node.start(start)
      node.stop(start + dur + 0.02)
      track(node)
    }
  } catch {
    // Synth unavailable: stay silent
  }
}

export function playSfx(name) {
  playRecipe(SFX[name])
}

export function playMoveTypeSfx(type) {
  playRecipe(
    MOVE_TYPE_RECIPES[String(type ?? '').toLowerCase()] ??
      MOVE_TYPE_RECIPES.normal,
  )
}

export function stopCry() {
  cryToken += 1
  if (!cry) return
  try {
    cry.pause()
  } catch {
    // Ignore cleanup errors
  }
  cry = null
}

// Separate Audio slot from Rotom's cry in sound.js
export function playBattleCry(dexNum, { faint = false } = {}) {
  if (!dexNum || typeof Audio === 'undefined') return
  stopCry()
  const token = cryToken
  const urls = [
    `${CRY_BASE}/latest/${dexNum}.ogg`,
    `${CRY_BASE}/legacy/${dexNum}.ogg`,
  ]
  const tryIndex = (i) => {
    if (i >= urls.length || token !== cryToken) return
    try {
      const audio = new Audio(urls[i])
      audio.volume = faint ? 0.4 : 0.45
      audio.playbackRate = faint ? 0.68 : 1
      audio.preservesPitch = false
      audio.mozPreservesPitch = false
      audio.webkitPreservesPitch = false
      cry = audio
      const next = () => {
        if (cry === audio) tryIndex(i + 1)
      }
      audio.addEventListener('error', next, { once: true })
      audio.play()?.catch?.(next)
    } catch {
      tryIndex(i + 1)
    }
  }
  tryIndex(0)
}

export function stopBattleSfx() {
  stopCry()
  for (const node of activeNodes) {
    try {
      node.stop()
    } catch {
      // Already stopped
    }
  }
  activeNodes.clear()
}

function activeDexNum(state, side) {
  const s = state?.sides?.[side]
  return s?.pokemon?.[s.activeIndex]?.dexNum
}

// Plays the cues for one playback beat. Returns the list of cue names (useful for checks).
export function playBattleBeatCue(beat, state) {
  if (!beat) return []
  const cues = []
  const sfx = (name) => {
    cues.push(name)
    playSfx(name)
  }
  switch (beat.type) {
    case 'recall':
      sfx('ballRecall')
      break
    case 'switch':
      sfx('ballThrow')
      cues.push('cry')
      playBattleCry(activeDexNum(state, beat.side))
      break
    case 'move':
      cues.push(`type:${beat.moveType}`)
      playMoveTypeSfx(beat.moveType)
      break
    case 'damage': {
      if (!beat.tookDamage) break
      const c = beat.callouts ?? []
      sfx(
        c.includes('supereffective')
          ? 'hitSuper'
          : c.includes('resisted')
            ? 'hitResisted'
            : 'hitNormal',
      )
      if (c.includes('crit')) sfx('crit')
      break
    }
    case 'callout': {
      const c = beat.callouts ?? []
      if (c.includes('miss')) sfx('miss')
      else if (c.includes('immune')) sfx('immune')
      else if (c.includes('fail')) sfx('fail')
      break
    }
    case 'heal':
      sfx('heal')
      break
    case 'status': {
      const map = {
        brn: 'brn',
        par: 'par',
        psn: 'psn',
        tox: 'psn',
        frz: 'frz',
        slp: 'slp',
      }
      sfx(map[beat.status] ?? 'statusDefault')
      break
    }
    case 'stat':
      sfx(beat.direction === 'down' ? 'statDown' : 'statUp')
      break
    case 'transform':
      sfx('transform')
      break
    case 'faint':
      cues.push('faintCry')
      playBattleCry(activeDexNum(state, beat.side), { faint: true })
      break
    default:
      break
  }
  return cues
}
