import { f, fixed, game, near, RAD, step, verdict, type Control, type Level } from './types'

/* ------------------------------------------------------------------ Arc Strike: projectile motion */
const G = 9.8
export interface Arc { x: number; y: number; wall?: { x: number; h: number }; speed?: number; angle?: number; least?: boolean }
export const arcAt = (v: number, deg: number, x: number) => x * Math.tan(deg * RAD) - G * x * x / (2 * (v * Math.cos(deg * RAD)) ** 2)
const leastSpeed = (d: Arc) => Math.sqrt(G * (d.y + Math.hypot(d.x, d.y)))
const speedFor = (d: Arc, deg: number) => d.x / Math.cos(deg * RAD) * Math.sqrt(G / (2 * (d.x * Math.tan(deg * RAD) - d.y)))

const arcLevel = (id: string, title: string, difficulty: 1 | 2 | 3, data: Arc, brief: string, hint: string, solution: number[]): Level<Arc> => ({
  id, title, difficulty, data, brief, hint, solution,
  given: [`Target ${f(data.x)} m away`, data.y === 0 ? 'Target level with the launcher' : `Target ${f(Math.abs(data.y))} m ${data.y > 0 ? 'higher' : 'lower'}`, ...(data.wall ? [`Wall ${f(data.wall.h)} m high at ${f(data.wall.x)} m`] : []), 'g = 9.8 m/s²'],
})
export const arc = game<Arc>({
  id: 'arc', name: 'Arc Strike', topic: 'kinematics.projectile-motion', tagline: 'Work out the launch, then watch the ball fly it.', run: 'Launch',
  goals: ['Split a launch velocity into two independent parts', 'Find the speed or angle that reaches a point', 'Tell why two angles give the same range'],
  ideas: [
    { title: 'Two motions at once', text: 'Sideways the ball keeps one steady velocity. Up and down it is in free fall. The two do not disturb each other.' },
    { title: 'Same range, two angles', text: 'On level ground the angles θ and 90° − θ give the same range. The steeper one stays in the air longer.' },
    { title: '45° is not always best', text: 'It gives the longest range only when the launch and landing heights are equal.' },
  ],
  how: ['Read the distance and height of the target.', 'Calculate the missing speed or angle on paper.', 'Set the dials and launch. Yellow posts mark every 10 m.', 'If you miss, compare the height at the target with what you wanted.'],
  formulas: [['y = x tan θ − gx²/(2v² cos² θ)', 'height after a distance x'], ['R = v² sin 2θ / g', 'range on level ground'], ['v(least) = √(g(y + √(x² + y²)))', 'least speed that reaches a point']],
  levels: [
    arcLevel('arc-1', 'Level ground', 1, { x: 40, y: 0, speed: 21 }, 'The launcher always fires at 21 m/s. Find an angle that lands the ball on the target.', 'Use R = v² sin 2θ / g. Two angles work.', [21, step(Math.asin(40 * G / 441) / RAD / 2, 0.5)]),
    arcLevel('arc-2', 'Over the wall', 1, { x: 50, y: 0, angle: 60, wall: { x: 25, h: 18 } }, 'The launcher is set at 60°. Choose the speed that drops the ball behind the wall and onto the target.', 'sin 120° = 0.866. Turn the range formula round to find v.', [step(speedFor({ x: 50, y: 0 }, 60), 0.1), 60]),
    arcLevel('arc-3', 'Rooftop', 2, { x: 45, y: 12, angle: 50 }, 'The target stands on a roof 12 m up. The angle is fixed at 50°.', 'Put x = 45 and y = 12 into the equation of the path and solve for v.', [step(speedFor({ x: 45, y: 12 }, 50), 0.1), 50]),
    arcLevel('arc-4', 'Into the valley', 2, { x: 60, y: -25, speed: 20 }, 'The target is 25 m below you and the speed is fixed at 20 m/s. Find an angle.', 'Write 1/cos² θ as 1 + tan² θ. You get a quadratic in tan θ.', (() => { const a = G * 3600 / 800; return [20, step(Math.atan((60 - Math.sqrt(3600 - 4 * a * (a - 25))) / (2 * a)) / RAD, 0.5)] })()),
    arcLevel('arc-5', 'Least effort', 3, { x: 48, y: 14, least: true }, 'Reach the roof with the smallest speed that can do it. Extra speed costs points.', 'v² = g(y + √(x² + y²)). The best angle is halfway between the line to the target and straight up.', (() => { const d = { x: 48, y: 14 }, a = step(45 + Math.atan2(14, 48) / RAD / 2, 0.5); return [step(speedFor(d, a) + 0.05, 0.1), a] })()),
  ],
  make: (r, difficulty) => {
    const x = r.int(6, 14) * 5, y = difficulty === 1 ? 0 : r.int(2, 4) * (difficulty === 3 ? 5 : 4) * r.pick([1, -1]), angle = r.pick([35, 40, 45, 50, 55, 60]), v = step(speedFor({ x, y }, angle), 0.1)
    return arcLevel('arc-x', 'Range test', difficulty, { x, y, angle }, `The angle is fixed at ${angle}°. Find the speed that hits the target.`, 'Put the target into the equation of the path and solve for v.', [v, angle])
  },
  controls: (d) => [
    d.speed ? fixed('Speed', 'm/s', d.speed) : { kind: 'dial', label: 'Speed', unit: 'm/s', min: 5, max: 45, step: 0.1, start: 15 },
    d.angle ? fixed('Angle', '°', d.angle) : { kind: 'dial', label: 'Angle', unit: '°', min: -30, max: 85, step: 0.5, start: 15 },
  ],
  judge: (d, [v, a]) => {
    const y = arcAt(v, a, d.x), miss = y - d.y, clear = !d.wall || arcAt(v, a, d.wall.x) > d.wall.h, floor = leastSpeed(d)
    // On level ground the miss is easier to picture along the ground than in height.
    const slope = Math.abs(Math.tan(a * RAD) - G * d.x / (v * Math.cos(a * RAD)) ** 2), gap = Math.abs(miss) / Math.max(1, slope)
    let score = near(gap, 0.6, 6)
    if (d.least) score *= near(v / floor - 1, 0.012, 0.15) / 100
    if (!clear) score = Math.min(score, 20)
    return verdict(score, ['On target', clear ? miss > 0 ? 'Too far' : 'Too short' : 'Into the wall'], [
      `Time to reach the target: t = x/(v cos θ) = ${f(d.x)}/(${f(v, 1)} × ${f(Math.cos(a * RAD), 3)}) = ${f(d.x / (v * Math.cos(a * RAD)))} s`,
      `Height there: y = ${f(d.x)} × tan ${f(a, 1)}° − 9.8 × ${f(d.x)}²/(2 × ${f(v * Math.cos(a * RAD))}²) = ${f(y)} m. The target is at ${f(d.y)} m.`,
      ...(d.wall ? [`Over the wall the ball is at ${f(arcAt(v, a, d.wall.x))} m. The wall is ${f(d.wall.h)} m high.`] : []),
      ...(d.least ? [`Least speed: √(9.8 × (${f(d.y)} + ${f(Math.hypot(d.x, d.y))})) = ${f(floor)} m/s. You used ${f(v, 1)} m/s.`] : []),
    ])
  },
})

