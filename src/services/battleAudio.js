// Handcrafted retro SFX for the Battle Arena. Everything fails silently when
// Web Audio or Audio elements are missing (headless / blocked autoplay).

import { IMPACT_RECIPES, buildMoveRecipe } from './battleSfxRecipes'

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
    // SFX get their own tuned compressor so music keeps its original bus
    const sfxComp = ctx.createDynamicsCompressor()
    sfxComp.threshold.value = -12
    sfxComp.knee.value = 12
    sfxComp.ratio.value = 6
    sfxComp.attack.value = 0.003
    sfxComp.release.value = 0.15
    sfxComp.connect(ctx.destination)
    sfxBus = ctx.createGain()
    sfxBus.gain.value = 0.76
    sfxBus.connect(sfxComp)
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

// iOS routes Web Audio through the "ambient" session, which the Ring/Silent
// switch mutes, while <audio> cries use "playback" and keep playing.
function preferPlaybackSession() {
  try {
    const session = globalThis.navigator?.audioSession
    if (session && session.type !== 'playback') session.type = 'playback'
  } catch {
    // Audio Session API missing or read-only: keep the default session
  }
}

// iOS needs a sound started inside the tap before Web Audio counts as unlocked
let gesturePrimed = false
function primeWithSilentBuffer(c) {
  if (gesturePrimed) return
  gesturePrimed = true
  try {
    const src = c.createBufferSource()
    src.buffer = c.createBuffer(1, 1, 22050)
    src.connect(c.destination)
    src.start(0)
  } catch {
    // Priming unsupported: resume() alone has to do
  }
}

function resumeIfNeeded(c) {
  // WebKit also uses 'interrupted' (after backgrounding, calls, Siri)
  if (!c || c.state === 'running' || c.state === 'closed') return
  try {
    c.resume()?.catch?.(() => {})
  } catch {
    // Autoplay blocked: stay silent
  }
}

// Coming back from the background can leave the context 'interrupted'
let watchingVisibility = false
function watchVisibility() {
  if (watchingVisibility || typeof document === 'undefined') return
  watchingVisibility = true
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) resumeIfNeeded(ctx)
  })
}

