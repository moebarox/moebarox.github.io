/**
 * Fully generative ambient audio — no audio files to download. A soft pad of
 * detuned oscillators, occasional pentatonic chimes, filtered-noise footsteps.
 * Nothing is created until the user unmutes (sound is off by default, per
 * browser autoplay norms), so this costs zero until opted into.
 */
export interface AudioSystem {
  setMuted(muted: boolean): void
  footstep(): void
  ui(kind: 'open' | 'close'): void
  dispose(): void
}

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0]

export function createAudio(): AudioSystem {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let chimeTimer: ReturnType<typeof setTimeout> | null = null
  let muted = true

  function ensureContext() {
    if (ctx) return
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)

    // Ambient pad: two slow detuned oscillators through a gentle lowpass.
    const pad = ctx.createGain()
    pad.gain.value = 0.05
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 420
    for (const [freq, detune] of [
      [130.81, 0],
      [196.0, 4],
      [261.63, -3],
    ]) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq
      osc.detune.value = detune
      osc.connect(filter)
      osc.start()
    }
    filter.connect(pad)
    pad.connect(master)

    // Slow swell so the pad breathes.
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.05
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.02
    lfo.connect(lfoGain)
    lfoGain.connect(pad.gain)
    lfo.start()

    scheduleChime()
  }

  function scheduleChime() {
    chimeTimer = setTimeout(() => {
      if (ctx && !muted) {
        const note = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)]
        pluck(note, 0.035, 2.4)
      }
      scheduleChime()
    }, 4500 + Math.random() * 6500)
  }

  function pluck(freq: number, gain: number, decay: number) {
    if (!ctx || !master) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    const pan = ctx.createStereoPanner()
    pan.pan.value = (Math.random() - 0.5) * 0.8
    osc.connect(g)
    g.connect(pan)
    pan.connect(master)
    osc.start(t)
    osc.stop(t + decay)
  }

  function noiseBurst(duration: number, freq: number, gain: number) {
    if (!ctx || !master) return
    const t = ctx.currentTime
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = 1.2
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    src.connect(filter)
    filter.connect(g)
    g.connect(master)
    src.start(t)
  }

  let lastStep = 0

  return {
    setMuted(m) {
      muted = m
      if (!m) {
        ensureContext()
        void ctx!.resume()
      }
      if (master && ctx) {
        master.gain.cancelScheduledValues(ctx.currentTime)
        master.gain.linearRampToValueAtTime(m ? 0 : 1, ctx.currentTime + 0.6)
      }
    },
    footstep() {
      if (muted || !ctx) return
      const now = ctx.currentTime
      if (now - lastStep < 0.12) return
      lastStep = now
      noiseBurst(0.07, 900 + Math.random() * 300, 0.04)
    },
    ui(kind) {
      if (muted || !ctx) return
      if (kind === 'open') {
        pluck(659.25, 0.05, 0.8)
        pluck(987.77, 0.04, 1.0)
      } else {
        pluck(587.33, 0.04, 0.7)
      }
    },
    dispose() {
      if (chimeTimer) clearTimeout(chimeTimer)
      void ctx?.close()
      ctx = null
    },
  }
}
