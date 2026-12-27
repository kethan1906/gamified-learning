/** Where each driving mission happens. Positions along a road are metres from its start. */
import type { MissionId } from '../../../shared/jeeverse'
import { MOODS, type Mood } from '../core/sky'
import { VR1, VR2, VR3, VR4 } from '../sim/driving'
import { Road } from '../sim/road'

export interface Gate { s: number; text: string[]; color: string }
export interface Traffic { s: number; lane: number; v: number }
export interface Layout {
  mood: Mood; style: 'coast' | 'city' | 'rain' | 'alpine'; roads: Road[]; names: string[]
  start: number; lane: number; gates: Gate[]; traffic: Traffic[]; marks: { from: number; to: number; step: number } | null
}

const straight = (from: number, to: number, step = 60): [number, number][] => Array.from({ length: Math.floor((from - to) / step) + 1 }, (_, i) => [0, from - i * step])
export const LANES = { left: -5.25, inner: -1.75, right: 1.75, far: 5.25 }

const ORANGE = '#e2571b', INK = '#14181d'

/** The measured zone of mission 1 rolls gently, so holding a velocity needs the pedal and not just patience. */
export const VR1_START = 330
const coast = (): Layout => {
  const hills = (s: number) => { const x = s - VR1_START; return x < 0 || x > VR1.length ? 0 : 1.7 * Math.sin((2 * Math.PI * x) / 300) * Math.min(1, x / 60, (VR1.length - x) / 60) }
  const road = new Road([[150, 170], [90, 120], [70, 30], [10, -30], ...straight(-110, -1130), [-30, -1230], [-120, -1330]], hills)
  return {
    mood: MOODS.coast, style: 'coast', roads: [road], names: ['Coast highway'], start: 12, lane: LANES.inner,
    gates: [{ s: VR1_START, text: ['START  x₀ = 0', 'HOLD 20 m/s'], color: ORANGE }, ...[150, 300, 450].map((x) => ({ s: VR1_START + x, text: [`x = ${x} m`], color: INK })), { s: VR1_START + VR1.length, text: ['FINISH', 'x = 600 m'], color: ORANGE }],
    traffic: [
      { s: VR1_START + 95, lane: LANES.inner, v: 13 }, { s: VR1_START + 225, lane: LANES.inner, v: 14 }, { s: VR1_START + 330, lane: LANES.inner, v: 13 },
      ...[0, 1, 2, 3, 4].map((i) => ({ s: 520 + i * 190, lane: i % 2 ? LANES.right : LANES.far, v: -(15 + (i % 3) * 2) })),
    ],
    marks: { from: VR1_START, to: VR1_START + VR1.length, step: 50 },
  }
}

export const VR2_STARTS = [60, 60 + VR2[0].s + 130]
const city = (): Layout => ({
  mood: MOODS.night, style: 'city', roads: [new Road(straight(40, -860), () => 0)], names: ['Night strip'], start: 6, lane: LANES.inner,
  gates: VR2.flatMap((z, i) => [
    { s: VR2_STARTS[i], text: [`GATE ${i + 1}  u = ${z.u} m/s`, 'PEDAL DOWN'], color: ORANGE },
    { s: VR2_STARTS[i] + z.s, text: [`TARGET v = ${z.v} m/s`, `s = ${z.s} m`], color: '#0d6b6d' },
  ]),
  traffic: [0, 1, 2, 3].map((i) => ({ s: 300 + i * 170, lane: i % 2 ? LANES.right : LANES.far, v: -14 - i })),
  marks: { from: VR2_STARTS[0], to: VR2_STARTS[1] + VR2[1].s, step: 25 },
})

/** Stop lines. The barrier stands a car length and a half past each. */
export const VR3_LINES = [200, 520]
export const BARRIER_GAP = 9
const rain = (): Layout => ({
  mood: MOODS.rain, style: 'rain', roads: [new Road(straight(20, -700), () => 0)], names: ['Monsoon road'], start: 8, lane: LANES.inner,
  gates: VR3.map((t, i) => ({ s: i === 0 ? 40 : VR3_LINES[0] + 60, text: [`STOP ${i + 1}: ${t.surface.toUpperCase()}`, `${t.u} m/s, brakes −${t.decel} m/s²`], color: i ? '#0f5a78' : INK })),
  traffic: [], marks: { from: 0, to: 620, step: 10 },
})

const { east, north } = VR4
const alpine = (): Layout => ({
  mood: MOODS.alpine, style: 'alpine', names: ['Lake road', 'Canyon road'], start: 30, lane: 0,
  roads: [
    new Road([[0, 30], [0, 0], [-22, -48], [-92, -100], [-150, -220], [-96, -360], [30, -430], [165, -486], [262, -462], [east, -north]], (s) => 2 * Math.sin(s / 90) * Math.min(1, s / 120), 6),
    new Road([[0, 30], [0, 0], [22, -48], [78, -92], [92, -172], [176, -214], [198, -306], [262, -352], [east, -north]], (s) => 1.6 * Math.sin(s / 70) * Math.min(1, s / 120, Math.max(0, 590 - s) / 90), 4.6),
  ],
  gates: [], traffic: [], marks: null,
})

export const layoutFor = (mission: MissionId): Layout => (mission === 'vr1' ? coast() : mission === 'vr2' ? city() : mission === 'vr3' ? rain() : alpine())
