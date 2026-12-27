/**
 * River physics. X runs downstream and Y runs across, from the near bank (0) to the far bank (width).
 * The engine only pushes the boat through the water. The river carries the water. The boat's velocity over the ground is
 * the vector sum of the two, evaluated every step: nothing about drift is scripted.
 *
 * `phi` is the heading measured from straight across, positive when the bow points upstream.
 */
import { band, clamp, damp, DEG } from './math'
import { f1, f2, thin, total, type MathStep, type Part, type Result } from './types'

export type Vec = [x: number, y: number]
export interface BoatInput { throttle: number; reverse: number; steer: number }
export interface BoatState { x: number; y: number; phi: number; turn: number; water: Vec }

export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]]
export const size = (a: Vec) => Math.hypot(a[0], a[1])
export const headingVector = (phi: number): Vec => [-Math.sin(phi), Math.cos(phi)]
export const newBoat = (x: number, y: number, phi: number, speed = 0): BoatState => ({ x, y, phi, turn: 0, water: headingVector(phi).map((c) => c * speed) as Vec })

export const stepBoat = (b: BoatState, input: BoatInput, top: number, current: Vec, dt: number) => {
  b.turn = damp(b.turn, input.steer * 0.85, 5, dt)
  b.phi += b.turn * dt
  const dir = headingVector(b.phi)
  const target = top * (input.throttle - 0.5 * input.reverse)
  // Speed through the water settles to throttle x top speed along the bow; sideways slip dies away faster.
  const along = b.water[0] * dir[0] + b.water[1] * dir[1]
  const side = -b.water[0] * dir[1] + b.water[1] * dir[0]
  const a2 = damp(along, target, 1.1, dt), s2 = damp(side, 0, 3.2, dt)
  b.water = [dir[0] * a2 - dir[1] * s2, dir[1] * a2 + dir[0] * s2]
  const ground = add(b.water, current)
  b.x += ground[0] * dt
  b.y += ground[1] * dt
  return ground
}

/** Bow angle that cancels drift in a uniform current: v sin(phi) = u. */
export const straightAcross = (v: number, u: number) => Math.asin(clamp(u / v, -1, 1))

export interface BoatSample { t: number; x: number; y: number; phi: number; water: Vec; current: Vec; ground: Vec }
export interface Bump { hits: number }

const smooth = (p: Part): Part => ({ ...p, score: clamp(p.score, 0, 100) })
const careful = (b: Bump): Part => smooth({ label: 'Clean water', weight: 10, score: 100 - b.hits * 30, detail: b.hits ? `${b.hits} collision${b.hits === 1 ? '' : 's'}` : 'No collisions' })
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length)
const elapsed = (s: BoatSample[]) => s[s.length - 1].t - s[0].t
const trace = (s: BoatSample[], y: (p: BoatSample) => number): [number, number][] => thin(s.map((p) => [p.t - s[0].t, y(p)]))
const accuracy = (parts: Part[]) => total(parts.filter((p) => p.label !== 'Clean water'))
const path = (s: BoatSample[]): [number, number][] => thin(s.map((p) => [p.x, p.y]), 140)
const averages = (s: BoatSample[]) => {
  const T = elapsed(s), a = s[0], b = s[s.length - 1]
  const water: Vec = [mean(s.map((p) => p.water[0])), mean(s.map((p) => p.water[1]))]
  const current: Vec = [mean(s.map((p) => p.current[0])), mean(s.map((p) => p.current[1]))]
  return { T, drift: b.x - a.x, phi: mean(s.map((p) => p.phi)) * DEG, water, current, ground: [(b.x - a.x) / T, (b.y - a.y) / T] as Vec }
}
const sumMaths = (title: string, m: ReturnType<typeof averages>): MathStep => ({
  title, lines: [
    'v(boat, ground) = v(boat, water) + v(water, ground)',
    `Along the river: ${f2(m.water[0])} + ${f2(m.current[0])} = ${f2(m.water[0] + m.current[0])} m/s`,
    `Across: ${f2(m.water[1])} + ${f2(m.current[1])} = ${f2(m.water[1] + m.current[1])} m/s`,
    `Size: √(${f2(m.ground[0])}² + ${f2(m.ground[1])}²) = ${f2(size(m.ground))} m/s`,
  ],
})

export interface RiverResult extends Result {
  vectors: { title: string; water: Vec; current: Vec }[]
  river?: { width: number; paths: { name: string; points: [number, number][]; ideal?: boolean }[]; target: number }
}

