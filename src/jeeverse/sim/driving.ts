/** The four driving missions: their numbers, and how recorded samples become a score. No rendering here. */
import { band, clamp, DEG } from './math'
import { f1, f2, thin, total, type Graph, type Part, type Result, type RouteTrace } from './types'

/** One recorded instant. `d` is path length driven, `x`/`z` the position on the map (x east, z south). */
export interface DriveSample { t: number; v: number; a: number; d: number; x: number; z: number }
export interface Marks { hits: number; missed: number }

const col = (s: DriveSample[], y: (p: DriveSample) => number): [number, number][] => thin(s.map((p) => [p.t - s[0].t, y(p)]))
const rms = (xs: number[]) => Math.sqrt(xs.reduce((sum, x) => sum + x * x, 0) / Math.max(1, xs.length))
const span = (s: DriveSample[]) => s[s.length - 1].t - s[0].t
const line = (fn: (t: number) => number, until: number, n = 40): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [(i / n) * until, fn((i / n) * until)])
const clean = (m: Marks): Part => ({ label: 'Clean driving', weight: 10, score: clamp(100 - m.hits * 34 - m.missed * 34, 0, 100), detail: m.hits + m.missed === 0 ? 'No contact, every gate passed' : `${m.hits} contact${m.hits === 1 ? '' : 's'}, ${m.missed} missed gate${m.missed === 1 ? '' : 's'}` })
const collisions = (m: Marks) => (m.hits ? [`You touched a barrier or another car ${m.hits} time${m.hits === 1 ? '' : 's'}. Each contact is a sudden change of velocity.`] : [])
const accuracyOf = (parts: Part[]) => total(parts.filter((p) => p.label !== 'Clean driving'))

// ---- Mission 1: constant velocity ------------------------------------------------------------------------------

export const VR1 = { v: 20, length: 600, tolerance: 1 }

export const scoreConstantVelocity = (s: DriveSample[], predicted: number, marks: Marks): Result => {
  const { v: target, length } = VR1
  const T = span(s), ideal = length / target
  const error = rms(s.map((p) => p.v - target)), accel = rms(s.map((p) => p.a))
  const inBand = s.filter((p) => Math.abs(p.v - target) <= VR1.tolerance).length / s.length
  const mean = length / T
  const parts: Part[] = [
    { label: 'Held the velocity', weight: 50, score: Math.round(0.6 * band(error, 0.4, 5) + 40 * inBand), detail: `Typical error ${f2(error)} m/s, ${Math.round(inBand * 100)}% of the zone inside 20 ± 1 m/s` },
    { label: 'Kept acceleration near zero', weight: 25, score: band(accel, 0.5, 2.8), detail: `Typical acceleration ${f2(accel)} m/s²` },
    { label: 'Predicted the time', weight: 15, score: band(predicted - ideal, 0.3, 8), detail: `You said ${f1(predicted)} s, x/v gives ${f1(ideal)} s` },
    clean(marks),
  ]
  const low = Math.min(...s.map((p) => p.v)), high = Math.max(...s.map((p) => p.v))
  const mistakes = [
    ...(Math.abs(s[0].v - target) > 1.5 ? [`You crossed the start gate at ${f1(s[0].v)} m/s. Reach 20 m/s before the gate, not after it.`] : []),
    ...(high > target + 1.5 ? [`Top velocity in the zone was ${f1(high)} m/s. Lift earlier: the car keeps gaining speed while the pedal is down.`] : []),
    ...(low < target - 1.5 ? [`Velocity fell to ${f1(low)} m/s. A light touch of pedal balances rolling drag and the slope.`] : []),
    ...(Math.abs(predicted - ideal) > 0.3 ? [`The time follows from t = x/v = ${length}/${target} = ${ideal} s.`] : []),
    ...collisions(marks),
  ]
  return {
    score: total(parts), accuracy: accuracyOf(parts), time: T, parts, mistakes,
    stats: [{ label: 'Time in zone', value: `${f2(T)} s` }, { label: 'Displacement', value: `${length} m` }, { label: 'Average velocity', value: `${f2(mean)} m/s` }, { label: 'Range', value: `${f1(low)} to ${f1(high)} m/s` }],
    graphs: [
      { title: 'Velocity and time', x: 't (s)', y: 'v (m/s)', series: [{ name: 'Ideal', points: [[0, target], [T, target]], ideal: true }, { name: 'You', points: col(s, (p) => p.v) }], note: 'Constant velocity is a horizontal line. The area under it is the displacement.' },
      { title: 'Displacement and time', x: 't (s)', y: 'x (m)', series: [{ name: 'Ideal', points: [[0, 0], [Math.min(T, ideal), target * Math.min(T, ideal)]], ideal: true }, { name: 'You', points: col(s, (p) => p.d - s[0].d) }], note: 'A straight line whose slope is the velocity.' },
      accelGraph(s, [[0, 0], [T, 0]]),
    ],
    maths: [
      { title: 'Your run', lines: [`v = displacement / time = ${length} / ${f2(T)} = ${f2(mean)} m/s`] },
      { title: 'Ideal run', lines: ['x = x₀ + vt', `${length} = 0 + ${target} × t`, `t = ${ideal} s`] },
      { title: 'Why the graph is flat', lines: ['a = slope of the v–t graph', 'v constant → slope 0 → a = 0'] },
    ],
  }
}