/* ------------------------------------------------------------------ Orbit Architect: satellites */
/** Megametres and kilometres per second. With these, GM of the Earth is 398.6. */
export const GM = 398.6
export const EARTH = 6.371
export interface Orbit { near: number; far: number | null; pickRadius?: boolean }
/** Launch along the horizon at distance r with speed v: the shape of the orbit that follows. */
export const orbitOf = (r: number, v: number) => {
  const energy = v * v / 2 - GM / r
  if (energy >= 0) return { low: r, high: Infinity, energy, period: Infinity }
  const a = -GM / (2 * energy), other = 2 * a - r
  return { low: Math.min(r, other), high: Math.max(r, other), energy, period: 2 * Math.PI * Math.sqrt(a ** 3 / GM) * 1000 / 3600 }
}
const orbitSpeed = (r: number, far: number | null) => (far === null ? Math.sqrt(2 * GM / r) : Math.sqrt(2 * GM * (1 / r - 1 / (r + far))))
const orbitLevel = (id: string, title: string, difficulty: 1 | 2 | 3, data: Orbit, brief: string, hint: string): Level<Orbit> => ({
  id, title, difficulty, data, brief, hint,
  given: ['GM = 3.986 × 10¹⁴ m³/s²', ...(data.pickRadius ? ['One day = 86 400 s', 'Distances are from the centre of the Earth'] : [`Launch at r = ${f(data.near)} × 10⁶ m`]), ...(data.far && data.far !== data.near ? [`Farthest point at ${f(data.far)} × 10⁶ m`] : [])],
  solution: [data.pickRadius ? step(data.near, 0.1) : data.near, step(orbitSpeed(data.near, data.far) + (data.far === null ? 0.02 : 0), 0.01)],
})
export const orbit = game<Orbit>({
  id: 'orbit', name: 'Orbit Architect', topic: 'gravitation.satellites-and-escape-velocity', tagline: 'One push along the horizon decides the whole orbit.', run: 'Launch satellite',
  goals: ['Find the speed of a circular orbit', 'Use energy to shape an ellipse', 'Tell orbiting from escaping'],
  ideas: [
    { title: 'Falling round the Earth', text: 'A satellite falls all the time. It moves sideways so fast that the ground curves away beneath it.' },
    { title: 'Speed decides the shape', text: 'At exactly √(GM/r) the orbit is a circle. A little faster makes an ellipse that reaches farther out. At √2 times that speed it never comes back.' },
    { title: 'Higher is slower', text: 'A wide orbit needs less speed and has a longer period: T² grows as r³.' },
  ],
  how: ['The satellite leaves the marked point along the horizon.', 'Calculate the speed for the yellow target orbit.', 'Set it and launch. The trail shows the real path, worked out step by step from gravity.', 'Too slow dips towards the Earth. Too fast swings out beyond the target.'],
  formulas: [['v = √(GM/r)', 'speed of a circular orbit'], ['E/m = v²/2 − GM/r', 'energy per kilogram, the same all along the orbit'], ['v(escape) = √(2GM/r)', 'when that energy is zero'], ['T² = 4π²r³/GM', 'period of the orbit']],
  levels: [
    orbitLevel('orbit-1', 'First circle', 1, { near: 10, far: 10 }, 'Put the satellite into a circular orbit at r = 10 × 10⁶ m.', 'Gravity supplies the centripetal force: GM/r² = v²/r.'),
    orbitLevel('orbit-2', 'Twice as far', 1, { near: 20, far: 20 }, 'Now a circular orbit at r = 20 × 10⁶ m. Decide first whether it needs more speed or less.', 'v falls as 1/√r.'),
    orbitLevel('orbit-3', 'Transfer orbit', 2, { near: 8, far: 24 }, 'Start at 8 × 10⁶ m and coast out to exactly 24 × 10⁶ m.', 'Use energy and angular momentum: v² = 2GM(1/r − 1/(r + R)).'),
    orbitLevel('orbit-4', 'Never return', 2, { near: 10, far: null }, 'Escape from r = 10 × 10⁶ m, with no more than 3% speed to spare.', 'Set the total energy to zero.'),
    orbitLevel('orbit-5', 'Stand still in the sky', 3, { near: (GM * (86.4 / (2 * Math.PI)) ** 2) ** (1 / 3), far: (GM * (86.4 / (2 * Math.PI)) ** 2) ** (1 / 3), pickRadius: true }, 'Choose the radius and the speed of a satellite that goes round once a day.', 'r³ = GM T²/4π² with T = 86 400 s. Then v = √(GM/r).'),
  ],
  make: (r, difficulty) => {
    const nearR = r.int(8, 16), far = difficulty === 1 ? nearR : difficulty === 2 ? nearR + r.int(4, 14) : r.pick([null, nearR + r.int(15, 24)])
    return orbitLevel('orbit-x', 'Mission orbit', difficulty, { near: nearR, far }, far === null ? `Escape from r = ${nearR} × 10⁶ m with no more than 3% to spare.` : far === nearR ? `Circular orbit at r = ${nearR} × 10⁶ m.` : `Start at ${nearR} × 10⁶ m and reach out to ${far} × 10⁶ m.`, 'v² = 2GM(1/r − 1/(r + R)), where R is the farthest distance.')
  },
  controls: (d) => [
    d.pickRadius ? { kind: 'dial', label: 'Radius r', unit: '× 10⁶ m', min: 8, max: 60, step: 0.1, start: 20 } : fixed('Radius r', '× 10⁶ m', d.near),
    { kind: 'dial', label: 'Launch speed', unit: 'km/s', min: 1, max: 14, step: 0.01, start: 5 },
  ],
  judge: (d, [r, v]) => {
    const o = orbitOf(r, v), want = orbitSpeed(r, d.far === d.near ? r : d.far), hit = o.low < EARTH
    let score: number
    if (d.far === null) score = v < want - 0.005 ? 30 * near(want - v, 0, 1) / 100 : near(v / want - 1, 0.03, 0.2)
    else if (d.pickRadius) score = (near(r / d.near - 1, 0.006, 0.15) + near(o.high / d.far - 1, 0.02, 0.4) + near(o.low / d.near - 1, 0.02, 0.4)) / 3
    else score = Math.min(near(o.low / d.near - 1, 0.012, 0.25), near(o.high / d.far - 1, 0.012, 0.25))
    if (hit) score = Math.min(score, 10)
    const slow = d.far === null ? o.high !== Infinity : v < want
    return verdict(score, [d.far === null ? 'Escaped' : 'In orbit', hit ? 'It came down' : slow ? 'Too slow' : 'Too fast'], [
      `Speed needed: ${d.far === null ? '√(2GM/r)' : d.far === d.near ? '√(GM/r)' : '√(2GM(1/r − 1/(r + R)))'} = ${f(want)} km/s. You launched at ${f(v)} km/s.`,
      `Energy: v²/2 − GM/r = ${f(v * v / 2)} − ${f(GM / r)} = ${f(o.energy)} MJ/kg, ${o.energy < 0 ? 'negative, so the satellite is bound' : 'not negative, so it never returns'}.`,
      o.high === Infinity ? 'The path is open: it slows down for ever but never turns back.' : `Nearest ${f(o.low, 1)} and farthest ${f(o.high, 1)} × 10⁶ m, once every ${f(o.period, 1)} h.`,
    ])
  },
})

