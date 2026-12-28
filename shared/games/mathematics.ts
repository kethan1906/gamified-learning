import { f, fixed, game, near, step, verdict, type Level } from './types'

/* ------------------------------------------------------------------ Slope Surfer: derivatives */
/** A cubic c₀ + c₁x + c₂x² + c₃x³, shown as a hill you can stand on. */
export interface Hill { c: [number, number, number, number]; ask: 'slope' | 'where' | 'top' | 'steepest'; x?: number; m?: number }
export const hillAt = (c: Hill['c'], x: number) => c[0] + c[1] * x + c[2] * x * x + c[3] * x ** 3
export const slopeAt = (c: Hill['c'], x: number) => c[1] + 2 * c[2] * x + 3 * c[3] * x * x
export const bendAt = (c: Hill['c'], x: number) => 2 * c[2] + 6 * c[3] * x
export const HILL = { from: -3, to: 3 }
const poly = (c: number[]) => {
  const out: string[] = []
  for (let n = 3; n >= 0; n--) { if (!c[n]) continue; const a = Math.abs(c[n]), body = `${a === 1 && n ? '' : f(a, 3)}${['', 'x', 'x²', 'x³'][n]}`; out.push(out.length ? `${c[n] < 0 ? '−' : '+'} ${body}` : `${c[n] < 0 ? '−' : ''}${body}`) }
  return out.join(' ') || '0'
}
const hillLevel = (id: string, title: string, difficulty: 1 | 2 | 3, data: Hill, brief: string, hint: string, solution: number[]): Level<Hill> => ({ id, title, difficulty, data, brief, hint, solution, given: [`y = ${poly(data.c)}`, `x from ${f(HILL.from)} to ${f(HILL.to)}`] })
export const slope = game<Hill>({
  id: 'slope', name: 'Slope Surfer', topic: 'limits.derivatives-and-tangents', tagline: 'Lay a board on the hill so that it touches and never cuts in.', run: 'Lay the board',
  goals: ['Read a derivative as the slope of a tangent', 'Find where a curve has a given slope', 'Use f′ and f″ to find a summit and an inflection'],
  ideas: [
    { title: 'Slope at a point', text: 'Zoom in far enough and a smooth curve looks straight. The slope of that straight piece is the derivative.' },
    { title: 'Flat at the top', text: 'At a summit or the bottom of a valley the tangent is level, so f′ = 0. The sign of f″ tells them apart.' },
    { title: 'Steepest where the bend turns', text: 'The slope itself is largest or smallest where f″ = 0. That is a point of inflection.' },
  ],
  how: ['The hill is the graph of the function.', 'Differentiate it on paper.', 'Set the place x and the slope of the board.', 'A tangent board rests on the hill. A wrong slope cuts through it.'],
  formulas: [['d/dx xⁿ = nxⁿ⁻¹', 'power rule'], ['f′(x) = 0, f″(x) < 0', 'local maximum'], ['f″(x) = 0', 'candidate for an inflection'], ['y − y₀ = f′(x₀)(x − x₀)', 'the tangent line']],
  levels: [
    hillLevel('slope-1', 'Tangent at a point', 1, { c: [0, 0, 0.5, 0], ask: 'slope', x: 2 }, 'The board must touch the hill at x = 2. What slope does it need?', 'Differentiate ½x².', [2, 2]),
    hillLevel('slope-2', 'Where is it this steep?', 1, { c: [1, -1, 0.5, 0], ask: 'where', m: 1.5 }, 'The board has slope 1.5. Where does it touch?', 'Set f′(x) = 1.5.', [2.5, 1.5]),
    hillLevel('slope-3', 'Summit', 2, { c: [0.5, -1.5, 0, 0.5], ask: 'top' }, 'Rest the board level on the summit, not in the valley.', 'f′(x) = 0 has two answers. Check f″ at each.', [-1, 0]),
    hillLevel('slope-4', 'Two places', 2, { c: [0, -1, 0, 0.25], ask: 'where', m: 2 }, 'Find a place where the slope is 2.', '0.75x² − 1 = 2.', [2, 2]),
    hillLevel('slope-5', 'Steepest way down', 3, { c: [0, -1, -0.75, 0.25], ask: 'steepest' }, 'Find the point where the hill goes down most steeply, and its slope there.', 'The slope is least where f″(x) = 0.', [1, -1.75]),
  ],
  make: (r, difficulty) => {
    // The point must lie on the part of the hill that is drawn.
    const seen = (c: Hill['c'], x: number) => Math.abs(hillAt(c, x)) <= 3.6
    if (difficulty === 1) { let a = 0.5, b = 0, x = 1; do { a = r.pick([0.25, 0.5, -0.25, -0.5]); b = r.int(-2, 2) / 2; x = r.int(-2, 2) || 1 } while (!seen([0, b, a, 0], x)); return hillLevel('slope-x', 'Tangent test', 1, { c: [0, b, a, 0], ask: 'slope', x }, `Touch the hill at x = ${f(x)}.`, 'Differentiate, then put in x.', [x, step(b + 2 * a * x, 0.05)]) }
    if (difficulty === 2) { let a = 0.5, b = 0, x = 1; do { a = r.pick([0.25, 0.5]); b = r.int(-2, 2) / 2; x = r.int(-4, 4) / 2 || 1 } while (!seen([1, b, a, 0], x)); const m = b + 2 * a * x; return hillLevel('slope-x', 'Slope search', 2, { c: [1, b, a, 0], ask: 'where', m }, `Find where the slope is ${f(m)}.`, 'Solve f′(x) = m.', [x, m]) }
    const p = r.pick([1, 1.5]), k = r.pick([0.25, 0.3, 0.4]); return hillLevel('slope-x', 'Summit test', 3, { c: [0, -3 * k * p * p, 0, k], ask: 'top' }, 'Rest the board level on the summit.', 'f′ = 0, then check f″ < 0.', [-p, 0])
  },
  controls: (d) => [
    d.ask === 'slope' ? fixed('Place x', '', d.x!) : { kind: 'dial', label: 'Place x', unit: '', min: HILL.from, max: HILL.to, step: 0.05, start: 0 },
    d.ask === 'where' ? fixed('Slope of the board', '', d.m!) : { kind: 'dial', label: 'Slope of the board', unit: '', min: -5, max: 5, step: 0.05, start: 1 },
  ],
  judge: (d, [x, m]) => {
    const real = slopeAt(d.c, x), bend = bendAt(d.c, x), touch = near(m - real, 0.08, 2)
    const best = d.ask === 'steepest' ? -d.c[2] / (3 * d.c[3]) : 0
    const place = d.ask === 'top' ? (bend < 0 ? near(real, 0.1, 2) : 0) : d.ask === 'steepest' ? near(x - best, 0.06, 1.5) : 100
    return verdict(Math.min(touch, place), ['It rests on the hill', d.ask === 'top' && bend > 0 && Math.abs(real) < 0.2 ? 'That is the valley' : touch < 80 ? 'It cuts into the hill' : 'It touches, but not there'], [
      `f′(x) = ${poly([d.c[1], 2 * d.c[2], 3 * d.c[3], 0])}. At x = ${f(x)} that is ${f(real)}.`,
      `Your board has slope ${f(m)}, ${Math.abs(m - real) < 0.08 ? 'the same as the hill' : `which differs by ${f(Math.abs(m - real))}`}.`,
      ...(d.ask === 'top' ? [`f″(x) = ${poly([2 * d.c[2], 6 * d.c[3], 0, 0])} = ${f(bend)} there: ${bend < 0 ? 'negative, so a summit' : 'not negative, so not a summit'}.`] : []),
      ...(d.ask === 'steepest' ? [`f″(x) = ${poly([2 * d.c[2], 6 * d.c[3], 0, 0])} is zero at x = ${f(best)}, where the slope is ${f(slopeAt(d.c, best))}.`] : []),
    ])
  },
})