const accelGraph = (s: DriveSample[], ideal: [number, number][]): Graph => ({ title: 'Acceleration and time', x: 't (s)', y: 'a (m/s²)', series: [{ name: 'Ideal', points: ideal, ideal: true }, { name: 'You', points: col(s, (p) => p.a) }] })

// ---- Mission 2: constant acceleration --------------------------------------------------------------------------

export interface Stretch { u: number; v: number; s: number }
export const VR2: Stretch[] = [{ u: 10, v: 25, s: 175 }, { u: 25, v: 45, s: 200 }]
export const needed = ({ u, v, s }: Stretch) => (v * v - u * u) / (2 * s)

export const scoreConstantAcceleration = (runs: DriveSample[][], chosen: number[], marks: Marks): Result => {
  const time = runs.reduce((sum, r) => sum + span(r), 0)
  const each = VR2.map((z, i) => {
    const r = runs[i], a = needed(z), last = r[r.length - 1]
    // The first and last tenth of a second are the pedal moving, not a choice.
    const inner = r.filter((p) => p.t - r[0].t > 0.45 && last.t - p.t > 0.1)
    const mean = (last.v - r[0].v) / span(r)
    return { z, a, T: span(r), exit: last.v, entry: r[0].v, mean, wobble: rms((inner.length ? inner : r).map((p) => p.a - mean)), max: Math.max(...r.map((p) => p.v)) }
  })
  const parts: Part[] = [
    ...each.map((e, i) => ({ label: `Gate ${i + 1} velocity`, weight: 25, score: band(e.exit - e.z.v, 0.8, 9), detail: `Reached ${f1(e.exit)} m/s, target ${e.z.v} m/s` })),
    { label: 'Kept acceleration uniform', weight: 25, score: each.reduce((sum, e) => sum + band(e.wobble / e.a, 0.12, 0.9), 0) / 2, detail: each.map((e) => `±${f2(e.wobble)} m/s²`).join(' and ') + ' around the average' },
    { label: 'Calculated the setting', weight: 15, score: VR2.reduce((sum, z, i) => sum + band(chosen[i] - needed(z), 0.06, 1.2), 0) / 2, detail: `You set ${chosen.map(f1).join(' and ')}, needed ${VR2.map((z) => f1(needed(z))).join(' and ')} m/s²` },
    clean(marks),
  ]
  const graph = (i: number): Graph => {
    const e = each[i]
    return { title: `Stretch ${i + 1}: velocity`, x: 't (s)', y: 'v (m/s)', series: [{ name: 'Ideal', points: [[0, e.z.u], [(e.z.v - e.z.u) / e.a, e.z.v]], ideal: true }, { name: 'You', points: col(runs[i], (p) => p.v) }], note: 'Uniform acceleration is a straight sloping line. The slope is a.' }
  }
  const dist = (i: number): Graph => {
    const e = each[i]
    return { title: `Stretch ${i + 1}: displacement`, x: 't (s)', y: 's (m)', series: [{ name: 'Ideal', points: line((t) => e.z.u * t + 0.5 * e.a * t * t, (e.z.v - e.z.u) / e.a), ideal: true }, { name: 'You', points: col(runs[i], (p) => p.d - runs[i][0].d) }], note: 'A parabola: distance grows faster every second.' }
  }
  return {
    score: total(parts), accuracy: accuracyOf(parts), time, parts,
    mistakes: [
      ...each.flatMap((e, i) => (Math.abs(chosen[i] - e.a) > 0.06 ? [`Stretch ${i + 1} needs a = (${e.z.v}² − ${e.z.u}²) / (2 × ${e.z.s}) = ${f1(e.a)} m/s². You set ${f1(chosen[i])}.`] : [])),
      ...each.flatMap((e, i) => (e.wobble / e.a > 0.25 ? [`Stretch ${i + 1}: the pedal moved, so acceleration was not uniform and the equations of motion no longer apply exactly.`] : [])),
      ...collisions(marks),
    ],
    stats: each.flatMap((e, i) => [{ label: `Stretch ${i + 1} u → v`, value: `${f1(e.entry)} → ${f1(e.exit)} m/s` }, { label: `Stretch ${i + 1} a, t`, value: `${f2(e.mean)} m/s², ${f2(e.T)} s` }]),
    graphs: [graph(0), graph(1), dist(1), accelGraph(runs[1], [[0, each[1].a], [each[1].T, each[1].a]])],
    maths: each.map((e, i) => ({
      title: `Stretch ${i + 1}: u = ${e.z.u}, v = ${e.z.v}, s = ${e.z.s} m`,
      lines: [`v² = u² + 2as → a = (${e.z.v ** 2} − ${e.z.u ** 2}) / ${2 * e.z.s} = ${f2(e.a)} m/s²`, `v = u + at → t = (${e.z.v} − ${e.z.u}) / ${f2(e.a)} = ${f2((e.z.v - e.z.u) / e.a)} s`, `s = ut + ½at² = ${f1(e.z.u * ((e.z.v - e.z.u) / e.a) + 0.5 * e.a * ((e.z.v - e.z.u) / e.a) ** 2)} m`],
    })),
  }
}

