import './vite-compat.mjs'
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'

// Minimal Web Audio mock that records what the synth schedules
function installAudioMock({ state = 'suspended', session } = {}) {
  const log = { contexts: 0, resumed: 0, silentStarts: 0, ramps: [], starts: 0 }
  class Param {
    constructor(v = 1) {
      this.value = v
    }
    setValueAtTime(v) {
      this.check(v)
    }
    linearRampToValueAtTime(v) {
      this.check(v)
    }
    exponentialRampToValueAtTime(v) {
      // Safari throws when an exponential ramp targets 0 or less
      if (!(v > 0)) throw new RangeError('exponential ramp target must be > 0')
      log.ramps.push(v)
    }
    check(v) {
      if (!Number.isFinite(v))
        throw new TypeError('non-finite AudioParam value')
    }
  }
  const node = () => ({
    connect(target) {
      return target
    },
    disconnect() {},
  })
  class FakeAudioContext {
    constructor() {
      log.contexts += 1
      this.state = state
      this.sampleRate = 48000
      this.currentTime = 0
      this.destination = node()
    }
    resume() {
      log.resumed += 1
      this.state = 'running'
      return Promise.resolve()
    }
    createGain() {
      return { ...node(), gain: new Param(1) }
    }
    createDynamicsCompressor() {
      return {
        ...node(),
        threshold: new Param(),
        knee: new Param(),
        ratio: new Param(),
        attack: new Param(),
        release: new Param(),
      }
    }
    createOscillator() {
      return {
        ...node(),
        type: 'sine',
        frequency: new Param(440),
        setPeriodicWave() {},
        start() {
          log.starts += 1
        },
        stop() {},
      }
    }
    createBufferSource() {
      return {
        ...node(),
        buffer: null,
        start() {
          log.starts += 1
          if (this.buffer?.silent) log.silentStarts += 1
        },
        stop() {},
      }
    }
    createBuffer(channels, length) {
      const data = new Float32Array(length)
      return {
        silent: length === 1,
        getChannelData: () => data,
      }
    }
    createBiquadFilter() {
      return {
        ...node(),
        type: 'lowpass',
        frequency: new Param(),
        Q: new Param(),
      }
    }
    createWaveShaper() {
      return { ...node(), curve: null }
    }
    createPeriodicWave() {
      return {}
    }
  }
  globalThis.AudioContext = FakeAudioContext
  const listeners = {}
  globalThis.document = {
    hidden: false,
    addEventListener: (type, fn) => {
      listeners[type] = fn
    },
  }
  if (session) globalThis.navigator.audioSession = session
  else delete globalThis.navigator.audioSession
  return { log, listeners }
}

let variant = 0
async function freshModule() {
  variant += 1
  return import(`../src/services/battleAudio.js?v=${variant}`)
}

describe('battle audio on iOS Safari', () => {
  test('unlock switches the audio session to playback and resumes a suspended context', async () => {
    const session = { type: 'auto' }
    const { log } = installAudioMock({ state: 'suspended', session })
    const audio = await freshModule()
    const ctx = audio.unlockBattleAudio()
    assert.equal(session.type, 'playback')
    assert.equal(log.resumed, 1)
    assert.equal(ctx.state, 'running')
    assert.equal(log.silentStarts, 1)
  })

  test('unlock resumes an interrupted context and primes only once', async () => {
    const { log } = installAudioMock({ state: 'interrupted' })
    const audio = await freshModule()
    const ctx = audio.unlockBattleAudio()
    assert.equal(log.resumed, 1)
    ctx.state = 'interrupted'
    audio.unlockBattleAudio()
    assert.equal(log.resumed, 2)
    assert.equal(log.silentStarts, 1)
    assert.equal(log.contexts, 1)
  })

  test('returning to the page resumes an interrupted context', async () => {
    const { listeners } = installAudioMock({ state: 'suspended' })
    const audio = await freshModule()
    const ctx = audio.unlockBattleAudio()
    ctx.state = 'interrupted'
    listeners.visibilitychange()
    assert.equal(ctx.state, 'running')
  })

  test('move SFX and end jingles schedule without zero exponential ramps', async () => {
    const { log } = installAudioMock({
      state: 'suspended',
      session: { type: 'auto' },
    })
    const audio = await freshModule()
    audio.unlockBattleAudio()
    for (const type of ['fire', 'water', 'electric', 'normal', 'ghost']) {
      audio.playMoveTypeSfx(type)
    }
    audio.playSfx('victoryFanfare')
    audio.playSfx('defeatSting')
    audio.playSfx('hitSuper')
    assert.ok(log.starts > 5)
    assert.ok(log.ramps.every((v) => v > 0))
  })

  test('works without the Audio Session API', async () => {
    installAudioMock({ state: 'suspended' })
    const audio = await freshModule()
    assert.equal(audio.unlockBattleAudio().state, 'running')
  })
})
