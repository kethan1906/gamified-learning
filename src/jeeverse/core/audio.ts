/** All sound is synthesised in the browser: no audio files, and no one else's music. */
import { clamp } from '../sim/math'
import { settings } from './settings'

let ctx: AudioContext | null = null
let sfx: GainNode, music: GainNode, noise: AudioBuffer
let song: ReturnType<typeof setInterval> | null = null

/** Browsers allow sound only after a tap, so the first button press calls this. */
export const wakeAudio = () => {
  try {
    if (!ctx) {
      ctx = new AudioContext()
      const master = ctx.createDynamicsCompressor()
      master.connect(ctx.destination)
      sfx = ctx.createGain(); sfx.connect(master)
      music = ctx.createGain(); music.connect(master)
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      const levels = () => { const s = settings.get(); sfx.gain.value = s.sfx; music.gain.value = s.music * 0.5 }
      levels()
      settings.subscribe(levels)
    }
    if (ctx.state === 'suspended') void ctx.resume()
  } catch { /* no audio on this device */ }
}
document.addEventListener('visibilitychange', () => { if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume()) })

const tone = (freq: number, at: number, length: number, gain: number, type: OscillatorType = 'sine', out: AudioNode = sfx, slide = 1) => {
  const o = ctx!.createOscillator(), g = ctx!.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, at)
  if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, at + length)
  g.gain.setValueAtTime(0, at)
  g.gain.linearRampToValueAtTime(gain, at + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, at + length)
  o.connect(g).connect(out)
  o.start(at)
  o.stop(at + length + 0.05)
}
const hiss = (freq: number, at: number, length: number, gain: number, q = 1, out: AudioNode = sfx) => {
  const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain()
  s.buffer = noise
  s.loop = true
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q
  g.gain.setValueAtTime(gain, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + length)
  s.connect(f).connect(g).connect(out)
  s.start(at, Math.random())
  s.stop(at + length)
}

const SOUNDS = {
  tap: (t: number) => tone(520, t, 0.07, 0.12, 'triangle'),
  gate: (t: number) => { tone(660, t, 0.18, 0.2, 'triangle'); tone(990, t + 0.09, 0.3, 0.2, 'triangle') },
  count: (t: number) => tone(440, t, 0.2, 0.25, 'square'),
  go: (t: number) => tone(880, t, 0.5, 0.25, 'square'),
  finish: (t: number) => [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.12, 0.6, 0.2, 'triangle')),
  fail: (t: number) => [330, 262, 196].forEach((f, i) => tone(f, t + i * 0.16, 0.4, 0.2, 'sawtooth')),
  crash: (t: number) => { hiss(300, t, 0.4, 0.9, 0.6); tone(70, t, 0.3, 0.5, 'sine', sfx, 0.5) },
  splash: (t: number) => { hiss(900, t, 0.6, 0.6, 0.5); hiss(300, t, 0.5, 0.5, 0.7) },
  glass: (t: number) => { tone(2350, t, 0.25, 0.1); tone(3720, t, 0.16, 0.06) },
  cork: (t: number) => tone(240, t, 0.08, 0.3, 'sine', sfx, 2.4),
  drop: (t: number) => tone(900, t, 0.09, 0.14, 'sine', sfx, 1.7),
  medal: (t: number) => [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.08, 0.9, 0.13, 'sine')),
  good: (t: number) => { tone(740, t, 0.2, 0.15, 'triangle'); tone(1109, t + 0.1, 0.3, 0.15, 'triangle') },
  bad: (t: number) => tone(196, t, 0.3, 0.2, 'triangle'),
}
export const play = (name: keyof typeof SOUNDS) => { if (ctx) SOUNDS[name](ctx.currentTime) }

export interface Loop { set: (level: number, pitch?: number) => void; stop: () => void }
const SILENT: Loop = { set: () => {}, stop: () => {} }

