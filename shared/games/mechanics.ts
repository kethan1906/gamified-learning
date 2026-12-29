/** Measurement, motion, forces, energy and rotation. */
import { lab } from './kit'
import { f, game, RAD, verdict, type Difficulty, type Level } from './types'
const g = 9.8, sup = (n: number) => (n === 1 ? '' : String(n).replace(/[-\d.]/g, (c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹·'['-0123456789.'.indexOf(c)]))

/* ------------------------------------------------------------------ Dimension Scales */
type Dims = [m: number, l: number, t: number]
export interface Scales { target: string; want: Dims; parts: { name: string; dims: Dims }[]; powers: number[] }
const dimsText = (d: Dims) => (['M', 'L', 'T'] as const).flatMap((s, i) => (d[i] ? [`${s}${sup(d[i])}`] : [])).join(' ') || '1'
export const dimsOf = (d: Scales, move: number[]): Dims => [0, 1, 2].map((i) => d.parts.reduce((s, p, k) => s + p.dims[i] * move[k], 0)) as Dims
const Q = { mass: { name: 'mass m', dims: [1, 0, 0] }, speed: { name: 'speed v', dims: [0, 1, -1] }, radius: { name: 'radius r', dims: [0, 1, 0] }, length: { name: 'length ℓ', dims: [0, 1, 0] }, g: { name: 'gravity g', dims: [0, 1, -2] }, density: { name: 'density ρ', dims: [1, -3, 0] }, tension: { name: 'tension F', dims: [1, 1, -2] }, mu: { name: 'mass per length μ', dims: [1, -1, 0] }, visc: { name: 'viscosity η', dims: [1, -1, -1] }, area: { name: 'area A', dims: [0, 2, 0] } } satisfies Record<string, { name: string; dims: Dims }>
const scaleSet: [string, (keyof typeof Q)[], number[], string][] = [['Centripetal force', ['mass', 'speed', 'radius'], [1, 2, -1], 'F = mv²/r'], ['Period of a pendulum', ['length', 'g'], [0.5, -0.5], 'T = 2π√(ℓ/g)'], ['Speed of a wave on a string', ['tension', 'mu'], [0.5, -0.5], 'v = √(F/μ)'], ['Drag on a slow sphere', ['visc', 'radius', 'speed'], [1, 1, 1], 'F = 6πηrv'], ['Power of a wind turbine', ['density', 'area', 'speed'], [1, 1, 3], 'P = ½ρAv³'], ['Kinetic energy', ['mass', 'speed'], [1, 2], 'E = ½mv²'], ['Pressure of a stream', ['density', 'speed'], [1, 2], 'p = ½ρv²'], ['Free-fall speed', ['g', 'length'], [0.5, 0.5], 'v = √(2gh)']]
const scaleLevel = (id: string, title: string, difficulty: Difficulty, k: number, brief: string): Level<Scales> => { const [target, names, powers] = scaleSet[k], parts = names.map((n) => Q[n] as { name: string; dims: Dims }), d: Scales = { target, parts, powers, want: [0, 0, 0] }; d.want = dimsOf(d, powers); return { id, title, difficulty, brief, data: d, solution: powers, given: [`${target}: ${dimsText(d.want)}`, ...parts.map((p) => `${p.name}: ${dimsText(p.dims)}`)], hint: 'Write one equation for the powers of M, one for L and one for T.' } }
export const scales = game<Scales>({
  id: 'scales', name: 'Dimension Scales', topic: 'measurement.units-and-dimensions', tagline: 'Every law must weigh the same on both sides, in mass, length and time.', run: 'Load the scales',
  goals: ['Write quantities in M, L and T', 'Find the powers in a formula by dimensions', 'Know what this method cannot find'],
  ideas: [{ title: 'Three basic blocks', text: 'Every mechanical quantity is built from mass, length and time. A force is M L T⁻².' }, { title: 'Both sides must match', text: 'An equation whose sides differ in dimensions is wrong, whatever its numbers say.' }, { title: 'The blind spot', text: 'Pure numbers such as ½ or 2π have no dimensions, so this method never finds them.' }],
  how: ['Read the dimensions of the quantity on the left pan.', 'Set the power of each ingredient on the right.', 'The scales carry one beam each for mass, length and time.', 'All three must be level.'],
  formulas: [['[force] = M L T⁻²', 'mass times acceleration'], ['[energy] = M L² T⁻²', 'force times distance'], ['[power] = M L² T⁻³', 'energy per time']],
  levels: [scaleLevel('scales-1', 'Round the bend', 1, 0, 'A force keeps a stone on a circle. How does it depend on mass, speed and radius?'), scaleLevel('scales-2', 'The swing', 1, 1, 'Build the period of a pendulum. Powers can be halves.'), scaleLevel('scales-3', 'A plucked string', 2, 2, 'How fast does a wave run along a string?'), scaleLevel('scales-4', 'Honey', 2, 3, 'A bead sinks slowly in honey. Build the drag.'), scaleLevel('scales-5', 'Wind power', 3, 4, 'How does the power of the wind depend on density, area and speed?')],
  make: (r, d) => scaleLevel('scales-x', 'New law', d, r.pick(d === 1 ? [5, 6, 7] : d === 2 ? [0, 2, 1] : [3, 4]), 'Find the powers that balance all three beams.'),
  controls: (d) => d.parts.map((p) => ({ kind: 'dial', label: `Power of ${p.name}`, unit: '', min: -3, max: 3, step: 0.5, start: 0 })),
  judge: (d, move) => { const got = dimsOf(d, move), ok = got.map((x, i) => Math.abs(x - d.want[i]) < 1e-9), n = ok.filter(Boolean).length; return verdict(n === 3 ? 100 : n * 22, ['All three beams are level', `${['Mass', 'Length', 'Time'][ok.indexOf(false)]} does not balance`], [`Left: ${dimsText(d.want)}. Right: ${dimsText(got)}.`, `The law is ${scaleSet.find((s) => s[0] === d.target)![3]}. Its number in front cannot be found this way.`]) },
})

/* ------------------------------------------------------------------ Tolerance Shop */
export interface Shop { part: string; list: { name: string; value: number; err: number; power: number; unit: string }[] }
export const shopError = (d: Shop) => d.list.reduce((s, q) => s + Math.abs(q.power) * q.err / q.value * 100, 0)
export const shop = lab<Shop>({
  id: 'shop', name: 'Tolerance Shop', topic: 'measurement.errors-and-significant-figures', tagline: 'Every measurement is a little wrong. Say how wrong the result can be.', run: 'Test ten parts',
  goals: ['Turn absolute errors into percentage errors', 'Combine errors in products and powers', 'State a result with a sensible range'],
  ideas: [['Percentages add up', 'In a product or a quotient, the percentage errors add in the worst case. Dividing does not make them cancel.'], ['Powers multiply', 'A quantity that enters cubed counts three times. Measure that one most carefully.']],
  how: ['Work out the percentage error of each measurement.', 'Multiply it by the power it has in the formula, and add.', 'Set the width of the band.', 'Ten parts are measured. The band must catch them all, and be no wider than needed.'],
  formulas: [['ΔZ/Z = a ΔA/A + b ΔB/B', 'for Z = Aᵃ Bᵇ, also when b is negative'], ['Δ(A ± B) = ΔA + ΔB', 'for sums, absolute errors add']],
  given: (d) => [d.part, ...d.list.map((q) => `${q.name} = ${f(q.value)} ± ${f(q.err, 3)} ${q.unit}`)], dials: () => [['Largest error of the result', '%', 0.5, 25, 0.1, 1]], answer: (d) => [shopError(d)], out: (_d, [x]) => x, want: shopError, tol: [0.03, 0.6], say: ['Every part inside, no waste', 'Some parts fall outside your band', 'Your band is too wide to be useful'],
  lines: (d, [x]) => [...d.list.map((q) => `${q.name}: ${f(q.err, 3)}/${f(q.value)} = ${f(q.err / q.value * 100)}%${Math.abs(q.power) === 1 ? '' : `, times ${Math.abs(q.power)} = ${f(Math.abs(q.power) * q.err / q.value * 100)}%`}.`), `Together ${f(shopError(d), 1)}%. You set ${f(x, 1)}%.`],
  levels: [
    ['Area of a plate', 1, { part: 'Area = a × b', list: [{ name: 'a', value: 50, err: 1, power: 1, unit: 'mm' }, { name: 'b', value: 20, err: 0.5, power: 1, unit: 'mm' }] }, 'How large can the error of the area be?', '1/50 is 2%.'],
    ['Density of a cube', 1, { part: 'ρ = m/a³', list: [{ name: 'm', value: 200, err: 2, power: 1, unit: 'g' }, { name: 'a', value: 30, err: 0.3, power: -3, unit: 'mm' }] }, 'The side enters with its third power.', 'The side counts three times.'],
    ['Measuring g', 2, { part: 'g = 4π²ℓ/T²', list: [{ name: 'ℓ', value: 100, err: 0.5, power: 1, unit: 'cm' }, { name: 'T', value: 2, err: 0.02, power: -2, unit: 's' }] }, 'A pendulum gives g. How sure can you be?', 'T counts twice, although it stands below.'],
    ['Resistivity', 2, { part: 'ρ = πd²R/(4L)', list: [{ name: 'd', value: 0.5, err: 0.01, power: 2, unit: 'mm' }, { name: 'R', value: 4, err: 0.1, power: 1, unit: 'Ω' }, { name: 'L', value: 80, err: 0.4, power: -1, unit: 'cm' }] }, 'Three measurements at once.', 'Add 2 × d%, R% and L%.'],
    ['Young modulus', 3, { part: 'Y = 4FL/(πd²x)', list: [{ name: 'F', value: 50, err: 0.5, power: 1, unit: 'N' }, { name: 'L', value: 200, err: 0.5, power: 1, unit: 'cm' }, { name: 'd', value: 0.4, err: 0.01, power: -2, unit: 'mm' }, { name: 'x', value: 1.5, err: 0.05, power: -1, unit: 'mm' }] }, 'Four instruments, one result. Which one ruins it?', 'The diameter alone gives 5%.'],
  ],
  make: (r, k) => [{ part: ['Z = A × B', 'Z = A/B²', 'Z = A B³/C'][k - 1], list: [{ name: 'A', value: r.int(4, 20) * 10, err: r.int(1, 3), power: 1, unit: 'g' }, { name: 'B', value: r.int(2, 9) * 10, err: r.pick([0.5, 1]), power: [1, -2, 3][k - 1], unit: 'mm' }, ...(k === 3 ? [{ name: 'C', value: r.int(3, 9) * 10, err: 1, power: -1, unit: 's' }] : [])] }, 'Find the largest percentage error of Z.', 'Percentage errors add, each times its power.'],
})

/* ------------------------------------------------------------------ Ring Drone */
export interface Ring { v: number; r: number; ask: 'a' | 'v' | 'T' }
export const ringA = (d: Ring, x: number) => (d.ask === 'a' ? x : d.ask === 'v' ? 0 : 4 * Math.PI ** 2 * d.r / x ** 2)
export const ringPath = (d: Ring, [x]: number[]) => (d.ask === 'a' ? d.v ** 2 / x : d.ask === 'v' ? x ** 2 / (d.v ** 2 / d.r) : d.v * x / (2 * Math.PI))
export const ring = lab<Ring>({
  id: 'ring', name: 'Ring Drone', topic: 'kinematics.uniform-circular-motion', tagline: 'Constant speed, and still accelerating: always towards the centre.', run: 'Fly the lap',
  goals: ['Calculate centripetal acceleration', 'Link speed, radius and period', 'Explain why constant speed is not constant velocity'],
  ideas: [['The direction changes', 'Velocity is an arrow. On a circle it turns all the time, and turning an arrow needs acceleration.'], ['Too little, too wide', 'If the inward acceleration is less than v²/r, the drone flies a wider circle.']],
  how: ['Read the speed and the radius of the ring.', 'Set the value that keeps the drone on the ring.', 'The drone flies the circle that your value really gives.'], formulas: [['a = v²/r', 'towards the centre'], ['v = 2πr/T', 'speed from the period'], ['a = ω²r', 'with ω = 2π/T']],
  given: (d) => [`Ring radius ${f(d.r)} m`, d.ask === 'v' ? `Inward acceleration ${f(d.v ** 2 / d.r)} m/s²` : `Speed ${f(d.v)} m/s`], dials: (d) => [d.ask === 'a' ? ['Inward acceleration', 'm/s²', 0.5, 120, 0.1, 5] : d.ask === 'v' ? ['Speed', 'm/s', 1, 60, 0.1, 5] : ['Time for one lap', 's', 0.5, 60, 0.05, 3]],
  answer: (d) => [d.ask === 'a' ? d.v ** 2 / d.r : d.ask === 'v' ? d.v : 2 * Math.PI * d.r / d.v], out: ringPath, want: (d) => d.r, say: ['Right on the ring', 'It turns too tightly', 'It drifts outside the ring'],
  lines: (d, m) => [`On the ring a = v²/r = ${f(d.v)}²/${f(d.r)} = ${f(d.v ** 2 / d.r)} m/s².`, d.ask === 'T' ? `One lap: T = 2π × ${f(d.r)}/${f(d.v)} = ${f(2 * Math.PI * d.r / d.v)} s.` : d.ask === 'v' ? `v = √(a r) = ${f(d.v)} m/s.` : 'The acceleration points to the centre at every moment.', `Your value gives a circle of ${f(ringPath(d, m), 1)} m.`],
  levels: [['First lap', 1, { v: 12, r: 16, ask: 'a' }, 'Set the inward acceleration that keeps the drone on the ring.', 'a = v²/r.'], ['How fast?', 1, { v: 15, r: 25, ask: 'v' }, 'The motors give a fixed inward acceleration. Find the speed.', 'v = √(a r).'], ['Against the clock', 2, { v: 14, r: 20, ask: 'T' }, 'How long does one lap take?', 'The path is 2πr long.'], ['Tight ring', 2, { v: 18, r: 7.5, ask: 'a' }, 'The same speed on a small ring needs a lot more.', 'Halving r doubles a.'], ['Race pace', 3, { v: 33, r: 40, ask: 'T' }, 'Set the lap time at racing speed.', 'T = 2πr/v.']],
  make: (r, k) => [{ v: r.int(8, 30), r: r.int(10, 40), ask: (['a', 'v', 'T'] as const)[k - 1] }, 'Keep the drone on the ring.', 'a = v²/r and v = 2πr/T.'],
})

/* ------------------------------------------------------------------ Dock Master */
export interface Dock { m: number; v: number; F: number; to: number; ask: 'time' | 'force'; t: number }
export const dockEnd = (d: Dock, [x]: number[]) => d.v - (d.ask === 'time' ? d.F * x : x * d.t) / d.m
export const dock = lab<Dock>({
  id: 'dock', name: 'Dock Master', topic: 'laws.newton-s-laws-and-momentum', tagline: 'In space nothing stops by itself. Take the momentum out, no more and no less.', run: 'Fire the thruster',
  goals: ['Calculate momentum and impulse', 'Use F t = Δp to change a speed', 'Say what happens without a net force'],
  ideas: [['It keeps going', 'Without a net force the velocity stays the same. The pod drifts for ever until something pushes it.'], ['Force times time', 'A small force for a long time changes the momentum as much as a large force for a short time.']],
  how: ['Work out the momentum the pod must lose.', 'Set the time or the force of the thruster.', 'Too little and it rams the dock. Too much and it flies away again.'], formulas: [['p = m v', 'momentum'], ['F t = m v₂ − m v₁', 'impulse'], ['F = m a', 'for constant mass']],
  given: (d) => [`Pod ${f(d.m)} kg`, `Moving at ${f(d.v)} m/s`, `Docking speed ${f(d.to)} m/s`, d.ask === 'time' ? `Thruster ${f(d.F)} N` : `Burn lasts ${f(d.t)} s`], dials: (d) => [d.ask === 'time' ? ['Burn time', 's', 0.5, 60, 0.1, 3] : ['Thruster force', 'N', 50, 6000, 10, 200]],
  answer: (d) => [d.ask === 'time' ? d.m * (d.v - d.to) / d.F : d.m * (d.v - d.to) / d.t], out: (d, m) => d.v - dockEnd(d, m), want: (d) => d.v - d.to, say: ['A soft click: docked', 'Too fast: it hits the dock', 'Too much: the pod turns back'],
  lines: (d, m) => [`Momentum to remove: ${f(d.m)} × (${f(d.v)} − ${f(d.to)}) = ${f(d.m * (d.v - d.to))} kg·m/s.`, d.ask === 'time' ? `t = Δp/F = ${f(d.m * (d.v - d.to) / d.F)} s. You burned ${f(m[0], 1)} s.` : `F = Δp/t = ${f(d.m * (d.v - d.to) / d.t, 0)} N. You set ${f(m[0], 0)} N.`, `The pod arrives at ${f(dockEnd(d, m))} m/s.`],
  levels: [['Full stop', 1, { m: 400, v: 6, F: 300, to: 0, ask: 'time', t: 0 }, 'Bring the pod to rest at the dock.', 'F t = m v.'], ['Gentle contact', 1, { m: 500, v: 8, F: 400, to: 0.5, ask: 'time', t: 0 }, 'The latch closes only at 0.5 m/s.', 'Only the difference of the speeds counts.'], ['Short burn', 2, { m: 600, v: 5, F: 0, to: 0, ask: 'force', t: 2.5 }, 'There is fuel for 2.5 s. How hard must it push?', 'F = m v/t.'], ['Heavy cargo', 2, { m: 1800, v: 4, F: 450, to: 0.4, ask: 'time', t: 0 }, 'Three times the mass, a slow approach.', 'Momentum, not speed, decides.'], ['Emergency', 3, { m: 1250, v: 11, F: 0, to: 0.6, ask: 'force', t: 3.2 }, 'It comes in far too fast.', 'Δp = 1250 × 10.4.']],
  make: (r, k) => { const ask = k === 2 ? 'force' : 'time'; return [{ m: r.int(3, 18) * 100, v: r.int(4, 11), F: r.int(6, 14) * 50, to: k === 1 ? 0 : 0.5, ask, t: r.int(3, 9) }, 'Dock the pod at the speed shown.', 'F t = m Δv.'] },
})

/* ------------------------------------------------------------------ Ramp Crew */
export interface Ramp { mu: number; m: number; angle: number; ask: 'angle' | 'up' | 'hold' }
const rampForce = (d: Ramp) => d.m * g * (Math.sin(d.angle * RAD) + (d.ask === 'up' ? 1 : -1) * d.mu * Math.cos(d.angle * RAD))
export const ramp = lab<Ramp>({
  id: 'ramp', name: 'Ramp Crew', topic: 'laws.friction', tagline: 'Tilt the ramp until friction has nothing left to give.', run: 'Let go',
  goals: ['Split the weight along and across a slope', 'Find the angle at which a body starts to slide', 'Add friction with the right direction'],
  ideas: [['Friction answers', 'Static friction is only as large as it has to be, up to the limit μN.'], ['The angle tells μ', 'Just before sliding, tan θ = μ. The mass cancels.'], ['Against the motion', 'If you push a crate up, friction points down the slope. If it would slip down, friction points up.']],
  how: ['Resolve the weight: mg sin θ along the ramp, mg cos θ into it.', 'Friction is at most μ times the normal force.', 'Set the angle or the force.'], formulas: [['tan θ = μ', 'the angle of repose'], ['F = mg(sin θ + μ cos θ)', 'to push up at constant speed'], ['F = mg(sin θ − μ cos θ)', 'the least force that stops it slipping']],
  given: (d) => [`μ = ${d.mu}`, `Crate ${f(d.m)} kg`, ...(d.ask === 'angle' ? [] : [`Ramp ${f(d.angle)}°`]), 'g = 9.8 m/s²'], dials: (d) => [d.ask === 'angle' ? ['Ramp angle', '°', 2, 60, 0.1, 5] : ['Force along the ramp', 'N', 0, 1500, 1, 20]],
  answer: (d) => [d.ask === 'angle' ? Math.atan(d.mu) / RAD : rampForce(d)], out: (_d, [x]) => x, want: (d) => (d.ask === 'angle' ? Math.atan(d.mu) / RAD : rampForce(d)), say: ['It just starts to move', 'Nothing moves the way you want', 'Too much: it shoots away'],
  lines: (d, [x]) => (d.ask === 'angle' ? [`Along the ramp: mg sin θ. Friction at most μ mg cos θ.`, `Equal when tan θ = ${d.mu}: θ = ${f(Math.atan(d.mu) / RAD, 1)}°. You set ${f(x, 1)}°.`] : [`mg sin θ = ${f(d.m * g * Math.sin(d.angle * RAD), 0)} N, μ mg cos θ = ${f(d.mu * d.m * g * Math.cos(d.angle * RAD), 0)} N.`, `${d.ask === 'up' ? 'Pushing up, friction adds' : 'Holding it, friction helps'}: F = ${f(rampForce(d), 0)} N. You set ${f(x, 0)} N.`]),
  levels: [['Just about to slip', 1, { mu: 0.4, m: 50, angle: 0, ask: 'angle' }, 'Tilt the ramp until the crate just begins to slide.', 'tan θ = μ.'], ['Rubber mat', 1, { mu: 0.75, m: 80, angle: 0, ask: 'angle' }, 'A rougher ramp and a heavier crate.', 'The mass does not matter.'], ['Up you go', 2, { mu: 0.3, m: 40, angle: 25, ask: 'up' }, 'Push the crate up at constant speed.', 'Friction now points down the ramp.'], ['Hold it', 2, { mu: 0.2, m: 60, angle: 35, ask: 'hold' }, 'Find the least force that stops the crate from slipping.', 'Friction helps you here.'], ['Loading bay', 3, { mu: 0.35, m: 120, angle: 30, ask: 'up' }, 'A heavy crate, a steep ramp.', 'F = mg(sin θ + μ cos θ).']],
  make: (r, k) => [{ mu: r.int(2, 6) / 10, m: r.int(3, 10) * 10, angle: r.int(32, 40), ask: (['angle', 'up', 'hold'] as const)[k - 1] }, ['Tilt the ramp until the crate just slides.', 'Push the crate up at constant speed.', 'Find the least force that holds the crate.'][k - 1], 'mg sin θ along the ramp, μ mg cos θ of friction.'],
})

/* ------------------------------------------------------------------ Buffer Stop */
export interface Buffer { m: number; v: number; x: number; mu: number }
export const bufferK = (d: Buffer) => (d.m * d.v ** 2 - 2 * d.mu * d.m * g * d.x) / d.x ** 2
export const bufferX = (d: Buffer, k: number) => { const b = d.mu * d.m * g; return (-b + Math.sqrt(b * b + k * d.m * d.v ** 2)) / k }
export const buffer = lab<Buffer>({
  id: 'buffer', name: 'Buffer Stop', topic: 'energy.work-energy-theorem', tagline: 'A runaway cart, one spring, and a painted line it must not pass.', run: 'Release the cart',
  goals: ['Set work done equal to the change of kinetic energy', 'Calculate the energy of a spring', 'Include friction as negative work'],
  ideas: [['Work changes kinetic energy', 'The total work on a body equals the change of its kinetic energy. No times or accelerations are needed.'], ['A spring pushes back harder and harder', 'Its force grows with x, so its work is ½kx², not kx².']],
  how: ['Find the kinetic energy of the cart.', 'The spring, and friction if there is any, must take all of it by the line.', 'Set the stiffness of the spring.'], formulas: [['W = ½mv₂² − ½mv₁²', 'work-energy theorem'], ['W = ½kx²', 'energy in a spring'], ['W = μmg x', 'energy lost to friction']],
  given: (d) => [`Cart ${f(d.m)} kg at ${f(d.v)} m/s`, `Stop within ${f(d.x)} m`, d.mu ? `Friction μ = ${d.mu}` : 'No friction'], dials: () => [['Spring constant', 'N/m', 100, 40000, 10, 500]], answer: (d) => [bufferK(d)], out: (d, [k]) => bufferX(d, k), want: (d) => d.x, tol: [0.015, 0.5], say: ['Stopped on the line', 'Too stiff: a hard knock before the line', 'Too soft: it runs past the line'],
  lines: (d, [k]) => [`Kinetic energy: ½ × ${f(d.m)} × ${f(d.v)}² = ${f(d.m * d.v ** 2 / 2, 0)} J.`, ...(d.mu ? [`Friction takes ${f(d.mu * d.m * g * d.x, 0)} J on the way.`] : []), `½ k × ${f(d.x)}² = ${f(bufferK(d) * d.x ** 2 / 2, 0)} J, so k = ${f(bufferK(d), 0)} N/m. Yours stops the cart after ${f(bufferX(d, k))} m.`],
  levels: [['Mine cart', 1, { m: 200, v: 4, x: 1, mu: 0 }, 'Choose the spring that stops the cart on the line.', '½mv² = ½kx².'], ['Twice as fast', 1, { m: 200, v: 8, x: 1.6, mu: 0 }, 'Twice the speed means four times the energy.', 'k = mv²/x².'], ['Rusty rails', 2, { m: 300, v: 5, x: 1.5, mu: 0.3 }, 'Friction helps over the last stretch.', 'Subtract μmgx from the kinetic energy.'], ['Short platform', 2, { m: 150, v: 6, x: 0.6, mu: 0 }, 'Little room to stop.', 'k grows with 1/x².'], ['Loaded train', 3, { m: 900, v: 5.5, x: 2.2, mu: 0.25 }, 'Heavy, fast, and some friction.', 'Energy first, then k.']],
  make: (r, k) => [{ m: r.int(10, 40) * 10, v: r.int(4, 8), x: r.int(10, 20) / 10, mu: k === 1 ? 0 : k === 2 ? 0.2 : 0.3 }, 'Stop the cart on the line.', '½mv² = ½kx² + μmgx.'],
})

/* ------------------------------------------------------------------ Rail Yard */
export interface Yard { m1: number; m2: number; u2: number; e: number; want: number }
export const yardAfter = (d: Yard, u: number): [number, number] => { const p = d.m1 * u + d.m2 * d.u2, M = d.m1 + d.m2; return [(p - d.m2 * d.e * (u - d.u2)) / M, (p + d.m1 * d.e * (u - d.u2)) / M] }
const yardU = (d: Yard) => (d.want * (d.m1 + d.m2) - d.m2 * d.u2 + d.m1 * d.e * d.u2) / (d.m1 * (1 + d.e))
export const yard = lab<Yard>({
  id: 'yard', name: 'Rail Yard', topic: 'energy.collisions', tagline: 'Shunt a wagon at exactly the right speed. Momentum always survives the bump.', run: 'Shunt',
  goals: ['Use momentum conservation in a collision', 'Tell elastic from inelastic collisions', 'Work with the coefficient of restitution'],
  ideas: [['Momentum always, energy sometimes', 'In every collision the total momentum stays. Kinetic energy stays only in an elastic one.'], ['Bounce has a number', 'e is the speed of separation over the speed of approach: 1 for elastic, 0 when they stick.']],
  how: ['Read the masses and how bouncy the buffers are.', 'Find the speed of wagon 1 that sends wagon 2 off at the speed wanted.', 'Set it and watch the shunt.'], formulas: [['m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂', 'momentum'], ['e = (v₂ − v₁)/(u₁ − u₂)', 'restitution'], ['v = (m₁u₁ + m₂u₂)/(m₁ + m₂)', 'when they couple']],
  given: (d) => [`Wagon 1: ${f(d.m1)} t`, `Wagon 2: ${f(d.m2)} t, ${d.u2 ? `moving at ${f(d.u2)} m/s` : 'at rest'}`, d.e ? `e = ${d.e}` : 'They couple', `Wagon 2 must leave at ${f(d.want)} m/s`], dials: () => [['Speed of wagon 1', 'm/s', 0.5, 50, 0.05, 1]], answer: (d) => [yardU(d)], out: (d, [u]) => yardAfter(d, u)[1], want: (d) => d.want, say: ['A clean shunt', 'Wagon 2 is too slow', 'Wagon 2 is too fast'],
  lines: (d, [u]) => [d.e ? `v₂ = [m₁u₁(1 + e) + m₂u₂ − e m₁u₂]/(m₁ + m₂).` : `They move together: v = (m₁u₁ + m₂u₂)/(m₁ + m₂).`, `For ${f(d.want)} m/s you need u₁ = ${f(yardU(d))} m/s. You set ${f(u)} m/s and got ${f(yardAfter(d, u)[1])} m/s.`, d.e === 1 ? 'Elastic: no kinetic energy is lost.' : `Kinetic energy lost: ${f(100 * (1 - (d.m1 * yardAfter(d, u)[0] ** 2 + d.m2 * yardAfter(d, u)[1] ** 2) / (d.m1 * u * u + d.m2 * d.u2 ** 2)), 0)}%. It became heat and sound.`],
  levels: [['Couple up', 1, { m1: 20, m2: 30, u2: 0, e: 0, want: 2 }, 'The wagons couple. Send the pair off at 2 m/s.', 'm₁u₁ = (m₁ + m₂)v.'], ['Perfect buffers', 1, { m1: 20, m2: 20, u2: 0, e: 1, want: 3 }, 'Equal masses, elastic buffers.', 'Equal masses swap their speeds.'], ['Heavy hits light', 2, { m1: 40, m2: 10, u2: 0, e: 1, want: 6 }, 'A heavy wagon hits a light one, elastically.', 'v₂ = 2m₁u₁/(m₁ + m₂).'], ['Tired buffers', 2, { m1: 30, m2: 20, u2: 0, e: 0.5, want: 4.5 }, 'Real buffers give back half the speed.', 'v₂ = m₁u₁(1 + e)/(m₁ + m₂).'], ['Catch it', 3, { m1: 25, m2: 35, u2: 1.5, e: 0.4, want: 4 }, 'Wagon 2 is already rolling away.', 'Use both equations.']],
  make: (r, k) => [{ m1: r.int(2, 8) * 5, m2: r.int(2, 8) * 5, u2: k === 3 ? 1 : 0, e: [0, 1, 0.5][k - 1], want: r.int(2, 5) }, 'Send wagon 2 off at the speed shown.', 'Momentum and restitution.'],
})