/* ------------------------------------------------------------------ Field Pilot: force on a charge in a field */
/** Microcoulombs, grams, metres. The top plate is the positive one when the voltage is positive. */
export interface Field { q: number; m: number; v: number; length: number; gap: number; drift: number; aim: number; gravity: boolean }
export const fieldPath = (d: Field, volts: number) => {
  const a = -(d.q * 1e-6 * volts / d.gap) / (d.m * 1e-3) - (d.gravity ? G : 0)
  const t = d.length / d.v, exit = a * t * t / 2, up = a * t
  const td = d.drift / d.v, g = d.gravity ? G : 0
  return { a, t, exit, up, end: exit + up * td - g * td * td / 2, touches: Math.abs(exit) > d.gap / 2, td, g }
}
const voltsFor = (d: Field) => { const t = d.length / d.v, td = d.drift / d.v, g = d.gravity ? G : 0, a = (d.aim + g * td * td / 2) / (t * t / 2 + t * td); return -(a + g) * d.m * 1e-3 * d.gap / (d.q * 1e-6) }
const fieldLevel = (id: string, title: string, difficulty: 1 | 2 | 3, data: Field, brief: string, hint: string): Level<Field> => ({
  id, title, difficulty, data, brief, hint, solution: [step(voltsFor(data), 5)],
  given: [`q = ${data.q > 0 ? '+' : ''}${f(data.q)} μC, m = ${f(data.m)} g`, `v = ${f(data.v)} m/s`, `Plates ${f(data.length)} m long, ${f(data.gap)} m apart`, data.drift ? `Ring ${f(data.drift)} m beyond the plates` : 'Ring at the end of the plates', `Ring ${data.aim === 0 ? 'on the axis' : `${f(Math.abs(data.aim), 3)} m ${data.aim > 0 ? 'above' : 'below'} the axis`}`, data.gravity ? 'g = 9.8 m/s²' : 'No gravity here'],
})
const base = { gap: 0.4, length: 0.6, gravity: false }
export const field = game<Field>({
  id: 'field', name: 'Field Pilot', topic: 'electrostatics.electric-field-and-force-on-a-charge', tagline: 'You cannot touch the bead. You can only bend the field around it.', run: 'Release the bead',
  goals: ['Find the force and acceleration of a charge in a uniform field', 'Choose the sign of a voltage for each sign of charge', 'Follow a path that is a parabola inside the plates and straight outside'],
  ideas: [
    { title: 'A uniform field', text: 'Between two parallel plates E = V/d everywhere, pointing from the positive plate to the negative one.' },
    { title: 'Sign matters', text: 'A positive charge is pushed along the field and a negative one against it.' },
    { title: 'A projectile in disguise', text: 'The force is constant, so the path between the plates is a parabola. Once outside, nothing pushes sideways and the bead flies straight.' },
  ],
  how: ['A bead flies in along the axis between two plates.', 'Positive voltage makes the top plate positive.', 'Calculate the voltage that sends the bead through the ring.', 'If it touches a plate, the run is over.'],
  formulas: [['E = V/d', 'field between the plates'], ['a = qE/m', 'acceleration of the charge'], ['y = ½a(L/v)²', 'shift at the end of the plates'], ['tan θ = aL/v²', 'direction in which it leaves']],
  levels: [
    fieldLevel('field-1', 'First push', 1, { ...base, q: 2, m: 1, v: 3, drift: 0, aim: 0.1 }, 'Lift a positive bead 0.1 m by the end of the plates.', 'Find a from y = ½at², then E = ma/q and V = Ed. To go up, a positive charge needs the field to point up.'),
    fieldLevel('field-2', 'Other sign', 1, { ...base, q: -3, m: 1.5, v: 3, drift: 0, aim: 0.12 }, 'The same job with a negative bead. Think about the sign first.', 'The force on a negative charge is opposite to the field.'),
    fieldLevel('field-3', 'Free flight', 2, { ...base, q: 2, m: 1, v: 4, drift: 0.9, aim: -0.3 }, 'The ring stands 0.9 m beyond the plates. The bead travels the last part in a straight line.', 'Total drop = ½at² inside + (at) × time outside.'),
    fieldLevel('field-4', 'Balance', 2, { ...base, q: 4, m: 2, v: 3, drift: 0, aim: 0, gravity: true }, 'Gravity is on. Keep the bead exactly on the axis.', 'qE = mg.'),
    fieldLevel('field-5', 'Against gravity', 3, { ...base, q: -2, m: 1, v: 4, drift: 0.8, aim: 0.1, gravity: true }, 'A negative bead, gravity, and a ring beyond the plates. Remember that gravity still acts outside.', 'Inside: a = qE/m − g. Outside only g is left.'),
  ],
  make: (r, difficulty) => {
    const draft = (): Field => ({ ...base, q: r.pick([1, 2, 3, 4]) * r.pick([1, -1]), m: r.pick([1, 1.5, 2]), v: r.pick([3, 4]), drift: difficulty === 1 ? 0 : r.pick([0.6, 0.8, 1]), aim: r.pick([0.08, 0.1, 0.12]) * r.pick([1, -1]) * (difficulty === 1 ? 1 : 2), gravity: difficulty === 3 })
    let d = draft()
    while (Math.abs(voltsFor(d)) > 9500 || fieldPath(d, voltsFor(d)).touches) d = draft()
    return fieldLevel('field-x', 'Deflection test', difficulty, d, 'Set the voltage that sends the bead through the ring.', 'Work backwards from the shift to a, then to E and V.')
  },
  controls: () => [{ kind: 'dial', label: 'Voltage of the top plate', unit: 'V', min: -10000, max: 10000, step: 5, start: 0 }],
  judge: (d, [volts]) => {
    const p = fieldPath(d, volts), miss = p.end - d.aim
    return verdict(p.touches ? 0 : near(miss, 0.012, 0.16), ['Through the ring', p.touches ? 'It hit a plate' : miss > 0 ? 'Too high' : 'Too low'], [
      `E = V/d = ${f(volts, 0)}/${d.gap} = ${f(volts / d.gap, 0)} V/m, pointing ${volts > 0 ? 'down' : volts < 0 ? 'up' : 'nowhere'}.`,
      `a = ${f(p.a)} m/s² (upwards positive)${d.gravity ? ', with gravity included' : ''}. Time between the plates: ${f(p.t, 3)} s.`,
      `Shift at the end of the plates: ½at² = ${f(p.exit, 3)} m.${d.drift ? ` After the drift: ${f(p.end, 3)} m.` : ''} The ring is at ${f(d.aim, 3)} m.`,
    ])
  },
})