// Call synchronously inside a user gesture (click/tap)
export function unlockBattleAudio() {
  preferPlaybackSession()
  const c = getBattleAudioContext()
  if (c) {
    primeWithSilentBuffer(c)
    watchVisibility()
  }
  resumeIfNeeded(c)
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

// End stingers keep their old loudness after the SFX bus was raised for moves
const STING_TRIM = 0.35 / 0.76

const SFX = {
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

// Kept for hasMoveTypeRecipe; move playback now uses archetype recipes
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

function playRecipe(recipe, trim = 1) {
  const ctx = getBattleAudioContext()
  const bus = getSfxBus()
  if (!ctx || !bus || !recipe || ctx.state !== 'running') return
  try {
    const now = ctx.currentTime + 0.01
    for (const n of recipe) {
      const isNoise = n[0] === 'noise'
      const [at, dur, gain] = isNoise
        ? [n[1], n[2], n[3] * trim]
        : [n[1], n[2], n[4] * trim]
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

// ---------- upgraded synth primitives ----------

let sfxWhite = null
let sfxBrown = null
let pulseWaves = null
let driveCurve = null

function makeNoise(ctx, brown) {
  const buf = ctx.createBuffer(
    1,
    Math.floor(ctx.sampleRate * 1.4),
    ctx.sampleRate,
  )
  const data = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < data.length; i++) {
    const w = Math.random() * 2 - 1
    if (brown) {
      last = (last + 0.02 * w) / 1.02
      data[i] = Math.max(-1, Math.min(1, last * 3.5))
    } else {
      data[i] = w
    }
  }
  return buf
}

function sfxNoiseBuffer(ctx, color) {
  if (color === 'brown') {
    if (!sfxBrown || sfxBrown.sampleRate !== ctx.sampleRate)
      sfxBrown = makeNoise(ctx, true)
    return sfxBrown
  }
  if (!sfxWhite || sfxWhite.sampleRate !== ctx.sampleRate)
    sfxWhite = makeNoise(ctx, false)
  return sfxWhite
}

// Game Boy pulse waves (12.5% / 25% duty), built once per context
function pulseWave(ctx, duty) {
  if (!pulseWaves || pulseWaves.ctx !== ctx) {
    const make = (d) => {
      const n = 32
      const real = new Float32Array(n)
      const imag = new Float32Array(n)
      for (let k = 1; k < n; k++)
        imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * d)
      return ctx.createPeriodicWave(real, imag)
    }
    pulseWaves = { ctx, p12: make(0.125), p25: make(0.25) }
  }
  return pulseWaves[duty]
}

function drive(ctx) {
  if (!driveCurve) {
    const n = 512
    driveCurve = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1
      driveCurve[i] = Math.tanh(x * 2) / Math.tanh(2)
    }
  }
  const shaper = ctx.createWaveShaper()
  shaper.curve = driveCurve
  return shaper
}

function startSource(node, start, end) {
  node.start(start)
  node.stop(end)
  track(node)
}

function playLayers(layers) {
  const ctx = getBattleAudioContext()
  const bus = getSfxBus()
  if (!ctx || !bus || !layers?.length || ctx.state !== 'running') return
  try {
    const now = ctx.currentTime + 0.01
    for (const l of layers) {
      const start = now + (l.at ?? 0)
      const dur = Math.max(0.02, l.dur)
      const end = start + dur
      const peak = l.g ?? 0.3

      // Envelope: fast attack -> body -> release tail
      const env = ctx.createGain()
      const attack = Math.min(0.006, dur * 0.2)
      env.gain.setValueAtTime(0.0001, start)
      env.gain.linearRampToValueAtTime(peak, start + attack)
      if (l.swell) {
        env.gain.linearRampToValueAtTime(peak, start + dur * 0.5)
        env.gain.linearRampToValueAtTime(peak * 0.7, start + dur * 0.8)
      } else {
        // Explicit sustain point so linearRampToValueAtTime(end) never cancels a setTargetAtTime curve
        env.gain.linearRampToValueAtTime(peak * 0.68, start + dur * 0.62)
      }
      env.gain.linearRampToValueAtTime(0.0001, end)
      env.connect(bus)

      let head = env
      if (l.trem) {
        const tg = ctx.createGain()
        tg.gain.value = 1 - l.trem.depth / 2
        const lfo = ctx.createOscillator()
        lfo.frequency.value = l.trem.rate
        const depth = ctx.createGain()
        depth.gain.value = l.trem.depth / 2
        lfo.connect(depth).connect(tg.gain)
        tg.connect(head)
        head = tg
        startSource(lfo, start, end + 0.02)
      }
      if (l.filter) {
        const [type, f0, f1, q] = l.filter
        const bq = ctx.createBiquadFilter()
        bq.type = type
        bq.Q.value = q ?? 1
        bq.frequency.setValueAtTime(Math.max(20, f0), start)
        if (f1 && f1 !== f0) {
          if (l.sweepPeak) {
            bq.frequency.exponentialRampToValueAtTime(
              Math.max(20, f1 * 1.6),
              start + dur * l.sweepPeak,
            )
          }
          bq.frequency.exponentialRampToValueAtTime(Math.max(20, f1), end)
        }
        bq.connect(head)
        head = bq
      }
      if (l.drive) {
        const sh = drive(ctx)
        sh.connect(head)
        head = sh
      }

      let node
      if (l.src === 'noise') {
        node = ctx.createBufferSource()
        node.buffer = sfxNoiseBuffer(ctx, l.color)
      } else {
        node = ctx.createOscillator()
        if (l.wave === 'p12' || l.wave === 'p25')
          node.setPeriodicWave(pulseWave(ctx, l.wave))
        else node.type = l.wave ?? 'square'
        const f = Math.max(20, l.f ?? 440)
        node.frequency.setValueAtTime(f, start)
        if (l.f2)
          node.frequency.exponentialRampToValueAtTime(Math.max(20, l.f2), end)
        if (l.vib) {
          const lfo = ctx.createOscillator()
          lfo.frequency.value = l.vib.rate
          const depth = ctx.createGain()
          depth.gain.value = l.vib.depth
          lfo.connect(depth).connect(node.frequency)
          startSource(lfo, start, end + 0.02)
        }
        if (l.fm) {
          const mod = ctx.createOscillator()
          mod.frequency.setValueAtTime(f * l.fm.ratio, start)
          if (l.f2)
            mod.frequency.exponentialRampToValueAtTime(
              Math.max(20, l.f2 * l.fm.ratio),
              end,
            )
          const depth = ctx.createGain()
          depth.gain.setValueAtTime(l.fm.depth, start)
          if (l.fm.depth2)
            depth.gain.exponentialRampToValueAtTime(l.fm.depth2, end)
          mod.connect(depth).connect(node.frequency)
          startSource(mod, start, end + 0.02)
        }
      }
      node.connect(head)
      startSource(node, start, end + 0.02)
    }
  } catch {
    // Synth unavailable: stay silent
  }
}

export function playSfx(name) {
  if (IMPACT_RECIPES[name]) playLayers(IMPACT_RECIPES[name]())
  else playRecipe(SFX[name], STING_TRIM)
}

export function playMoveSfx(beat) {
  const recipe = buildMoveRecipe(beat)
  playLayers(recipe.layers)
  return recipe.cue
}

export function playMoveTypeSfx(type) {
  return playMoveSfx({ moveType: type, category: 'Special', basePower: 75 })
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
      cues.push(playMoveSfx(beat))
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
