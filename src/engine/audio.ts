/**
 * Fully generative ambient score — no audio files to download. Follows the
 * sound-design brief in /audio.md:
 *
 * - Genre/mood: ambient, minimalist neoclassical, meditative, nature-focused —
 *   ephemeral, spacious, organic; an evolving loop with no beat.
 * - Instrumentation: a soft felt piano playing sparse, rolled chords and
 *   simple pentatonic melodies; warm synth pads that swell like wind;
 *   delicate glockenspiel accents like sunlight through trees.
 * - Foley: soft wind through leaves, faint bird chirps, and a gentle sweep
 *   whenever a piece of the portfolio is opened.
 *
 * Sound is on by default; the AudioContext can only start after the first
 * user gesture (browser autoplay policy) — the hint's "Start exploring"
 * button provides that. It suspends whenever the tab loses visibility.
 */
export interface AudioSystem {
  setMuted(muted: boolean): void
  ui(kind: 'open' | 'close'): void
  dispose(): void
}

// Warm progression in C: Cmaj7 → Am7 → Fmaj7 → Gsus4
const CHORDS = [
  [130.81, 196.0, 329.63, 493.88],
  [110.0, 164.81, 261.63, 392.0],
  [87.31, 174.61, 261.63, 440.0],
  [98.0, 146.83, 261.63, 392.0],
]
// C-major pentatonic, one octave up — melody + glockenspiel material.
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0]

export function createAudio(): AudioSystem {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  const timers: ReturnType<typeof setTimeout>[] = []
  let muted = false
  let disposed = false
  let chordIndex = 0

  const active = () => Boolean(ctx) && !muted && !document.hidden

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
    schedulePiano()
    scheduleGlockenspiel()
    scheduleBirds()

    document.addEventListener('visibilitychange', onVisibility)
    if (ctx.state === 'suspended') resumeOnGesture()
  }

  // --- warm synth pad: slow wind-like swells under everything ---------------
  function buildPad(ac: AudioContext, out: GainNode) {
    const pad = ac.createGain()
    pad.gain.value = 0.03
    const filter = ac.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 280
    filter.Q.value = 0.4
    for (const [freq, detune] of [
      [65.41, 0], // C2
      [98.0, 4], // G2
      [164.81, -3], // E3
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

    // Two slow LFOs: amplitude swell + gentle filter drift, phased apart so
    // the texture never repeats exactly.
    const swell = ac.createOscillator()
    swell.frequency.value = 0.035
    const swellGain = ac.createGain()
    swellGain.gain.value = 0.014
    swell.connect(swellGain)
    swellGain.connect(pad.gain)
    swell.start()

    const drift = ac.createOscillator()
    drift.frequency.value = 0.021
    const driftGain = ac.createGain()
    driftGain.gain.value = 90
    drift.connect(driftGain)
    driftGain.connect(filter.frequency)
    drift.start()
  }

  // --- felt piano: soft attack, dark lowpass, long release ------------------
  function pianoNote(freq: number, velocity: number, when = 0) {
    if (!ctx || !master) return
    const t = ctx.currentTime + when
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1050
    filter.Q.value = 0.4
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(velocity, t + 0.025 + Math.random() * 0.03) // felt = no hammer click
    const decay = 4.5 + Math.random() * 2.5
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    const pan = ctx.createStereoPanner()
    pan.pan.value = (Math.random() - 0.5) * 0.7

    // fundamental + a whisper of the octave for body
    for (const [mult, mix, type] of [
      [1, 1, 'sine'],
      [1, 0.35, 'triangle'],
      [2, 0.12, 'sine'],
    ] as const) {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.value = freq * mult
      const mixGain = ctx.createGain()
      mixGain.gain.value = mix
      osc.connect(mixGain)
      mixGain.connect(filter)
      osc.start(t)
      osc.stop(t + decay + 0.1)
    }
    filter.connect(g)
    g.connect(pan)
    pan.connect(master)
  }

  function schedulePiano() {
    const timer = setTimeout(
      () => {
        if (active()) {
          // A slow, rolled chord…
          const chord = CHORDS[chordIndex % CHORDS.length]
          chordIndex++
          let at = 0
          for (const freq of chord) {
            pianoNote(freq, 0.035 + Math.random() * 0.02, at)
            at += 0.05 + Math.random() * 0.09
          }
          // …and sometimes a small answering melody, high and quiet.
          if (Math.random() < 0.5) {
            const n = 1 + Math.floor(Math.random() * 2)
            for (let i = 0; i < n; i++) {
              pianoNote(
                PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)],
                0.02 + Math.random() * 0.012,
                2.5 + i * (1.2 + Math.random()),
              )
            }
          }
        }
        schedulePiano()
      },
      8000 + Math.random() * 6000,
    )
    timers.push(timer)
  }

  // --- glockenspiel: rare bright accents, like light through leaves ---------
  function glockNote(freq: number, when = 0) {
    if (!ctx || !master) return
    const t = ctx.currentTime + when
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.016, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9)
    const pan = ctx.createStereoPanner()
    pan.pan.value = (Math.random() - 0.5) * 1.2
    // pure tone + an inharmonic partial gives the metallic shimmer
    for (const [mult, mix] of [
      [1, 1],
      [2.756, 0.22],
    ]) {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq * mult
      const mixGain = ctx.createGain()
      mixGain.gain.value = mix
      osc.connect(mixGain)
      mixGain.connect(g)
      osc.start(t)
      osc.stop(t + 2)
    }
    g.connect(pan)
    pan.connect(master)
  }

  function scheduleGlockenspiel() {
    const timer = setTimeout(
      () => {
        if (active()) {
          const base = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)] * 2
          glockNote(base)
          if (Math.random() < 0.35) glockNote(base * 1.5, 0.4 + Math.random() * 0.3)
        }
        scheduleGlockenspiel()
      },
      12000 + Math.random() * 12000,
    )
    timers.push(timer)
  }

  // --- foley: wind through leaves ---------------------------------------------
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
    filter.frequency.value = 460
    filter.Q.value = 0.6
    const gain = ac.createGain()
    gain.gain.value = 0.028

    // Gusts: modulate both cutoff and gain very slowly.
    const gustLfo = ac.createOscillator()
    gustLfo.frequency.value = 0.055
    const toFreq = ac.createGain()
    toFreq.gain.value = 240
    gustLfo.connect(toFreq)
    toFreq.connect(filter.frequency)
    const toGain = ac.createGain()
    toGain.gain.value = 0.014
    gustLfo.connect(toGain)
    toGain.connect(gain.gain)
    gustLfo.start()

    src.connect(filter)
    filter.connect(gain)
    gain.connect(out)
    src.start()
  }

  // --- foley: faint bird chirps ------------------------------------------------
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
    g.gain.linearRampToValueAtTime(0.012 + Math.random() * 0.008, t + 0.015)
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
        if (active()) {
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
      6000 + Math.random() * 9000,
    )
    timers.push(timer)
  }

  // --- gentle sweep when a piece of the portfolio opens/closes ----------------
  function sweep(up: boolean) {
    if (!ctx || !master) return
    const t = ctx.currentTime
    const dur = 0.6
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 1.6
    filter.frequency.setValueAtTime(up ? 320 : 1200, t)
    filter.frequency.exponentialRampToValueAtTime(up ? 1200 : 320, t + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.045, t + dur * 0.3)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(filter)
    filter.connect(g)
    g.connect(master)
    src.start(t)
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
        sweep(true)
        glockNote(PENTATONIC[2] * 2, 0.15)
      } else {
        sweep(false)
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