/* ------------------------------------------------------------------ Circuit Forge: networks */
export const OHMS = [1, 2, 3, 4, 6, 8, 12, 24]
export interface Circuit { layout: 'series' | 'parallel' | 'mixed' | 'bridge'; emf: number; r: number; fixed: (number | null)[]; want: 'current' | 'power' | 'balance'; value: number }
export const solveCircuit = (d: Circuit, R: number[]) => {
  if (d.layout === 'bridge') {
    const [p, q, r, s] = R, top = p + q, low = r + s, total = top * low / (top + low) + d.r, I = d.emf / total, V = d.emf - I * d.r
    return { I, V, total, currents: [V / top, V / top, V / low, V / low], gap: V * (q / top - s / low) }
  }
  const pair = d.layout === 'series' ? R[1] : d.layout === 'parallel' ? R[0] * R[1] / (R[0] + R[1]) : R[1] * R[2] / (R[1] + R[2])
  const total = (d.layout === 'parallel' ? pair : R[0] + pair) + d.r, I = d.emf / total
  const currents = d.layout === 'series' ? [I, I] : d.layout === 'parallel' ? [I * R[1] / (R[0] + R[1]), I * R[0] / (R[0] + R[1])] : [I, I * R[2] / (R[1] + R[2]), I * R[1] / (R[1] + R[2])]
  return { I, V: d.emf - I * d.r, total, currents, gap: 0 }
}
const full = (d: Circuit, move: number[]) => { let k = 0; return d.fixed.map((x) => x ?? OHMS[move[k++]]) }
const measured = (d: Circuit, R: number[]) => { const s = solveCircuit(d, R); return d.want === 'current' ? s.I : d.want === 'power' ? s.currents[R.length - 1] ** 2 * R[R.length - 1] : s.gap }
const NAMES = { series: ['R₁', 'R₂'], parallel: ['R₁', 'R₂'], mixed: ['R₁', 'R₂', 'R₃'], bridge: ['P', 'Q', 'R', 'S'] }
const SHAPE = { series: 'R₁ and R₂ in series', parallel: 'R₁ and R₂ in parallel', mixed: 'R₁ in series with R₂ and R₃ in parallel', bridge: 'Bridge: P and Q above, R and S below' }
const circuitLevel = (id: string, title: string, difficulty: 1 | 2 | 3, data: Circuit, brief: string, hint: string, solution: number[]): Level<Circuit> => ({
  id, title, difficulty, data, brief, hint, solution: solution.map((x) => OHMS.indexOf(x)),
  given: [`Battery ${f(data.emf)} V${data.r ? `, internal resistance ${f(data.r)} Ω` : ''}`, SHAPE[data.layout], ...data.fixed.flatMap((x, i) => (x === null ? [] : [`${NAMES[data.layout][i]} = ${x} Ω`]))],
})
export const circuit = game<Circuit>({
  id: 'circuit', name: 'Circuit Forge', topic: 'current.resistor-networks-and-kirchhoff-s-laws', tagline: 'Pick the resistors, close the switch, and watch the current obey.', run: 'Close the switch',
  goals: ['Reduce a network to one resistance', 'Share current between parallel branches', 'Balance a Wheatstone bridge'],
  ideas: [
    { title: 'Series and parallel', text: 'In series the same current passes through each resistor, so resistances add. In parallel each has the same voltage, so the reciprocals add.' },
    { title: 'Current takes every path', text: 'It divides in inverse proportion to resistance. The smaller resistor carries more.' },
    { title: 'A real battery', text: 'Part of the emf is spent inside the battery. The terminal voltage is E − Ir.' },
  ],
  how: ['Read the job: a current, a power, or a balance.', 'Choose a resistor for each empty socket.', 'Close the switch. The moving charges speed up where the current is larger.', 'The meter shows what you made. Compare it with the job.'],
  formulas: [['R = R₁ + R₂', 'in series'], ['1/R = 1/R₁ + 1/R₂', 'in parallel'], ['I = E/(R + r)', 'current from a real battery'], ['P/Q = R/S', 'balanced bridge'], ['Power = I²R', 'heat in a resistor']],
  levels: [
    circuitLevel('circuit-1', 'In a line', 1, { layout: 'series', emf: 12, r: 0, fixed: [null, null], want: 'current', value: 1.2 }, 'Make the battery deliver exactly 1.2 A.', 'R = E/I. Which two values add up to that?', [4, 6]),
    circuitLevel('circuit-2', 'Side by side', 1, { layout: 'parallel', emf: 12, r: 0, fixed: [null, null], want: 'current', value: 3 }, 'Deliver 3 A with two resistors in parallel.', 'You need 4 Ω in all. For two resistors, product over sum.', [6, 12]),
    circuitLevel('circuit-3', 'A real battery', 2, { layout: 'mixed', emf: 12, r: 1, fixed: [null, 3, 6], want: 'current', value: 2 }, 'The battery has 1 Ω inside it. Choose R₁ so that it delivers 2 A.', 'Total = E/I = 6 Ω, and that includes the inside of the battery.', [3]),
    circuitLevel('circuit-4', 'Balance the bridge', 2, { layout: 'bridge', emf: 6, r: 0, fixed: [4, 6, 8, null], want: 'balance', value: 0 }, 'Choose S so that no current flows through the galvanometer.', 'P/Q = R/S.', [12]),
    circuitLevel('circuit-5', 'Warm the last one', 3, { layout: 'mixed', emf: 24, r: 0, fixed: [null, null, 6], want: 'power', value: 24 }, 'R₃ is a heater of 6 Ω. Choose R₁ and R₂ so that it gives out 24 W.', '24 W in 6 Ω means 2 A through it and 12 V across it. The other 12 V fall across R₁.', [4, 12]),
  ],
  make: (r, difficulty) => {
    const layout = difficulty === 1 ? r.pick(['series', 'parallel'] as const) : difficulty === 2 ? r.pick(['mixed', 'bridge'] as const) : 'mixed'
    if (layout === 'bridge') { const [p, q, a, b] = r.pick([[1, 2, 4, 8], [2, 3, 4, 6], [3, 6, 4, 8], [2, 6, 4, 12], [3, 4, 6, 8]]); return circuitLevel('circuit-x', 'Bridge test', 2, { layout, emf: 6, r: 0, fixed: [p, q, a, null], want: 'balance', value: 0 }, 'Choose S so that the galvanometer reads zero.', 'P/Q = R/S.', [b]) }
    const n = layout === 'mixed' ? 3 : 2, R = Array.from({ length: n }, () => r.pick(OHMS.slice(1))), inner = difficulty === 3 ? 1 : 0
    const d: Circuit = { layout, emf: r.pick([12, 24]), r: inner, fixed: layout === 'mixed' ? [null, null, R[2]] : [null, null], want: 'current', value: 0 }
    d.value = solveCircuit(d, R).I
    return circuitLevel('circuit-x', 'Bench test', difficulty, d, `Make the battery deliver ${f(d.value)} A.`, 'Start from the total resistance, E/I.', R.slice(0, 2))
  },
  controls: (d) => d.fixed.flatMap((x, i): Control[] => (x === null ? [{ kind: 'pick', label: NAMES[d.layout][i], options: OHMS.map((o) => `${o} Ω`), start: 0 }] : [])),
  judge: (d, move) => {
    const R = full(d, move), s = solveCircuit(d, R), got = measured(d, R), unit = d.want === 'power' ? 'W' : 'A'
    const score = d.want === 'balance' ? near(got, 0.01, 1.2) : near(got / d.value - 1, 0.012, 0.6)
    return verdict(score, [d.want === 'balance' ? 'Balanced' : 'Exactly right', d.want === 'balance' ? 'The needle moves' : got > d.value ? 'Too much' : 'Too little'], [
      `Total resistance${d.r ? ', battery included' : ''}: ${f(s.total)} Ω, so I = ${f(d.emf)}/${f(s.total)} = ${f(s.I)} A.`,
      ...(d.layout === 'bridge' ? [`P/Q = ${f(R[0] / R[1], 3)} and R/S = ${f(R[2] / R[3], 3)}. The galvanometer sees ${f(Math.abs(got), 3)} V.`] : [`Currents: ${s.currents.map((c, i) => `${f(c)} A through ${NAMES[d.layout][i]}`).join(', ')}.`]),
      ...(d.want === 'balance' ? [] : [`You made ${f(got)} ${unit}. The job was ${f(d.value)} ${unit}.`]),
    ])
  },
})
export const circuitResistors = full