/* ------------------------------------------------------------------ Vector Drone */
export type V3 = [number, number, number]
export interface Flight { ask: 'reach' | 'normal' | 'square'; a: V3; b: V3; c?: V3; target?: V3 }
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const size = (a: V3) => Math.hypot(...a)
const show = (v: V3) => { const parts = v.flatMap((x, i) => (x ? [{ x, k: 'ijk'[i] }] : [])); return parts.map(({ x, k }, n) => `${n ? (x < 0 ? ' − ' : ' + ') : x < 0 ? '−' : ''}${Math.abs(x) === 1 ? '' : f(Math.abs(x))}${k}`).join('') || '0' }
export const combine = (d: Flight, t: number[]): V3 => [0, 1, 2].map((i) => t[0] * d.a[i] + t[1] * d.b[i] + (d.c ? (t[2] ?? 0) * d.c[i] : 0)) as V3
const flightLevel = (id: string, title: string, difficulty: 1 | 2 | 3, data: Flight, brief: string, hint: string, solution: number[]): Level<Flight> => ({ id, title, difficulty, data, brief, hint, solution, given: [`a = ${show(data.a)}`, data.ask === 'square' ? `b = ${show(data.b).replace(/ ?[+−]? ?0?$/, '')} + λk` : `b = ${show(data.b)}`, ...(data.c ? [`c = ${show(data.c)}`] : []), ...(data.target ? [`Beacon at ${show(data.target)}`] : [])] })
export const drone = game<Flight>({
  id: 'drone', name: 'Vector Drone', topic: 'vectors.vector-addition-dot-and-cross-products', tagline: 'Every flight is a sum of vectors. Fly to the beacon.', run: 'Fly',
  goals: ['Write a position as a combination of vectors', 'Find a direction at right angles to two others', 'Use the dot product to test for a right angle'],
  ideas: [
    { title: 'Tip to tail', text: 'Fly 2 lots of a, then 3 of b, and you end at 2a + 3b. The order makes no difference.' },
    { title: 'Three equations in one', text: 'Two vectors are equal only when their i, j and k parts all match. Each part gives an equation.' },
    { title: 'Dot and cross', text: 'a·b = 0 means a right angle. a × b points at right angles to both a and b.' },
  ],
  how: ['The drone starts at the origin. The red, green and blue lines are i, j and k.', 'Work out how much of each vector you need.', 'Set the numbers and fly.', 'Drag to look from another side: a path that looks right from one side can be wrong from another.'],
  formulas: [['r = xa + yb + zc', 'a combination of vectors'], ['a·b = a₁b₁ + a₂b₂ + a₃b₃', 'zero at a right angle'], ['a × b = (a₂b₃ − a₃b₂)i + (a₃b₁ − a₁b₃)j + (a₁b₂ − a₂b₁)k', 'at right angles to both']],
  levels: [
    flightLevel('drone-1', 'Two thrusters', 1, { ask: 'reach', a: [1, 0, 1], b: [0, 1, 0], target: [3, 2, 3] }, 'Reach the beacon with xa + yb.', 'Match the j parts first.', [3, 2]),
    flightLevel('drone-2', 'Slanted axes', 1, { ask: 'reach', a: [1, 1, 0], b: [1, -1, 1], target: [1, 3, -1] }, 'Reach the beacon with xa + yb. Negative thrust is allowed.', 'x + y = 1 and x − y = 3.', [2, -1]),
    flightLevel('drone-3', 'Right angle', 2, { ask: 'square', a: [2, 1, -2], b: [3, 2, 0] }, 'Choose λ so that b is at right angles to a.', 'Set a·b = 0.', [4]),
    flightLevel('drone-4', 'Straight off the pad', 2, { ask: 'normal', a: [2, 1, 0], b: [0, 1, 1] }, 'The landing pad contains a and b. Give a direction at right angles to it.', 'Find a × b. Any multiple of it will do.', [1, -2, 2]),
    flightLevel('drone-5', 'Three thrusters', 3, { ask: 'reach', a: [1, 1, 0], b: [0, 1, 1], c: [1, 0, 1], target: [3, 0, 1] }, 'Reach the beacon with xa + yb + zc.', 'x + z = 3, x + y = 0, y + z = 1.', [1, -1, 2]),
  ],
  make: (r, difficulty) => {
    const vec = (): V3 => [r.int(-2, 2), r.int(-2, 2), r.int(-2, 2)]
    if (difficulty === 2) { let a = vec(), b = vec(); while (size(cross(a, b)) < 1 || Math.max(...cross(a, b).map(Math.abs)) > 6) { a = vec(); b = vec() } return flightLevel('drone-x', 'Normal test', 2, { ask: 'normal', a, b }, 'Give a direction at right angles to both a and b.', 'Find a × b.', cross(a, b)) }
    let a = vec(), b = vec(), c = vec()
    while (Math.abs(dot(cross(a, b), c)) < 1) { a = vec(); b = vec(); c = vec() }
    const t = [r.int(-2, 3) || 1, r.int(-2, 3) || 2, r.int(-2, 2) || 1], d: Flight = difficulty === 3 ? { ask: 'reach', a, b, c } : { ask: 'reach', a, b }
    d.target = combine(d, t)
    return flightLevel('drone-x', 'Beacon run', difficulty, d, `Reach the beacon with xa + yb${d.c ? ' + zc' : ''}.`, 'Match the i, j and k parts.', d.c ? t : t.slice(0, 2))
  },
  controls: (d) => (d.ask === 'square' ? ['λ'] : d.ask === 'normal' ? ['i part', 'j part', 'k part'] : d.c ? ['x', 'y', 'z'] : ['x', 'y']).map((label) => ({ kind: 'dial', label, unit: '', min: -8, max: 8, step: 0.5, start: d.ask === 'normal' ? 1 : 0 })),
  judge: (d, t) => {
    if (d.ask === 'square') {
      const b: V3 = [d.b[0], d.b[1], t[0]], p = dot(d.a, b)
      return verdict(near(p, 0.1, 14), ['A right angle', p > 0 ? 'The angle is too small' : 'The angle is too large'], [`a·b = ${d.a.map((x, i) => `(${f(x)})(${f(b[i])})`).join(' + ')} = ${f(p)}.`, 'At a right angle this sum is zero.', `The angle between them is ${f(Math.acos(p / size(d.a) / size(b)) * 180 / Math.PI, 1)}°.`])
    }
    if (d.ask === 'normal') {
      const n = t as V3, len = size(n), off = len ? Math.max(Math.abs(dot(n, d.a)) / len / size(d.a), Math.abs(dot(n, d.b)) / len / size(d.b)) : 1, c = cross(d.a, d.b)
      return verdict(near(off, 0.01, 0.8), ['Straight off the pad', len ? 'It leans over' : 'That vector has no direction'], [`a × b = ${show(c)}. Any multiple of it is right.`, `Your direction n = ${show(n)}: n·a = ${f(dot(n, d.a))} and n·b = ${f(dot(n, d.b))}. Both must be zero.`])
    }
    const p = combine(d, t), miss = size([0, 1, 2].map((i) => p[i] - d.target![i]) as V3)
    return verdict(near(miss, 0.05, 6), ['Beacon reached', `Missed by ${f(miss)}`], [`${['x', 'y', 'z'].slice(0, d.c ? 3 : 2).map((k, i) => `${k} = ${f(t[i])}`).join(', ')} puts the drone at ${show(p)}.`, `The beacon is at ${show(d.target!)}.`, ...['i', 'j', 'k'].map((k, i) => `${k}: ${['a', 'b', 'c'].slice(0, d.c ? 3 : 2).map((n, m) => `(${f(d[n as 'a']![i])})${'xyz'[m]}`).join(' + ')} = ${f(d.target![i])}`)])
  },
})