// ---- Mission 1: with and against the current -------------------------------------------------------------------
export const RR1 = { top: 8, u: 3, length: 165, width: 90 }
export const rr1Time = RR1.length / (RR1.top + RR1.u) + RR1.length / (RR1.top - RR1.u)

export const scoreRoundTrip = (down: BoatSample[], up: BoatSample[], predicted: number, bump: Bump): RiverResult => {
  const [d, u] = [averages(down), averages(up)]
  const T = d.T + u.T
  const vd = d.ground[0], vu = -u.ground[0]
  const parts: Part[] = [
    { label: 'Predicted the round trip', weight: 35, score: band(predicted - rr1Time, 1, 28), detail: `You said ${f1(predicted)} s, the vectors give ${f1(rr1Time)} s` },
    { label: 'Downstream leg', weight: 25, score: band(d.T - 15, 1.8, 16), detail: `${f1(d.T)} s at ${f1(vd)} m/s. Ideal 15.0 s` },
    { label: 'Upstream leg', weight: 30, score: band(u.T - 33, 3, 26), detail: `${f1(u.T)} s at ${f1(vu)} m/s. Ideal 33.0 s` },
    careful(bump),
  ]
  return {
    score: total(parts), accuracy: accuracy(parts), time: T, parts,
    mistakes: [
      ...(Math.abs(predicted - 2 * RR1.length / RR1.top) < 3 ? ['Speeding up one way does not cancel slowing down the other way: more time is spent on the slow leg. The trip takes longer than in still water.'] : []),
      ...(u.T > 38 ? ['Steering wide on the way back costs more, because you only gain 5 m/s over the ground.'] : []),
      ...(bump.hits ? ['Rocks stop the boat, but not the river.'] : []),
    ],
    stats: [{ label: 'Downstream', value: `${f2(vd)} m/s` }, { label: 'Upstream', value: `${f2(vu)} m/s` }, { label: 'Round trip', value: `${f1(T)} s` }, { label: 'In still water', value: `${f1((2 * RR1.length) / RR1.top)} s` }],
    graphs: [
      { title: 'Velocity over the ground', x: 't (s)', y: 'v (m/s)', series: [{ name: 'Speed on the water', points: [[0, RR1.top], [T, RR1.top]], ideal: true }, { name: 'Along the river', points: [...trace(down, (p) => p.ground[0]), ...trace(up, (p) => p.ground[0]).map(([t, y]) => [t + d.T, y] as [number, number])] }], note: 'Above the dashed line the river helps. On the way back the velocity is negative and smaller in size.' },
      { title: 'Position along the river', x: 't (s)', y: 'x (m)', series: [{ name: 'You', points: [...trace(down, (p) => p.x - down[0].x), ...trace(up, (p) => p.x - down[0].x).map(([t, y]) => [t + d.T, y] as [number, number])] }], note: 'The slope is the velocity over the ground: steep going down, shallow coming back.' },
    ],
    maths: [
      { title: 'Two velocities', lines: [`Downstream: ${RR1.top} + ${RR1.u} = ${RR1.top + RR1.u} m/s`, `Upstream: ${RR1.top} − ${RR1.u} = ${RR1.top - RR1.u} m/s`] },
      { title: 'Round trip', lines: [`t = ${RR1.length}/${RR1.top + RR1.u} + ${RR1.length}/${RR1.top - RR1.u} = 15 + 33 = ${f1(rr1Time)} s`, `In general T = 2dv / (v² − u²)`] },
    ],
    vectors: [{ title: 'Downstream', water: d.water, current: d.current }, { title: 'Upstream', water: u.water, current: u.current }],
  }
}

// ---- Mission 2: crossing with drift ----------------------------------------------------------------------------
export const RR2 = { top: 6, u: 3, width: 120 }
export const rr2Drift = (RR2.u * RR2.width) / RR2.top