/* ------------------------------------------------------------------ Lens Bench: image formation */
/** Centimetres. `room` is the fixed distance from object to screen, when the level sets one. */
export interface Bench { type: 'lens' | 'mirror'; f: number | null; m: number; room?: number }
export const FOCALS = [10, 12, 15, 16, 20, 24, 30]
/** Distance of the image. Positive means real: beyond a lens, in front of a mirror. */
export const imageAt = (u: number, focal: number) => (Math.abs(u - focal) < 1e-6 ? Infinity : u * focal / (u - focal))
const benchLevel = (id: string, title: string, difficulty: 1 | 2 | 3, data: Bench, brief: string, hint: string, solution: number[]): Level<Bench> => ({
  id, title, difficulty, data, brief, hint, solution,
  given: [data.type === 'lens' ? 'Convex lens' : 'Concave mirror', ...(data.f ? [`f = ${data.f} cm`] : ['Choose f from the tray']), ...(data.room ? [`Object to screen: ${data.room} cm`] : []), `Image ${data.m === 1 ? 'the same size' : data.m > 1 ? `${f(data.m)} times as large` : `${f(data.m)} of the size`}, upside down`],
})
export const lens = game<Bench>({
  id: 'lens', name: 'Lens Bench', topic: 'optics.lenses-and-image-formation', tagline: 'Put the lens and the screen where the light will meet.', run: 'Turn on the light',
  goals: ['Use the lens and mirror formulas with signs', 'Choose distances that give a wanted size', 'Say where a real image can form'],
  ideas: [
    { title: 'Where rays meet', text: 'A ray parallel to the axis bends through the focus. A ray through the centre goes straight on. The image is where they cross.' },
    { title: 'Real images can be caught', text: 'When the object is beyond the focus, the rays really meet and a screen there shows a sharp picture, upside down.' },
    { title: 'Closer means larger', text: 'As the object moves in from far away towards the focus, the image moves out and grows.' },
  ],
  how: ['The candle stands on the left.', 'Choose how far the lens is from the candle, and how far the screen is from the lens.', 'Turn on the light. The rays show where the image really is.', 'You need a sharp image and the right size.'],
  formulas: [['1/v − 1/u = 1/f', 'thin lens, distances with signs'], ['1/v + 1/u = 1/f', 'spherical mirror, distances with signs'], ['m = v/u', 'size for a lens (−v/u for a mirror)'], ['P = 1/f(m)', 'power in dioptres']],
  levels: [
    benchLevel('lens-1', 'Life size', 1, { type: 'lens', f: 20, m: 1 }, 'Make a sharp image of the same size as the candle.', 'For equal sizes the two distances are equal.', [40, 40]),
    benchLevel('lens-2', 'Projector', 1, { type: 'lens', f: 20, m: 2 }, 'Make a sharp image twice as large.', 'v = 2u. Put that into the lens formula.', [30, 60]),
    benchLevel('lens-3', 'Mirror image', 2, { type: 'mirror', f: 15, m: 1.5 }, 'Now a concave mirror. The screen is on the same side as the candle. Make the image 1.5 times as large.', 'For sizes only: 1/v + 1/u = 1/f, with v = 1.5u.', [25, 37.5]),
    benchLevel('lens-4', 'Fixed room', 2, { type: 'lens', f: null, m: 2, room: 90 }, 'The candle and the screen are 90 cm apart. Choose a lens and its place for an image twice as large.', 'u + v = 90 and v = 2u give both distances. The formula then gives f.', [30, 60, FOCALS.indexOf(20)]),
    benchLevel('lens-5', 'Two places', 3, { type: 'lens', f: 16, m: 4, room: 100 }, 'With candle and screen 100 cm apart, a 16 cm lens gives a sharp image in two places. Find the one with the larger image.', 'u(100 − u) = 16 × 100. Take the smaller u.', [20, 80]),
  ],
  make: (r, difficulty) => {
    const [focal, u, v] = r.pick(difficulty === 1 ? [[10, 20, 20], [15, 30, 30], [10, 15, 30], [20, 30, 60]] : [[20, 60, 30], [15, 60, 20], [12, 20, 30], [24, 40, 60], [16, 20, 80], [10, 12.5, 50]])
    return benchLevel('lens-x', 'Focus test', difficulty, { type: difficulty === 3 ? 'mirror' : 'lens', f: focal, m: v / u }, `Make a sharp image ${v / u === 1 ? 'of the same size' : `${f(v / u)} times the size`}.`, 'Write v = mu and put it into the formula.', [u, v])
  },
  controls: (d) => [
    { kind: 'dial', label: d.type === 'lens' ? 'Candle to lens' : 'Candle to mirror', unit: 'cm', min: 5, max: 90, step: 0.5, start: 50 },
    { kind: 'dial', label: d.type === 'lens' ? 'Lens to screen' : 'Mirror to screen', unit: 'cm', min: 5, max: 100, step: 0.5, start: 25 },
    ...(d.f === null ? [{ kind: 'pick' as const, label: 'Lens', options: FOCALS.map((x) => `f = ${x} cm`), start: 0 }] : []),
  ],
  judge: (d, [u, v, k]) => {
    const focal = d.f ?? FOCALS[k], real = imageAt(u, focal), virtual = real < 0 || real === Infinity, m = Math.abs(real / u)
    // How far the image is from the screen, and how far its size is from the job.
    const sharp = virtual ? 0 : near((real - v) / v, 0.015, 0.45), size = virtual ? 0 : near(m / d.m - 1, 0.02, 0.8), roomy = d.room ? near(u + v - d.room, 0.6, 20) : 100
    return verdict(Math.min(sharp, size, roomy), ['Sharp and the right size', virtual ? 'No real image' : sharp < size ? 'Blurred' : roomy < size ? 'The bench is the wrong length' : 'Sharp, but the wrong size'], [
      d.type === 'lens' ? `u = −${f(u)} cm, f = +${focal} cm: 1/v = 1/${focal} − 1/${f(u)}` : `u = −${f(u)} cm, f = −${focal} cm: 1/v = −1/${focal} + 1/${f(u)}`,
      virtual ? `The candle is ${u < focal ? 'inside' : 'at'} the focus, so the rays spread out and never meet on a screen.` : `The image forms ${f(real)} cm ${d.type === 'lens' ? 'beyond the lens' : 'in front of the mirror'}. Your screen is at ${f(v)} cm.`,
      ...(virtual ? [] : [`Size: ${f(real)}/${f(u)} = ${f(m)} times the candle. The job was ${f(d.m)}.`]),
      ...(d.room ? [`Candle to screen: ${f(u + v)} cm of the ${d.room} cm allowed.`] : []),
    ])
  },
})