// ---- Mission 3: braking ----------------------------------------------------------------------------------------

export interface StopTask { u: number; decel: number; surface: string }
export const VR3: StopTask[] = [{ u: 20, decel: 8, surface: 'gritted road' }, { u: 30, decel: 5, surface: 'flooded road' }]
export const stoppingDistance = ({ u, decel }: StopTask) => (u * u) / (2 * decel)

/** `run` starts when the brake is first pressed. `gap` is metres left to the stop line: negative means past it. */
export interface StopRun { run: DriveSample[]; gap: number; crashed: boolean }

export const scoreBraking = (stops: StopRun[], predicted: number[], marks: Marks): Result => {
  const each = VR3.map((task, i) => {
    const { run, gap, crashed } = stops[i]
    const last = run[run.length - 1]
    const d = last.d - run[0].d, T = Math.max(0.01, span(run))
    return { task, run, gap, crashed, d, T, u: run[0].v, mean: (last.v - run[0].v) / T, need: stoppingDistance(task) }
  })
  const parts: Part[] = [
    ...each.map((e, i) => ({
      label: `Stop ${i + 1}, ${e.task.surface}`, weight: 30, score: e.crashed ? 0 : band(e.gap, 1.5, 24),
      detail: e.crashed ? 'Hit the barrier' : `Stopped ${f1(Math.abs(e.gap))} m ${e.gap >= 0 ? 'before' : 'past'} the line`,
    })),
    { label: 'Braked at a constant rate', weight: 15, score: each.reduce((sum, e) => sum + (e.crashed ? 0 : band((-e.mean - e.task.decel) / e.task.decel, 0.08, 0.7)), 0) / 2, detail: each.map((e) => `${f1(e.mean)} m/s²`).join(' and ') + ` of ${VR3.map((t) => -t.decel).join(' and ')} available` },
    { label: 'Calculated the distance', weight: 15, score: VR3.reduce((sum, t, i) => sum + band(predicted[i] - stoppingDistance(t), 1, 30), 0) / 2, detail: `You said ${predicted.map((p) => Math.round(p)).join(' and ')} m, v²/2a gives ${VR3.map((t) => stoppingDistance(t)).join(' and ')} m` },
    clean(marks),
  ]
  return {
    score: total(parts), accuracy: accuracyOf(parts), time: each.reduce((s, e) => s + e.T, 0), parts,
    mistakes: [
      ...each.flatMap((e, i) => (e.crashed ? [`Stop ${i + 1}: at ${f1(e.u)} m/s you needed ${f1((e.u * e.u) / (2 * e.task.decel))} m but began braking too late.`] : [])),
      ...each.flatMap((e, i) => (Math.abs(predicted[i] - e.need) > 1 ? [`Stop ${i + 1}: s = u²/2a = ${e.task.u}² / (2 × ${e.task.decel}) = ${e.need} m.`] : [])),
      ...each.flatMap((e, i) => (!e.crashed && Math.abs(e.u - e.task.u) > 1.5 ? [`Stop ${i + 1}: you began braking at ${f1(e.u)} m/s instead of ${e.task.u}. Distance depends on u², so small errors in speed matter.`] : [])),
      ...collisions(marks),
    ],
    stats: each.flatMap((e, i) => [{ label: `Stop ${i + 1} distance`, value: `${f1(e.d)} m` }, { label: `Stop ${i + 1} time`, value: `${f2(e.T)} s` }]),
    graphs: each.flatMap((e, i) => [
      { title: `Stop ${i + 1}: velocity`, x: 't (s)', y: 'v (m/s)', series: [{ name: 'Ideal', points: [[0, e.task.u], [e.task.u / e.task.decel, 0]] as [number, number][], ideal: true }, { name: 'You', points: col(e.run, (p) => p.v) }], note: 'Retardation is a line sloping down. The area under it is the stopping distance.' },
      { title: `Stop ${i + 1}: distance`, x: 't (s)', y: 's (m)', series: [{ name: 'Ideal', points: line((t) => e.task.u * t - 0.5 * e.task.decel * t * t, e.task.u / e.task.decel), ideal: true }, { name: 'You', points: col(e.run, (p) => p.d - e.run[0].d) }] },
    ]),
    maths: each.map((e, i) => ({
      title: `Stop ${i + 1}: u = ${e.task.u} m/s, a = −${e.task.decel} m/s²`,
      lines: [`v² = u² + 2as → 0 = ${e.task.u ** 2} − ${2 * e.task.decel}s → s = ${e.need} m`, `v = u + at → t = ${e.task.u} / ${e.task.decel} = ${f2(e.task.u / e.task.decel)} s`, `Yours: from ${f1(e.u)} m/s in ${f1(e.d)} m → a = ${f2(-(e.u ** 2) / (2 * Math.max(0.1, e.d)))} m/s²`],
    })),
  }
}

