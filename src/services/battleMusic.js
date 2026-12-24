import {
  getBattleAudioContext,
  getMasterBus,
  getNoiseBuffer,
} from './battleAudio'

// Original 4-channel Game Boy style loops (lead, harmony, triangle bass, noise drums).
// Patterns are 32 sixteenth-note steps; '.' = rest, '-' = hold the previous note.

const THEMES = {
  standard: {
    bpm: 148,
    lead: 'E5 . G5 A5 . G5 E5 . D5 . E5 . G5 . . . C5 . E5 G5 . E5 C5 . D5 E5 D5 . C5 . . .',
    harm: 'C4 . . . G4 . . . B3 . . . G4 . . . A3 . . . E4 . . . G3 . . . B3 . . .',
    bass: 'C3 . C3 . G2 . C3 . G2 . G2 . D3 . G2 . A2 . A2 . E3 . A2 . G2 . G2 . B2 . D3 .',
    drums: 'k . h . s . h . k . h k s . h . k . h . s . h . k . h k s . h s',
  },
  gym: {
    bpm: 156,
    lead: 'D5 D5 . A5 . G5 F#5 . E5 . F#5 G5 . A5 . . B4 . D5 F#5 . E5 D5 . C#5 . E5 . D5 . . .',
    harm: 'D4 . A3 . D4 . A3 . A3 . E4 . A3 . E4 . B3 . F#4 . B3 . F#4 . A3 . E4 . A3 . C#4 .',
    bass: 'D2 D2 A2 D2 D2 D2 A2 D2 A2 A2 E3 A2 A2 A2 E3 A2 B2 B2 F#3 B2 B2 B2 F#3 B2 A2 A2 E3 A2 A2 C#3 E3 G3',
    drums: 'k . h . s . h . k k h . s . h . k . h . s . h . k k h . s . s s',
  },
  rival: {
    bpm: 154,
    lead: 'A4 . A4 C5 . E5 . D5 C5 . A4 . G4 . A4 . E5 . E5 G5 . A5 . G5 E5 D5 . C5 . B4 . .',
    harm: '. E4 . . G4 . . . . E4 . . D4 . . . . G4 . . B4 . . . . E4 . . G4 . F4 .',
    bass: 'A2 . . A2 E3 . A2 . G2 . . G2 D3 . G2 . C3 . . C3 G3 . C3 . E2 . E2 . B2 . E3 .',
    drums: 'k . . k s . . h k . k . s . h h k . . k s . . h k . k h s . s .',
  },
  villain: {
    bpm: 136,
    lead: 'E4 . . G4 . . F#4 . F4 . . E4 . . . . B4 . . A4 . . G#4 . G4 . F#4 . F4 . . .',
    harm: 'E3 . . . . . . . B2 . . . . . . . E3 . . . . . . . B2 . . . C3 . . .',
    bass: 'E2 . E2 . B2 . E2 . E2 . E2 . C3 . B2 . E2 . E2 . B2 . E2 . F2 . E2 . D#2 . D2 .',
    drums: 'k . . . h . s . . . k . h . . . k . . . h . s . . . k . h . s h',
  },
  elite: {
    bpm: 160,
    lead: 'C5 . . Eb5 . D5 . . C5 . B4 . C5 . . . G4 . . Bb4 . A4 . . G4 . F#4 . G4 . . .',
    harm: 'C4 . . . . . G4 . . . . . Eb4 . . . G3 . . . . . D4 . . . . . Bb3 . . .',
    bass: 'C2 . C3 . C2 . C3 . C2 . C3 . B2 . C3 . G2 . G3 . G2 . G3 . G2 . F#2 . G2 . Bb2 .',
    drums: 'k . . h s . h . k . k h s . h s k . . h s . h . k . k h s . s s',
  },
  champion: {
    bpm: 168,
    lead: 'A5 C#6 E6 C#6 A5 C#6 E6 C#6 B5 D6 F#6 D6 B5 D6 F#6 D6 G5 B5 D6 B5 G5 B5 D6 B5 A5 C#6 E6 A6 G#6 E6 C#6 B5',
    harm: 'A4 . . . E5 . . . B4 . . . F#5 . . . G4 . . . D5 . . . E5 . . . E4 . . .',
    bass: 'A2 A2 A2 A2 A2 A2 A2 A2 B2 B2 B2 B2 B2 B2 B2 B2 G2 G2 G2 G2 G2 G2 G2 G2 E2 E2 E2 E2 E2 E2 E2 E2',
    drums: 'k . h . s . h . k . h . s . h h k . h . s . h . k . h k s . s s',
  },
}