export const scoreCrossing = (s: BoatSample[], predicted: number, bump: Bump): RiverResult => {
  const m = averages(s), miss = m.drift - rr2Drift
  const parts: Part[] = [
    { label: 'Hit the jetty', weight: 50, score: band(miss, 3, 55), detail: `Landed ${f1(Math.abs(miss))} m ${miss > 0 ? 'below' : 'above'} it` },
    { label: 'Predicted the drift', weight: 30, score: band(predicted - rr2Drift, 2, 50), detail: `You said ${Math.round(predicted)} m, u × W/v gives ${rr2Drift} m` },
    { label: 'Held the bow straight across', weight: 10, score: band(Math.sqrt(mean(s.map((p) => (p.phi * DEG) ** 2))), 3, 35), detail: `Average bow angle ${f1(m.phi)}°` },
    careful(bump),
  ]
  return {
    score: total(parts), accuracy: accuracy(parts), time: m.T, parts, ...crossing(s, m, RR2.width, rr2Drift),
    mistakes: [
      ...(Math.abs(miss) > 5 ? [`Pointing straight across takes W/v = 20 s, and in that time the river carries you 3 × 20 = 60 m, exactly to the jetty.`] : []),
      ...(Math.abs(predicted - rr2Drift) > 2 ? ['Drift = u × t, and t depends only on the part of the velocity that points across.'] : []),
    ],
    maths: [{ title: 'Straight across', lines: [`t = W / v = ${RR2.width}/${RR2.top} = 20 s`, `Drift = u t = ${RR2.u} × 20 = ${rr2Drift} m`, `Resultant = √(${RR2.top}² + ${RR2.u}²) = ${f2(Math.hypot(RR2.top, RR2.u))} m/s`] }, sumMaths('Your crossing, averaged', m)],
    vectors: [{ title: 'Your crossing', water: m.water, current: m.current }],
  }
}

const crossing = (s: BoatSample[], m: ReturnType<typeof averages>, width: number, target: number) => ({
  stats: [{ label: 'Time taken', value: `${f1(m.T)} s` }, { label: 'Drift', value: `${f1(m.drift)} m` }, { label: 'Average bow angle', value: `${f1(m.phi)}°` }, { label: 'Resultant velocity', value: `${f2(size(m.ground))} m/s` }],
  graphs: [
    { title: 'Drift and time', x: 't (s)', y: 'x (m)', series: [{ name: 'You', points: trace(s, (p) => p.x - s[0].x) }], note: 'The slope is the current plus the downstream part of your own velocity.' },
    { title: 'Velocity components', x: 't (s)', y: 'm/s', series: [{ name: 'Along the river', points: trace(s, (p) => p.ground[0]), ideal: true }, { name: 'Across', points: trace(s, (p) => p.ground[1]) }], note: 'Only the part across decides the crossing time.' },
  ],
  river: { width, target, paths: [{ name: 'You', points: path(s).map(([x, y]) => [x - s[0].x, y] as [number, number]) }] },
})

// ---- Mission 3: shortest time and shortest path ----------------------------------------------------------------
export const RR3 = { top: 6, u: 3, width: 120 }
export const rr3Angle = straightAcross(RR3.top, RR3.u) * DEG

export const scoreTwoWays = (fast: BoatSample[], straight: BoatSample[], angles: number[], bump: Bump): RiverResult => {
  const [a, b] = [averages(fast), averages(straight)]
  const tMin = RR3.width / RR3.top, tStraight = RR3.width / Math.sqrt(RR3.top ** 2 - RR3.u ** 2)
  const parts: Part[] = [
    { label: 'Shortest time', weight: 35, score: band(a.T - tMin, 0.4, 7), detail: `${f1(a.T)} s. The least possible is ${f1(tMin)} s` },
    { label: 'Least drift', weight: 35, score: band(b.drift, 2.5, 45), detail: `Landed ${f1(Math.abs(b.drift))} m ${b.drift >= 0 ? 'below' : 'above'} the opposite point` },
    { label: 'Chose the angles', weight: 20, score: (band(angles[0], 1, 30) + band(angles[1] - rr3Angle, 1, 28)) / 2, detail: `You set ${angles.map((x) => Math.round(x)).join('° and ')}°, best are 0° and 30°` },
    careful(bump),
  ]
  const c = crossing(straight, b, RR3.width, 0)
  return {
    score: total(parts), accuracy: accuracy(parts), time: a.T + b.T, parts,
    mistakes: [
      ...(a.T - tMin > 0.6 ? ['For the shortest time, all of v must point across. Any upstream angle wastes some of it, and the drift does not matter.'] : []),
      ...(Math.abs(b.drift) > 4 ? ['To land opposite, the upstream part of v must equal the current: 6 sin φ = 3, so φ = 30°.'] : []),
    ],
    stats: [{ label: 'Fast: time, drift', value: `${f1(a.T)} s, ${f1(a.drift)} m` }, { label: 'Straight: time, drift', value: `${f1(b.T)} s, ${f1(b.drift)} m` }, { label: 'Resultant, fast', value: `${f2(size(a.ground))} m/s` }, { label: 'Resultant, straight', value: `${f2(size(b.ground))} m/s` }],
    graphs: [{ title: 'Distance across', x: 't (s)', y: 'y (m)', series: [{ name: 'Shortest time', points: trace(fast, (p) => p.y - fast[0].y) }, { name: 'Shortest path', points: trace(straight, (p) => p.y - straight[0].y), ideal: true }], note: 'The steeper line crosses first, even though it lands far downstream.' }, c.graphs[1]],
    maths: [
      { title: 'Shortest time', lines: ['Bow straight across, φ = 0', `t = W / v = ${f1(tMin)} s, drift = ut = ${f1(RR3.u * tMin)} m`] },
      { title: 'Shortest path (v > u)', lines: ['v sin φ = u → sin φ = 3/6 → φ = 30° upstream', `t = W / √(v² − u²) = 120 / 5.20 = ${f1(tStraight)} s, drift = 0`] },
      sumMaths('Your second crossing', b),
    ],
    vectors: [{ title: 'Shortest time', water: a.water, current: a.current }, { title: 'Shortest path', water: b.water, current: b.current }],
    river: { width: RR3.width, target: 0, paths: [{ name: 'Fast', points: path(fast).map(([x, y]) => [x - fast[0].x, y]), ideal: true }, { name: 'Straight', points: path(straight).map(([x, y]) => [x - straight[0].x, y]) }] },
  }
}