// ---- Mission 4: distance and displacement ----------------------------------------------------------------------

export const VR4 = { east: 300, north: 400, par: 22 }
export const VR4_DISPLACEMENT = Math.hypot(VR4.east, VR4.north)

export const scoreDisplacement = (s: DriveSample[], predicted: number, routes: { name: string; length: number }[], taken: number, roads: [number, number][][], marks: Marks): Result => {
  const [a, b] = [s[0], s[s.length - 1]]
  const T = span(s), distance = b.d - a.d
  const east = b.x - a.x, north = a.z - b.z, disp = Math.hypot(east, north)
  const speed = distance / T, velocity = disp / T
  const shortest = Math.min(...routes.map((r) => r.length))
  const parts: Part[] = [
    { label: 'Calculated displacement', weight: 35, score: band(predicted - VR4_DISPLACEMENT, 5, 250), detail: `You said ${Math.round(predicted)} m, √(300² + 400²) = ${VR4_DISPLACEMENT} m` },
    { label: 'Average velocity', weight: 35, score: clamp(((velocity - 4) / 14) * 100, 0, 100), detail: `${f1(velocity)} m/s towards the finish. 18 m/s earns full marks` },
    { label: 'Route choice', weight: 20, score: clamp(100 - ((distance - shortest) / shortest) * 130, 0, 100), detail: `${routes[taken].name}: drove ${Math.round(distance)} m, shortest road is ${Math.round(shortest)} m` },
    clean(marks),
  ]
  const route: RouteTrace = { path: thin(s.map((p) => [p.x, p.z]), 220), roads, from: 'A', to: 'B' }
  const away: [number, number][] = col(s, (p) => Math.hypot(p.x - a.x, p.z - a.z))
  return {
    score: total(parts), accuracy: accuracyOf(parts), time: T, parts, route,
    mistakes: [
      ...(Math.abs(predicted - VR4_DISPLACEMENT) > 5 ? ['Displacement is the straight line from A to B, so it comes from the grid: √(300² + 400²) = 500 m on every route.'] : []),
      ...(distance > shortest * 1.15 ? ['The longer road adds distance and time but not one metre of displacement, so average velocity drops.'] : []),
      ...collisions(marks),
    ],
    stats: [{ label: 'Total distance', value: `${Math.round(distance)} m` }, { label: 'Displacement', value: `${Math.round(disp)} m` }, { label: 'Average speed', value: `${f1(speed)} m/s` }, { label: 'Average velocity', value: `${f1(velocity)} m/s` }, { label: 'Total time', value: `${f1(T)} s` }],
    graphs: [
      { title: 'Distance and displacement', x: 't (s)', y: 'metres', series: [{ name: 'Displacement from A', points: away, ideal: true }, { name: 'Distance driven', points: col(s, (p) => p.d - a.d) }], note: 'Distance never falls. The size of the displacement can, and it is never larger than the distance.' },
      { title: 'Speed and time', x: 't (s)', y: 'v (m/s)', series: [{ name: 'You', points: col(s, (p) => p.v) }], note: 'The area under this graph is distance, because speed has no direction.' },
    ],
    maths: [
      { title: 'Displacement', lines: [`East ${Math.round(east)} m, north ${Math.round(north)} m`, `|Δr| = √(${Math.round(east)}² + ${Math.round(north)}²) = ${Math.round(disp)} m`, `Direction: tan⁻¹(${Math.round(north)}/${Math.round(east)}) = ${Math.round(Math.atan2(north, east) * DEG)}° north of east`] },
      { title: 'Averages', lines: [`Average speed = distance / time = ${Math.round(distance)} / ${f1(T)} = ${f1(speed)} m/s`, `Average velocity = displacement / time = ${Math.round(disp)} / ${f1(T)} = ${f1(velocity)} m/s`] },
      { title: 'Ratio', lines: [`|displacement| / distance = ${f2(disp / distance)}, and it can never exceed 1`] },
    ],
  }
}
