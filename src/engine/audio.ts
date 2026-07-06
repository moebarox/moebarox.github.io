/**
 * Fully generative ambient audio — no audio files to download. A relaxing
 * lo-fi meadow: a mellow low-passed pad, breathing wind, occasional bird
 * chirps, and a rare soft chime. Sound is on by default; the AudioContext
 * can only start after the first user gesture (browser autoplay policy), so
 * playback begins on the first click/keypress. It suspends whenever the tab
 * loses visibility.
 */
export interface AudioSystem {
  setMuted(muted: boolean): void
  ui(kind: 'open' | 'close'): void
  dispose(): void
}

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0]

export function createAudio(): AudioSystem {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  const timers: ReturnType<typeof setTimeout>[] = []
  let muted = false
  let disposed = false

  function resumeOnGesture() {
    const resume = () => {
      if (ctx && !muted && !document.hidden) void ctx.resume()
    }
    window.addEventListener('pointerdown', resume, { once: true })
    window.addEventListener('keydown', resume, { once: true })
  }

  function onVisibility() {
    if (!ctx) return
    if (document.hidden) {
      void ctx.suspend()
    } else if (!muted) {
      void ctx.resume()
    }
  }

  function ensureContext() {
    if (ctx || disposed) return
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)

    buildPad(ctx, master)
    buildWind(ctx, master)
    scheduleBirds()
    scheduleChimes()

    document.addEventListener('visibilitychange', onVisibility)
    if (ctx.state === 'suspended') resumeOnGesture()
  }

  // --- mellow lo-fi pad ------------------------------------------------------
  function buildPad(ac: AudioContext, out: GainNode) {
    const pad = ac.createGain()
    pad.gain.value = 0.035
    const filter = ac.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 320
    filter.Q.value = 0.4
    for (const [freq, detune] of [
      [130.81, 0], // C3
      [164.81, -4], // E3
      [196.0, 5], // G3
    ]) {
      const osc = ac.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = freq
      osc.detune.value = detune
      osc.connect(filter)
      osc.start()
    }
    filter.connect(pad)
    pad.connect(out)

    // Slow swell so the pad breathes.
    const lfo = ac.createOscillator()
    lfo.frequency.value = 0.045
    const lfoGain = ac.createGain()
    lfoGain.gain.value = 0.015
    lfo.connect(lfoGain)
    lfoGain.connect(pad.gain)
    lfo.start()
  }

  // --- wind: looping noise through a slowly wandering lowpass ---------------
  function buildWind(ac: AudioContext, out: GainNode) {
    const seconds = 4
    const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate)
    const data = buffer.getChannelData(0)
    let last = 0
    for (let i = 0; i < data.length; i++) {
      // cheap pink-ish noise (one-pole low-passed white)
      last = last * 0.97 + (Math.random() * 2 - 1) * 0.03
      data[i] = last * 8
    }
    const src = ac.createBufferSource()
    src.buffer = buffer
    src.loop = true

    const filter = ac.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 480
    filter.Q.value = 0.6
    const gain = ac.createGain()
    gain.gain.value = 0.035

    // Gusts: modulate both cutoff and gain very slowly.
    const gustLfo = ac.createOscillator()
    gustLfo.frequency.value = 0.06
    const toFreq = ac.createGain()
    toFreq.gain.value = 220
    gustLfo.connect(toFreq)
    toFreq.connect(filter.frequency)
    const toGain = ac.createGain()
    toGain.gain.value = 0.018
    gustLfo.connect(toGain)
    toGain.connect(gain.gain)
    gustLfo.start()

    src.connect(filter)
    filter.connect(gain)
    gain.connect(out)
    src.start()
  }

  // --- birds: short frequency-swept blips in little phrases -----------------
  function chirp(startAt: number, basePan: number) {
    if (!ctx || !master) return
    const t = ctx.currentTime + startAt
    const f0 = 2500 + Math.random() * 1300
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(f0, t)
    osc.frequency.exponentialRampToValueAtTime(f0 * (1.25 + Math.random() * 0.35), t + 0.045)
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.9, t + 0.09 + Math.random() * 0.05)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.02 + Math.random() * 0.012, t + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13)
    const pan = ctx.createStereoPanner()
    pan.pan.value = basePan
    osc.connect(g)
    g.connect(pan)
    pan.connect(master)
    osc.start(t)
    osc.stop(t + 0.16)
  }

  function scheduleBirds() {
    const timer = setTimeout(
      () => {
        if (ctx && !muted && !document.hidden) {
          const pan = (Math.random() - 0.5) * 1.4
          const n = 2 + Math.floor(Math.random() * 4)
          let at = 0
          for (let i = 0; i < n; i++) {
            chirp(at, pan)
            at += 0.11 + Math.random() * 0.14
          }
        }
        scheduleBirds()
      },
      4000 + Math.random() * 9000,
    )
    timers.push(timer)
  }

  // --- rare soft chime (lo-fi melodic touch) ---------------------------------
  function pluck(freq: number, gain: number, decay: number) {
    if (!ctx || !master) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = freq
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1800
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    const pan = ctx.createStereoPanner()
    pan.pan.value = (Math.random() - 0.5) * 0.8
    osc.connect(filter)
    filter.connect(g)
    g.connect(pan)
    pan.connect(master)
    osc.start(t)
    osc.stop(t + decay)
  }

  function scheduleChimes() {
    const timer = setTimeout(
      () => {
        if (ctx && !muted && !document.hidden) {
          pluck(PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)], 0.02, 2.8)
        }
        scheduleChimes()
      },
      9000 + Math.random() * 10000,
    )
    timers.push(timer)
  }

  return {
    setMuted(m) {
      muted = m
      if (!m) {
        ensureContext()
        if (!document.hidden) void ctx!.resume()
      }
      if (master && ctx) {
        master.gain.cancelScheduledValues(ctx.currentTime)
        master.gain.linearRampToValueAtTime(m ? 0 : 1, ctx.currentTime + 0.8)
      }
    },
    ui(kind) {
      if (muted || !ctx) return
      if (kind === 'open') {
        pluck(659.25, 0.04, 0.8)
        pluck(987.77, 0.03, 1.0)
      } else {
        pluck(587.33, 0.03, 0.7)
      }
    },
    dispose() {
      disposed = true
      for (const t of timers) clearTimeout(t)
      document.removeEventListener('visibilitychange', onVisibility)
      void ctx?.close()
      ctx = null
    },
  }
}