/** A sustained sound whose loudness and pitch follow the simulation. */
export const loop = (kind: 'electric' | 'motor' | 'tyres' | 'water' | 'pour' | 'fizz' | 'room' | 'rain'): Loop => {
  if (!ctx) return SILENT
  const out = ctx.createGain()
  out.gain.value = 0
  out.connect(sfx)
  const sources: (OscillatorNode | AudioBufferSourceNode)[] = []
  const tuned: { p: AudioParam; base: number }[] = []
  const osc = (type: OscillatorType, base: number, level: number, cutoff: number) => {
    const o = ctx!.createOscillator(), g = ctx!.createGain(), f = ctx!.createBiquadFilter()
    o.type = type; o.frequency.value = base; g.gain.value = level; f.frequency.value = cutoff
    o.connect(f).connect(g).connect(out); o.start(); sources.push(o); tuned.push({ p: o.frequency, base })
  }
  const air = (type: BiquadFilterType, base: number, level: number, q = 0.7) => {
    const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain()
    s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = base; f.Q.value = q; g.gain.value = level
    s.connect(f).connect(g).connect(out); s.start(0, Math.random()); sources.push(s); tuned.push({ p: f.frequency, base })
  }
  if (kind === 'electric') { osc('sawtooth', 62, 0.2, 500); osc('triangle', 187, 0.16, 1400); osc('sine', 560, 0.045, 5000); air('lowpass', 420, 0.35) }
  if (kind === 'motor') { osc('sawtooth', 44, 0.32, 320); osc('square', 66, 0.12, 420); air('bandpass', 260, 0.25) }
  if (kind === 'tyres') air('bandpass', 1500, 0.7, 3)
  if (kind === 'water') { air('lowpass', 500, 0.35); air('bandpass', 1500, 0.08) }
  if (kind === 'pour') { air('bandpass', 1300, 0.4, 2); air('bandpass', 2600, 0.12, 4) }
  if (kind === 'fizz') air('highpass', 5200, 0.3)
  if (kind === 'room') { osc('sine', 60, 0.1, 200); air('lowpass', 220, 0.2) }
  if (kind === 'rain') air('highpass', 1800, 0.12)
  return {
    set: (level, pitch = 1) => {
      const t = ctx!.currentTime
      out.gain.setTargetAtTime(clamp(level, 0, 1), t, 0.06)
      tuned.forEach(({ p, base }) => p.setTargetAtTime(base * pitch, t, 0.06))
    },
    stop: () => { out.gain.setTargetAtTime(0, ctx!.currentTime, 0.05); setTimeout(() => { sources.forEach((s) => s.stop()); out.disconnect() }, 300) },
  }
}

/** A quiet generated track: bass, a soft pulse and a short phrase that moves over four chords. */
export const startMusic = (mood: 'lobby' | 'drive' | 'river' | 'lab') => {
  stopMusic()
  if (!ctx) return
  const { bpm, root, chords, drums } = {
    lobby: { bpm: 92, root: 55, chords: [0, 5, 3, 7], drums: 0.5 }, drive: { bpm: 124, root: 55, chords: [0, 0, 3, 5], drums: 1 },
    river: { bpm: 100, root: 65.4, chords: [0, 7, 5, 3], drums: 0.4 }, lab: { bpm: 80, root: 58.3, chords: [0, 3, 7, 5], drums: 0 },
  }[mood]
  const step = 60 / bpm / 4
  const scale = [0, 3, 5, 7, 10, 12, 15, 17]
  let n = 0, next = ctx.currentTime + 0.1
  song = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05
    for (; next < ctx.currentTime + 0.3; next += step, n++) {
      const beat = n % 16, note = root * 2 ** (chords[Math.floor(n / 32) % 4] / 12)
      if (beat % 4 === 0 || beat === 10) tone(note, next, step * 3, 0.32, 'triangle', music)
      if (drums && beat % 8 === 0) tone(110, next, 0.16, 0.4 * drums, 'sine', music, 0.4)
      if (drums && beat % 4 === 2) hiss(8000, next, 0.05, 0.12 * drums, 1, music)
      if (beat % 2 === 0 && (n * 7 + Math.floor(n / 16) * 3) % 5 < 2) tone(note * 4 * 2 ** (scale[(n * 5 + Math.floor(n / 32)) % scale.length] / 12), next, step * 5, 0.07, 'sine', music)
    }
  }, 100)
}
export const stopMusic = () => { if (song) clearInterval(song); song = null }