// ---- Mission 4: a current that changes -------------------------------------------------------------------------
export const RR4 = { top: 6, width: 150, bands: [1.5, 4.5, 3] }
export const bandCurrent = (y: number) => {
  const w = RR4.width / 3, [a, b, c] = RR4.bands
  const blend = (edge: number) => 1 / (1 + Math.exp(-(y - edge) / 1.5))   // a few metres of mixing between bands
  return a + (b - a) * blend(w) + (c - b) * blend(2 * w)
}
export const rr4Angle = straightAcross(RR4.top, (RR4.bands[0] + RR4.bands[1] + RR4.bands[2]) / 3) * DEG

export const scoreVariable = (s: BoatSample[], angle: number, bump: Bump): RiverResult => {
  const m = averages(s)
  const strayed = Math.max(...s.map((p) => Math.abs(p.x - s[0].x)))
  const parts: Part[] = [
    { label: 'Reached the buoy', weight: 55, score: band(m.drift, 3, 50), detail: `Landed ${f1(Math.abs(m.drift))} m ${m.drift >= 0 ? 'below' : 'above'} it` },
    { label: 'Chose the starting angle', weight: 20, score: band(angle - rr4Angle, 3, 30), detail: `You set ${Math.round(angle)}°. Holding ${Math.round(rr4Angle)}° all the way also works` },
    { label: 'Stayed on line', weight: 15, score: band(strayed, 8, 60), detail: `Furthest off the direct line: ${f1(strayed)} m` },
    careful(bump),
  ]
  const c = crossing(s, m, RR4.width, 0)
  return {
    score: total(parts), accuracy: accuracy(parts), time: m.T, parts, ...c,
    graphs: [{ title: 'Current you met', x: 'y (m)', y: 'u (m/s)', series: [{ name: 'Current', points: thin(s.map((p) => [p.y, p.current[0]])), ideal: true }, { name: 'Your upstream velocity', points: thin(s.map((p) => [p.y, -p.water[0]])) }], note: 'Where the two lines meet you travel straight across. Between them you drift.' }, ...c.graphs],
    mistakes: Math.abs(m.drift) > 4 ? [`Average current = (1.5 + 4.5 + 3)/3 = 3 m/s, so one steady angle of sin⁻¹(3/6) = 30° brings the total drift back to zero. Or match each band: 14°, 49°, 30°.`] : [],
    maths: [
      { title: 'Band by band', lines: RR4.bands.map((u) => `u = ${u} m/s → sin φ = ${u}/6 → φ = ${Math.round(straightAcross(6, u) * DEG)}°`) },
      { title: 'One steady angle', lines: ['Drift = Σ (u − v sin φ) Δt, with equal Δt in equal bands', 'Zero when v sin φ = average u = 3 m/s → φ = 30°'] },
      sumMaths('Your crossing, averaged', m),
    ],
    vectors: [{ title: 'Average over the crossing', water: m.water, current: m.current }],
  }
}