const TIER_THEME = {
  gym: 'gym',
  rival: 'rival',
  villain: 'villain',
  elite: 'elite',
  champion: 'champion',
  legend: 'champion',
}

export function resolveMusicTheme(tier) {
  return TIER_THEME[tier] ?? 'standard'
}

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
export function noteFreq(name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name)
  if (!m) return 0
  const accidental = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0
  const midi = (Number(m[3]) + 1) * 12 + SEMI[m[1]] + accidental
  return 440 * 2 ** ((midi - 69) / 12)
}

let musicGain = null
let enabled = false
let timer = null
let current = null
const nodes = new Set()

function playNote(ctx, type, freq, at, dur, gain) {
  if (!freq) return
  const osc = ctx.createOscillator()
  const env = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  env.gain.setValueAtTime(0.0001, at)
  env.gain.linearRampToValueAtTime(gain, at + 0.004)
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  osc.connect(env)
  env.connect(musicGain)
  osc.start(at)
  osc.stop(at + dur + 0.02)
  nodes.add(osc)
  osc.onended = () => nodes.delete(osc)
}

function playDrum(ctx, kind, at) {
  if (kind === '.') return
  const src = ctx.createBufferSource()
  src.buffer = getNoiseBuffer(ctx)
  const filter = ctx.createBiquadFilter()
  const env = ctx.createGain()
  const dur = kind === 'k' ? 0.1 : kind === 's' ? 0.12 : 0.035
  const peak = kind === 'h' ? 0.25 : 0.7
  filter.type = kind === 'k' ? 'lowpass' : 'highpass'
  filter.frequency.value = kind === 'k' ? 180 : kind === 's' ? 1200 : 6000
  env.gain.setValueAtTime(0.0001, at)
  env.gain.linearRampToValueAtTime(peak, at + 0.003)
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  src.connect(filter)
  filter.connect(env)
  env.connect(musicGain)
  src.start(at)
  src.stop(at + dur + 0.02)
  nodes.add(src)
  src.onended = () => nodes.delete(src)
}

function scheduleStep(ctx, theme, step, at, stepDur) {
  const channels = [
    ['lead', 'square', 0.22, 0.9],
    ['harm', 'square', 0.1, 1.8],
    ['bass', 'triangle', 0.55, 0.85],
  ]
  for (const [key, type, gain, len] of channels) {
    const tok = theme[key][step]
    if (tok === '.' || tok === '-') continue
    let held = 1
    while (theme[key][(step + held) % 32] === '-' && held < 8) held += 1
    playNote(ctx, type, noteFreq(tok), at, stepDur * held * len, gain)
  }
  playDrum(ctx, theme.drums[step], at)
}

export function setMusicEnabled(on) {
  enabled = Boolean(on)
  if (!enabled) stopBattleMusic()
}

export function startBattleMusic(tier) {
  stopBattleMusic()
  if (!enabled) return
  const ctx = getBattleAudioContext()
  if (!ctx) return
  try {
    if (!musicGain) {
      musicGain = ctx.createGain()
      musicGain.gain.value = 0.16
      musicGain.connect(getMasterBus())
    }
    const raw = THEMES[resolveMusicTheme(tier)]
    const theme = Object.fromEntries(
      Object.entries(raw).map(([k, v]) => [
        k,
        typeof v === 'string' ? v.split(' ') : v,
      ]),
    )
    const stepDur = 60 / theme.bpm / 4
    current = { theme, step: 0, next: ctx.currentTime + 0.06, stepDur }
    const tick = () => {
      if (!current || ctx.state !== 'running') return
      // Fell behind (tab throttled): resync instead of bursting queued notes
      if (current.next < ctx.currentTime) current.next = ctx.currentTime + 0.02
      while (current.next < ctx.currentTime + 0.12) {
        scheduleStep(
          ctx,
          current.theme,
          current.step,
          current.next,
          current.stepDur,
        )
        current.next += current.stepDur
        current.step = (current.step + 1) % 32
      }
    }
    tick()
    timer = setInterval(tick, 30)
  } catch {
    stopBattleMusic()
  }
}

export function stopBattleMusic() {
  if (timer) clearInterval(timer)
  timer = null
  current = null
  for (const node of nodes) {
    try {
      node.stop()
    } catch {
      // Already stopped
    }
  }
  nodes.clear()
}
