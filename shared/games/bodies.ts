/** Rotation, gravitation and the properties of matter. */
import { lab } from './kit'
import { f } from './types'
const g = 9.8

/* ------------------------------------------------------------------ Crane Balance */
export interface Crane { loads: [mass: number, x: number][]; m: number; at: number }
const craneX = (d: Crane) => (d.at * (d.loads.reduce((s, [m]) => s + m, 0) + d.m) - d.loads.reduce((s, [m, x]) => s + m * x, 0)) / d.m
export const craneCentre = (d: Crane, x: number) => (d.loads.reduce((s, [m, a]) => s + m * a, 0) + d.m * x) / (d.loads.reduce((s, [m]) => s + m, 0) + d.m)
export const crane = lab<Crane>({
  id: 'crane', name: 'Crane Balance', topic: 'rotation.centre-of-mass', tagline: 'The whole crane hangs on one point. Put its centre of mass there.', run: 'Lift',
  goals: ['Calculate a centre of mass', 'Use signs for the two sides', 'Say when a body tips over'],
  ideas: [['A weighted average', 'The centre of mass is the mean position, where every mass counts in proportion.'], ['Balance on one point', 'A beam stays level when its centre of mass is right above the support.']],
  how: ['Read the masses and their places. Left of the tower is negative.', 'Find where the counterweight must hang.', 'Lift: if the centre is off, the beam tips.'], formulas: [['x = Σmx/Σm', 'centre of mass'], ['Σ m x = 0', 'when it lies at the origin']],
  given: (d) => [...d.loads.map(([m, x]) => `${f(m)} t at ${f(x)} m`), `Counterweight ${f(d.m)} t`, `Support at ${f(d.at)} m`], dials: () => [['Counterweight position', 'm', -20, 20, 0.05, 0]], answer: (d) => [craneX(d)],
  out: (d, [x]) => 20 + craneCentre(d, x) - d.at, want: () => 20, tol: [0.004, 0.1], say: ['Perfectly level', 'It tips to the left', 'It tips to the right'],
  lines: (d, [x]) => [`Σmx without the counterweight: ${f(d.loads.reduce((s, [m, a]) => s + m * a, 0))} t·m.`, `Needed: ${f(d.m)} x = ${f(d.m * craneX(d))}, so x = ${f(craneX(d))} m. You chose ${f(x)} m.`, `The centre of mass is now at ${f(craneCentre(d, x))} m. The support is at ${f(d.at)} m.`],
  levels: [['One load', 1, { loads: [[2, 9]], m: 6, at: 0 }, 'A load hangs on the right. Place the counterweight.', '2 × 9 = 6 × 3.'], ['Two loads', 1, { loads: [[3, 8], [1, -4]], m: 5, at: 0 }, 'One load helps, the other does not.', 'Add the moments with their signs.'], ['Heavy beam', 2, { loads: [[4, 5], [2, 10]], m: 8, at: 0 }, 'The beam itself is 4 t, with its centre 5 m to the right.', 'The beam counts as one mass at its centre.'], ['Off-centre support', 2, { loads: [[3, 7], [5, 1]], m: 6, at: 1 }, 'The support stands at 1 m, not at zero.', 'Measure from the support, or use the full formula.'], ['Building site', 3, { loads: [[2.5, 12], [4, 3], [1.5, -8]], m: 5, at: -0.5 }, 'Three masses and a shifted support.', 'x = [x̄ Σm − Σmx]/m.']],
  make: (r, k) => [{ loads: Array.from({ length: k }, (_, i) => [r.int(2, 6) / (i + 1), i === 1 ? -r.int(2, 5) : r.int(4, 9)] as [number, number]), m: r.int(5, 8), at: k === 3 ? r.pick([-1, 1]) : 0 }, 'Place the counterweight so that the beam stays level.', 'x = Σmx/Σm.'],
})

/* ------------------------------------------------------------------ Bridge Load */
export interface Span { L: number; W: number; load: number; want: number; side: 'right' | 'left' }
export const spanRight = (d: Span, x: number) => (d.W * d.L / 2 + d.load * x) / d.L
export const span = lab<Span>({
  id: 'span', name: 'Bridge Load', topic: 'rotation.torque-and-equilibrium', tagline: 'Two pillars share one truck. Park it so that neither carries too much.', run: 'Park the truck',
  goals: ['Calculate torques about a point', 'Use both conditions of equilibrium', 'Choose a clever pivot'],
  ideas: [['Two conditions', 'A body at rest needs zero net force and zero net torque, about any point.'], ['Choose the pivot well', 'Take torques about one pillar, and its unknown force drops out.']],
  how: ['Take torques about the left pillar.', 'The bridge weighs down at its middle, the truck where you park it.', 'Park so that the force on the marked pillar is right.'], formulas: [['τ = F d', 'force times its lever arm'], ['ΣF = 0, Στ = 0', 'equilibrium']],
  given: (d) => [`Bridge ${f(d.L)} m, ${f(d.W)} kN`, `Truck ${f(d.load)} kN`, `${d.side === 'right' ? 'Right' : 'Left'} pillar must carry ${f(d.want)} kN`], dials: (d) => [['Distance from the left pillar', 'm', 0, d.L, 0.05, 1]],
  answer: (d) => { const R = d.side === 'right' ? d.want : d.W + d.load - d.want; return [(R * d.L - d.W * d.L / 2) / d.load] }, out: (d, [x]) => (d.side === 'right' ? spanRight(d, x) : d.W + d.load - spanRight(d, x)), want: (d) => d.want, tol: [0.012, 0.3], say: ['The load is shared as ordered', 'That pillar carries too little', 'That pillar carries too much'],
  lines: (d, [x]) => { const R = spanRight(d, x); return [`About the left pillar: R × ${f(d.L)} = ${f(d.W)} × ${f(d.L / 2)} + ${f(d.load)} × ${f(x)}.`, `Right pillar ${f(R, 1)} kN, left pillar ${f(d.W + d.load - R, 1)} kN. Together ${f(d.W + d.load)} kN.`] },
  levels: [['Light bridge', 1, { L: 20, W: 0, load: 100, want: 40, side: 'right' }, 'The bridge itself weighs almost nothing.', 'R × 20 = 100 x.'], ['With its own weight', 1, { L: 20, W: 80, load: 120, want: 100, side: 'right' }, 'Now the bridge counts too, at its middle.', 'The bridge gives each pillar 40 kN.'], ['The left side', 2, { L: 30, W: 90, load: 150, want: 145, side: 'left' }, 'This time the left pillar has the limit.', 'Left + right = total weight.'], ['Heavy transport', 2, { L: 24, W: 160, load: 320, want: 300, side: 'right' }, 'A long transport.', 'R L = W L/2 + F x.'], ['Weak pillar', 3, { L: 36, W: 210, load: 275, want: 160, side: 'left' }, 'The left pillar is old.', 'Turn it into the right pillar first.']],
  make: (r, k) => { const L = r.int(4, 9) * 4, W = k === 1 ? 0 : r.int(6, 20) * 10, load = r.int(10, 30) * 10, side = k === 3 ? 'left' : 'right'; return [{ L, W, load, want: Math.round(W / 2 + load * r.int(25, 75) / 100), side }, 'Park the truck so that the pillar carries the load shown.', 'Torques about the left pillar.'] },
})

/* ------------------------------------------------------------------ Rolling Race */
export const ROLLERS = [['Ring', 1], ['Disc', 0.5], ['Hollow ball', 2 / 3], ['Solid ball', 0.4]] as const
export interface Race { a: number; b: number; L: number; angle: number }
/** Time to roll a distance down the slope without slipping. */
export const rollTime = (k: number, s: number, angle: number) => Math.sqrt(2 * s * (1 + k) / (g * Math.sin(angle * Math.PI / 180)))
const raceLead = (d: Race) => d.L * (1 - (1 + ROLLERS[d.b][1]) / (1 + ROLLERS[d.a][1]))
export const race = lab<Race>({
  id: 'race', name: 'Rolling Race', topic: 'rotation.moment-of-inertia', tagline: 'Same slope, same mass, different shape. Give the slow one a fair head start.', run: 'Open the gate',
  goals: ['Compare moments of inertia', 'Find the acceleration of a rolling body', 'Explain why mass and radius cancel'],
  ideas: [['Mass far from the axis is lazy', 'A ring has all its mass at the rim, so it is the hardest to spin up.'], ['Energy has to be shared', 'A rolling body puts part of its energy into spinning. The more it spins, the slower it moves.']],
  how: ['Compare I = k m r² for the two bodies.', 'The acceleration is g sin θ/(1 + k).', 'Give the slower one a head start so that both arrive together.'], formulas: [['a = g sin θ/(1 + k)', 'rolling without slipping'], ['I = m r² (ring), ½ m r² (disc)', ''], ['I = ⅖ m r² (ball), ⅔ m r² (hollow ball)', '']],
  given: (d) => [`Slow: ${ROLLERS[d.a][0].toLowerCase()}, k = ${f(ROLLERS[d.a][1])}`, `Fast: ${ROLLERS[d.b][0].toLowerCase()}, k = ${f(ROLLERS[d.b][1])}`, `Track ${f(d.L)} m at ${f(d.angle)}°`], dials: (d) => [['Head start', 'm', 0, d.L * 0.8, 0.01, 0]], answer: (d) => [raceLead(d)],
  out: (d, [x]) => rollTime(ROLLERS[d.a][1], Math.max(0.001, d.L - x), d.angle) / rollTime(ROLLERS[d.b][1], d.L, d.angle), want: () => 1, tol: [0.008, 0.06], say: ['A dead heat', 'The slow one wins: too much head start', 'The fast one wins: too little head start'],
  lines: (d, [x]) => { const [A, ka] = ROLLERS[d.a], [B, kb] = ROLLERS[d.b]; return [`Distances in the same time are as 1/(1 + k): ${f(1 / (1 + ka), 3)} for the ${A.toLowerCase()}, ${f(1 / (1 + kb), 3)} for the ${B.toLowerCase()}.`, `While the fast one rolls ${f(d.L)} m, the slow one rolls ${f(d.L - raceLead(d))} m. Head start ${f(raceLead(d))} m, you gave ${f(x)} m.`, 'The angle, the mass and the radius cancel.'] },
  levels: [['Ring against disc', 1, { a: 0, b: 1, L: 8, angle: 20 }, 'How much head start does the ring need?', '(1 + ½)/(1 + 1) = ¾.'], ['Disc against ball', 1, { a: 1, b: 3, L: 9, angle: 15 }, 'These two are close.', '1.4/1.5 of the way.'], ['Two balls', 2, { a: 2, b: 3, L: 10, angle: 25 }, 'They look the same. One is hollow.', 'k = ⅔ and k = ⅖.'], ['Ring against ball', 2, { a: 0, b: 3, L: 12, angle: 10 }, 'The slowest and the fastest.', '1.4/2.'], ['Photo finish', 3, { a: 2, b: 1, L: 15, angle: 30 }, 'A hollow ball and a disc on a long track.', '1.5 over 1.667.']],
  make: (r) => { const p = r.pick([[0, 1], [0, 2], [0, 3], [2, 1], [2, 3], [1, 3]] as const); return [{ a: p[0], b: p[1], L: r.int(6, 15), angle: r.int(10, 30) }, 'Give the slow body the head start that makes it a tie.', 'Distance in equal times goes as 1/(1 + k).'] },
})

/* ------------------------------------------------------------------ Ice Spin */
export interface Skate { I: number; m: number; r: number; w: number; want: number }
export const skateW = (d: Skate, r: number) => (d.I + 2 * d.m * d.r ** 2) * d.w / (d.I + 2 * d.m * r ** 2)
export const skate = lab<Skate>({
  id: 'skate', name: 'Ice Spin', topic: 'rotation.angular-momentum', tagline: 'Pull your arms in and the world spins faster. Nobody pushed.', run: 'Spin',
  goals: ['Use conservation of angular momentum', 'Calculate a moment of inertia from its parts', 'Explain where the extra energy comes from'],
  ideas: [['L stays', 'Without an outside torque the angular momentum Iω cannot change.'], ['Arms in, faster', 'Pulling mass towards the axis makes I smaller, so ω must grow. The muscles do the work.']],
  how: ['Find the angular momentum with the arms out.', 'Find the moment of inertia that gives the spin wanted.', 'Set how far out the weights are.'], formulas: [['L = I ω', 'angular momentum'], ['I₁ω₁ = I₂ω₂', 'when no torque acts'], ['I = I₀ + 2 m r²', 'body and two hand weights']],
  given: (d) => [`Body I₀ = ${f(d.I)} kg·m²`, `Two weights of ${f(d.m)} kg at ${f(d.r)} m`, `Spinning at ${f(d.w)} turns/s`, `Wanted ${f(d.want)} turns/s`], dials: () => [['Distance of the weights', 'm', 0.1, 1.2, 0.01, 1]], answer: (d) => [Math.sqrt(((d.I + 2 * d.m * d.r ** 2) * d.w / d.want - d.I) / (2 * d.m))], out: (d, [r]) => skateW(d, r), want: (d) => d.want, tol: [0.03, 0.6], say: ['A perfect pirouette', 'Too slow: pull in further', 'Too fast: let them out a little'],
  lines: (d, [r]) => [`L = (${f(d.I)} + 2 × ${f(d.m)} × ${f(d.r)}²) × ${f(d.w)} = ${f((d.I + 2 * d.m * d.r ** 2) * d.w)} (in kg·m²·turns/s).`, `I needed = ${f((d.I + 2 * d.m * d.r ** 2) * d.w / d.want)} kg·m². With the weights at ${f(r)} m you spin at ${f(skateW(d, r))} turns/s.`],
  levels: [['Pull in', 1, { I: 2, m: 3, r: 0.9, w: 0.8, want: 1.6 }, 'Double the spin.', 'Half the moment of inertia.'], ['Slow down', 1, { I: 2, m: 3, r: 0.3, w: 2, want: 1.2 }, 'Let the weights out to slow the spin.', 'I must grow.'], ['Heavy weights', 2, { I: 1.8, m: 5, r: 1, w: 0.7, want: 2.4 }, 'Large weights change a lot.', 'I₂ = I₁ω₁/ω₂.'], ['Finale', 2, { I: 1.2, m: 2, r: 1, w: 1.2, want: 3.2 }, 'The last figure needs 3.2 turns per second.', 'Subtract I₀ before you take the root.'], ['Judges are watching', 3, { I: 1.6, m: 4, r: 1.1, w: 0.9, want: 3.5 }, 'Small errors show at high speed.', 'r = √((I₂ − I₀)/2m).']],
  make: (r, k) => { const d = { I: r.int(12, 24) / 10, m: r.int(2, 5), r: r.int(8, 11) / 10, w: r.int(6, 12) / 10, want: 0 }; d.want = Number(skateW(d, r.int(20, 60) / 100).toFixed(k)); return [d, 'Set the weights for the spin wanted.', 'I₁ω₁ = I₂ω₂.'] },
})

/* ------------------------------------------------------------------ Deep and High */
const R = 6400
export interface Weigh { way: 'up' | 'down'; share: number }
export const gAt = (way: Weigh['way'], km: number) => (way === 'up' ? (R / (R + km)) ** 2 : 1 - km / R)
export const weigh = lab<Weigh>({
  id: 'weigh', name: 'Deep and High', topic: 'gravitation.variation-of-g', tagline: 'Weigh the same crate in a shaft and in the sky. It gets lighter both ways.', run: 'Take the lift',
  goals: ['Calculate g above and below the surface', 'Compare the two laws', 'Explain why g is zero at the centre'],
  ideas: [['Up: the inverse square', 'Above the ground, g falls with the square of the distance from the centre of the Earth, not from the ground.'], ['Down: a straight line', 'Below the ground only the mass deeper than you pulls. In a uniform Earth, g falls evenly to zero at the centre.']],
  how: ['Read how much of its weight the crate should have.', 'Find the height or the depth.', 'The scales in the lift show the weight.'], formulas: [['g(h) = g R²/(R + h)²', 'above'], ['g(d) = g (1 − d/R)', 'below, uniform Earth'], ['g(h) ≈ g (1 − 2h/R)', 'for small heights']],
  given: (d) => [`Scales must show ${f(d.share * 100, 1)}%`, 'R = 6400 km', d.way === 'up' ? 'The lift goes up' : 'The shaft goes down'], dials: (d) => [[d.way === 'up' ? 'Height' : 'Depth', 'km', 0, d.way === 'up' ? 20000 : 6400, 5, 0]], answer: (d) => [d.way === 'up' ? R * (1 / Math.sqrt(d.share) - 1) : R * (1 - d.share)], out: (d, [x]) => gAt(d.way, x), want: (d) => d.share, tol: [0.008, 0.15], say: ['The scales agree', 'Too light: too far', 'Too heavy: not far enough'],
  lines: (d, [x]) => (d.way === 'up' ? [`R²/(R + h)² = ${f(d.share, 3)}, so R + h = ${f(R / Math.sqrt(d.share), 0)} km.`, `h = ${f(R * (1 / Math.sqrt(d.share) - 1), 0)} km. At ${f(x, 0)} km the crate has ${f(gAt('up', x) * 100, 1)}% of its weight.`] : [`1 − d/R = ${f(d.share, 3)}.`, `d = ${f(R * (1 - d.share), 0)} km. At ${f(x, 0)} km the crate has ${f(gAt('down', x) * 100, 1)}% of its weight.`]),
  levels: [['A quarter less', 1, { way: 'down', share: 0.75 }, 'Go down until the crate weighs three quarters.', '1 − d/R = 0.75.'], ['A quarter left', 1, { way: 'up', share: 0.25 }, 'Go up until only a quarter is left.', 'Twice the distance from the centre.'], ['Space station', 2, { way: 'up', share: 0.885 }, 'At the height of a space station g is still 88.5%.', '(R + h) = R/√0.885.'], ['Deep mine', 2, { way: 'down', share: 0.9 }, 'Even a tenth less needs a shaft far deeper than any mine.', 'd = 0.1 R.'], ['A tenth', 3, { way: 'up', share: 0.1 }, 'Only a tenth of the weight.', '√10 = 3.162.']],
  make: (r, k) => [{ way: k === 1 ? 'down' : 'up', share: r.int(k === 3 ? 10 : 30, 90) / 100 }, 'Take the lift to where the scales show this.', 'Below: 1 − d/R. Above: R²/(R + h)².'],
})

/* ------------------------------------------------------------------ Planet Clock */
export interface Kepler { a1: number; T1: number; T: number; ask: 'a' | 'T'; a: number; names: [string, string] }
export const kepler = lab<Kepler>({
  id: 'kepler', name: 'Planet Clock', topic: 'gravitation.kepler-s-laws', tagline: 'Build a solar system in which every planet comes round on time.', run: 'Run the years',
  goals: ['Use T² ∝ a³', 'Move between period and distance', 'Explain why outer planets are slow'],
  ideas: [['The harmonic law', 'The square of the period grows with the cube of the distance. Four times as far takes eight times as long.'], ['Equal areas', 'A planet sweeps equal areas in equal times, so it is fastest when nearest to the star.']],
  how: ['One planet is known. Use it as your ruler.', 'Set the distance or the period of the other.', 'After one round of the outer planet, both must stand at their marks.'], formulas: [['T₁²/a₁³ = T₂²/a₂³', 'for the same star'], ['T² = 4π²a³/(GM)', 'with the mass of the star']],
  given: (d) => [`${d.names[0]}: a = ${f(d.a1)} AU, T = ${f(d.T1)} y`, d.ask === 'a' ? `${d.names[1]}: T = ${f(d.T, 2)} y` : `${d.names[1]}: a = ${f(d.a, 2)} AU`], dials: (d) => [d.ask === 'a' ? ['Orbit radius', 'AU', 0.2, 30, 0.01, 1] : ['Period', 'years', 0.1, 120, 0.05, 1]],
  answer: (d) => [d.ask === 'a' ? d.a1 * (d.T / d.T1) ** (2 / 3) : d.T1 * (d.a / d.a1) ** 1.5], out: (_d, [x]) => x, want: (d) => (d.ask === 'a' ? d.a1 * (d.T / d.T1) ** (2 / 3) : d.T1 * (d.a / d.a1) ** 1.5), say: ['Right on time', 'It comes round too early', 'It comes round too late'],
  lines: (d, [x]) => (d.ask === 'a' ? [`a₂ = a₁ (T₂/T₁)^⅔ = ${f(d.a1)} × ${f(d.T / d.T1)}^⅔.`, `= ${f(d.a1 * (d.T / d.T1) ** (2 / 3))} AU. You set ${f(x)} AU.`] : [`T₂ = T₁ (a₂/a₁)^1.5 = ${f(d.T1)} × ${f(d.a / d.a1)}^1.5.`, `= ${f(d.T1 * (d.a / d.a1) ** 1.5)} y. You set ${f(x)} y.`]),
  levels: [['Four times as far', 1, { a1: 1, T1: 1, T: 0, ask: 'T', a: 4, names: ['Home', 'Atlas'] }, 'Atlas is four times as far out. How long is its year?', '4³ = 64 = 8².'], ['A 27-year orbit', 1, { a1: 1, T1: 1, T: 27, ask: 'a', a: 0, names: ['Home', 'Boreas'] }, 'Place Boreas so that its year takes 27 of ours.', '27² = 729 = 9³.'], ['Inner planet', 2, { a1: 1, T1: 1, T: 0.24, ask: 'a', a: 0, names: ['Home', 'Cinder'] }, 'Cinder races round in 0.24 years.', '0.24^⅔.'], ['Another star', 2, { a1: 0.5, T1: 0.6, T: 0, ask: 'T', a: 2.2, names: ['Dune', 'Echo'] }, 'This star has another mass, so use Dune as your ruler.', '(2.2/0.5)^1.5 × 0.6.'], ['The giant', 3, { a1: 1.4, T1: 1.1, T: 19.5, ask: 'a', a: 0, names: ['Fern', 'Goliath'] }, 'Find the orbit of the giant.', '(19.5/1.1)^⅔ × 1.4.']],
  make: (r, k) => { const a1 = k === 1 ? 1 : r.int(5, 20) / 10, T1 = k === 1 ? 1 : r.int(5, 30) / 10; return [{ a1, T1, T: Math.round(T1 * r.int(3, 20) * 10) / 10, a: Math.round(a1 * r.int(2, 8) * 10) / 10, ask: k === 3 || r.int(0, 1) ? 'a' : 'T', names: ['Home', 'New planet'] }, 'Set the missing value.', 'T² ∝ a³.'] },
})

/* ------------------------------------------------------------------ Hanging Platform */
export const WIRES = { steel: 200, copper: 120, aluminium: 70 } as const
export interface Wire { metal: keyof typeof WIRES; F: number; L: number; dl: number; n: number }
/** Stretch in millimetres for a wire of `mm` millimetres diameter. */
export const wireStretch = (d: Wire, mm: number) => d.F / d.n * d.L / (Math.PI * (mm / 2) ** 2 * 1e-6 * WIRES[d.metal] * 1e9) * 1000
export const wire = lab<Wire>({
  id: 'wire', name: 'Hanging Platform', topic: 'matter.elasticity', tagline: 'Every wire stretches. Choose one that stretches just as much as allowed.', run: 'Load the platform',
  goals: ['Calculate stress and strain', 'Use Young’s modulus', 'See why the diameter counts twice'],
  ideas: [['Stress and strain', 'Stress is force per area. Strain is the change of length per length. In the elastic range they are proportional.'], ['Twice as thick, a quarter of the stretch', 'The area grows with the square of the diameter.']],
  how: ['Share the load between the wires.', 'Find the area that gives the stretch allowed, then the diameter.', 'A thicker wire than needed is a waste.'], formulas: [['Y = (F/A)/(ΔL/L)', 'Young’s modulus'], ['ΔL = F L/(A Y)', 'stretch of a wire'], ['A = πd²/4', 'cross-section']],
  given: (d) => [`Load ${f(d.F)} N on ${d.n} wire${d.n > 1 ? 's' : ''}`, `${d.metal[0].toUpperCase()}${d.metal.slice(1)}, Y = ${WIRES[d.metal]} GPa`, `Length ${f(d.L)} m`, `Stretch ${f(d.dl)} mm`], dials: () => [['Wire diameter', 'mm', 0.3, 20, 0.01, 1]], answer: (d) => [2 * Math.sqrt(d.F / d.n * d.L / (Math.PI * 1e-6 * WIRES[d.metal] * 1e9 * d.dl / 1000))], out: (d, [x]) => wireStretch(d, x), want: (d) => d.dl, tol: [0.03, 0.8], say: ['The platform hangs at the mark', 'Too thick: it hardly moves, and costs more', 'Too thin: it sags below the mark'],
  lines: (d, [x]) => { const A = d.F / d.n * d.L / (WIRES[d.metal] * 1e9 * d.dl / 1000) * 1e6; return [`A = F L/(Y ΔL) = ${f(d.F / d.n)} × ${f(d.L)}/(${WIRES[d.metal]} × 10⁹ × ${f(d.dl)} × 10⁻³) = ${f(A)} mm².`, `d = √(4A/π) = ${f(2 * Math.sqrt(A / Math.PI))} mm. Your ${f(x)} mm stretches ${f(wireStretch(d, x))} mm.`] },
  levels: [['Steel wire', 1, { metal: 'steel', F: 1000, L: 4, dl: 5, n: 1 }, 'One steel wire carries the platform.', 'A = 4 mm².'], ['Copper wire', 1, { metal: 'copper', F: 600, L: 3, dl: 4, n: 1 }, 'Copper stretches more easily.', 'A = F L/(Y ΔL).'], ['Four wires', 2, { metal: 'steel', F: 8000, L: 6, dl: 3, n: 4 }, 'Four wires share the load.', 'Each carries 2000 N.'], ['Aluminium', 2, { metal: 'aluminium', F: 1500, L: 5, dl: 2.5, n: 2 }, 'Light and soft.', 'Find A first, then d.'], ['Window cleaners', 3, { metal: 'steel', F: 4500, L: 42, dl: 12, n: 2 }, 'Very long wires.', 'The stretch grows with the length.']],
  make: (r, k) => [{ metal: r.pick(['steel', 'copper', 'aluminium'] as const), F: r.int(5, 30) * 100, L: r.int(2, 9), dl: r.int(2, 8), n: k === 1 ? 1 : r.pick([2, 4]) }, 'Choose the wire that stretches as much as allowed.', 'A = F L/(Y ΔL), d = √(4A/π).'],
})

/* ------------------------------------------------------------------ Venturi */
export interface Venturi { d1: number; v1: number; dp: number; rho: number }
const venturiV = (d: Venturi) => Math.sqrt(d.v1 ** 2 + 2 * d.dp * 1000 / d.rho)
export const venturiDrop = (d: Venturi, x: number) => d.rho / 2 * (((d.d1 / x) ** 2 * d.v1) ** 2 - d.v1 ** 2) / 1000
export const venturi = lab<Venturi>({
  id: 'venturi', name: 'Venturi Tuner', topic: 'matter.pressure-and-bernoulli-s-principle', tagline: 'Squeeze the pipe and the water speeds up while its pressure falls.', run: 'Open the valve',
  goals: ['Use the equation of continuity', 'Use Bernoulli’s equation in a level pipe', 'Explain why fast flow has low pressure'],
  ideas: [['What goes in comes out', 'Water cannot pile up. In a narrow part it must flow faster: A₁v₁ = A₂v₂.'], ['Speed costs pressure', 'To speed up, the water needs a push from behind. So the pressure in front, in the throat, is lower.']],
  how: ['Use Bernoulli to find the speed in the throat.', 'Use continuity to find its diameter.', 'The two water columns show the pressures.'], formulas: [['A₁v₁ = A₂v₂', 'continuity'], ['p₁ + ½ρv₁² = p₂ + ½ρv₂²', 'Bernoulli, level pipe']],
  given: (d) => [`Pipe ${f(d.d1)} cm wide`, `Water at ${f(d.v1)} m/s`, `Pressure drop wanted ${f(d.dp)} kPa`], dials: (d) => [['Throat diameter', 'cm', Math.round(d.d1 * 3) / 10, d.d1, 0.01, d.d1]], answer: (d) => [d.d1 * Math.sqrt(d.v1 / venturiV(d))], out: (d, [x]) => venturiDrop(d, x), want: (d) => d.dp, tol: [0.03, 0.9], say: ['The gauge is on the mark', 'Too wide: the pressure hardly falls', 'Too narrow: the pressure falls too far'],
  lines: (d, [x]) => [`v₂² = v₁² + 2Δp/ρ = ${f(d.v1 ** 2)} + ${f(2 * d.dp)}, so v₂ = ${f(venturiV(d))} m/s.`, `d₂ = d₁ √(v₁/v₂) = ${f(d.d1 * Math.sqrt(d.v1 / venturiV(d)))} cm. Your ${f(x)} cm gives a drop of ${f(venturiDrop(d, x), 1)} kPa.`],
  levels: [['First squeeze', 1, { d1: 10, v1: 1, dp: 7.5, rho: 1000 }, 'Make the pressure fall by 7.5 kPa.', 'v₂ = 4 m/s.'], ['Faster water', 1, { d1: 8, v1: 2, dp: 6, rho: 1000 }, 'The same trick with faster water.', 'v₂² = 4 + 12.'], ['Strong suction', 2, { d1: 12, v1: 1.5, dp: 30, rho: 1000 }, 'A pump needs a strong drop.', 'v₂² = v₁² + 60.'], ['Garden sprayer', 2, { d1: 2, v1: 3, dp: 40, rho: 1000 }, 'A thin hose.', 'Diameters go with the root of the speeds.'], ['Water jet pump', 3, { d1: 5, v1: 2.4, dp: 85, rho: 1000 }, 'Almost enough to suck in air.', 'v₂ is about 13 m/s.']],
  make: (r) => [{ d1: r.int(4, 15), v1: r.int(10, 30) / 10, dp: r.int(5, 60), rho: 1000 }, 'Choose the throat for this pressure drop.', 'Bernoulli first, continuity second.'],
})

/* ------------------------------------------------------------------ Syrup Drop */
export const SYRUPS = { glycerine: [1.4, 1260], honey: [6, 1400], oil: [0.25, 900] } as const
export interface Bead { liquid: keyof typeof SYRUPS; rho: number; name: string; v: number }
/** Terminal speed in cm/s of a bead with a radius in millimetres. */
export const beadSpeed = (d: Bead, mm: number) => 2 / 9 * (mm / 1000) ** 2 * (d.rho - SYRUPS[d.liquid][1]) * g / SYRUPS[d.liquid][0] * 100
export const bead = lab<Bead>({
  id: 'bead', name: 'Syrup Drop', topic: 'matter.viscosity-and-surface-tension', tagline: 'Drop a bead into honey. After a moment it sinks at one steady speed.', run: 'Drop the bead',
  goals: ['Balance weight, buoyancy and viscous drag', 'Use the terminal speed of a small sphere', 'See how strongly the radius counts'],
  ideas: [['Three forces', 'Weight pulls down. Buoyancy and viscous drag push up. When they balance, the speed stays.'], ['The radius counts twice', 'Weight grows with r³ but drag only with r, so the terminal speed grows with r².']],
  how: ['Read the liquid and the speed the bead must have.', 'Find its radius.', 'Two marks on the tube time the fall.'], formulas: [['F = 6πηrv', 'Stokes’ drag'], ['v = 2r²(ρ − σ)g/(9η)', 'terminal speed']],
  given: (d) => [`${d.name} bead, ρ = ${f(d.rho)} kg/m³`, `${d.liquid[0].toUpperCase()}${d.liquid.slice(1)}: η = ${SYRUPS[d.liquid][0]} Pa·s, σ = ${SYRUPS[d.liquid][1]} kg/m³`, `Speed wanted ${f(d.v)} cm/s`], dials: () => [['Bead radius', 'mm', 0.2, 12, 0.02, 1]], answer: (d) => [Math.sqrt(d.v / beadSpeed(d, 1))], out: (d, [r]) => beadSpeed(d, r), want: (d) => d.v, tol: [0.04, 0.8], say: ['It passes both marks on time', 'Too small: it creeps', 'Too large: it plunges'],
  lines: (d, [r]) => [`r² = 9ηv/(2(ρ − σ)g) with ρ − σ = ${f(d.rho - SYRUPS[d.liquid][1])} kg/m³.`, `r = ${f(Math.sqrt(d.v / beadSpeed(d, 1)))} mm. Your ${f(r)} mm bead sinks at ${f(beadSpeed(d, r))} cm/s.`],
  levels: [['Steel in glycerine', 1, { liquid: 'glycerine', rho: 7800, name: 'Steel', v: 4 }, 'Find the bead that sinks at 4 cm/s.', 'v = 2r²(ρ − σ)g/(9η).'], ['Glass in oil', 1, { liquid: 'oil', rho: 2500, name: 'Glass', v: 5 }, 'A light bead in thin oil.', 'ρ − σ = 1600 kg/m³.'], ['Honey', 2, { liquid: 'honey', rho: 7800, name: 'Steel', v: 3 }, 'Honey is far more viscous.', 'η is 6 Pa·s.'], ['Aluminium', 2, { liquid: 'glycerine', rho: 2700, name: 'Aluminium', v: 2 }, 'The buoyancy matters more here.', 'ρ − σ = 1440 kg/m³.'], ['Lead in honey', 3, { liquid: 'honey', rho: 11300, name: 'Lead', v: 12 }, 'A fast fall in a slow liquid.', 'r grows only with √v.']],
  make: (r) => { const [name, rho] = r.pick([['Steel', 7800], ['Glass', 2500], ['Lead', 11300], ['Aluminium', 2700]] as const); return [{ liquid: r.pick(['glycerine', 'honey', 'oil'] as const), rho, name, v: r.int(10, 60) / 10 }, 'Choose the bead that sinks at this speed.', 'r² = 9ηv/(2(ρ − σ)g).'] },
})

/* ------------------------------------------------------------------ Perfect Bath */
export interface Bath { m: number; T: number; what: 'ice' | 'hot' | 'steam'; want: number; at: number }
/** Joules given or taken by one kilogram of what is added, on its way to the final temperature. */
const perKg = (d: Bath) => (d.what === 'ice' ? 336 + 4.2 * d.want - 2.1 * d.at : d.what === 'steam' ? 2260 + 4.2 * (100 - d.want) : 4.2 * (d.at - d.want))
export const bathEnd = (d: Bath, x: number) => {
  if (d.what === 'hot') return (d.m * d.T + x * d.at) / (d.m + x)
  if (d.what === 'steam') return Math.min(100, (4.2 * d.m * d.T + x * (2260 + 420)) / (4.2 * (d.m + x)))
  return Math.max(0, (4.2 * d.m * d.T - x * (336 - 2.1 * d.at)) / (4.2 * (d.m + x)))
}
export const bath = lab<Bath>({
  id: 'bath', name: 'Perfect Bath', topic: 'matter.heat-and-calorimetry', tagline: 'Heat lost is heat gained. Hit the temperature on the first try.', run: 'Pour it in',
  goals: ['Balance heat lost and heat gained', 'Include latent heat when something melts or condenses', 'Explain why ice cools better than cold water'],
  ideas: [['Nothing gets lost', 'In an insulated tub the heat one part gives is the heat the other part takes.'], ['Melting costs extra', 'Ice takes 336 kJ per kilogram just to melt, without getting any warmer.']],
  how: ['Read what is in the tub and what you may add.', 'Write heat lost = heat gained at the final temperature.', 'Set the mass to add.'], formulas: [['Q = m c ΔT', 'c = 4.2 kJ/(kg·K) for water'], ['Q = m L', 'L = 336 kJ/kg to melt, 2260 kJ/kg to boil'], ['c(ice) = 2.1 kJ/(kg·K)', '']],
  given: (d) => [`Tub: ${f(d.m)} kg of water at ${f(d.T)} °C`, d.what === 'ice' ? `Add ice at ${f(d.at)} °C` : d.what === 'steam' ? 'Add steam at 100 °C' : `Add water at ${f(d.at)} °C`, `Wanted ${f(d.want)} °C`], dials: () => [['Mass to add', 'kg', 0, 80, 0.01, 0]], answer: (d) => [4.2 * d.m * Math.abs(d.T - d.want) / perKg(d)], out: (d, [x]) => bathEnd(d, x) - d.T, want: (d) => d.want - d.T, tol: [0.03, 0.8], say: ['Just right', 'Not enough: the temperature has hardly changed', 'Too much of a good thing'],
  lines: (d, [x]) => [`The tub ${d.want < d.T ? 'gives' : 'takes'} ${f(d.m)} × 4.2 × ${f(Math.abs(d.T - d.want))} = ${f(4.2 * d.m * Math.abs(d.T - d.want), 0)} kJ.`, `Each kilogram added ${d.want < d.T ? 'takes' : 'gives'} ${f(perKg(d), 0)} kJ${d.what === 'ice' ? ', mostly for melting' : d.what === 'steam' ? ', mostly by condensing' : ''}.`, `So m = ${f(4.2 * d.m * Math.abs(d.T - d.want) / perKg(d))} kg. With ${f(x)} kg you reach ${f(bathEnd(d, x), 1)} °C.`],
  levels: [['Too cold', 1, { m: 60, T: 25, what: 'hot', want: 37, at: 85 }, 'Add hot water until the bath has 37 °C.', '60 × 12 = m × 48.'], ['Ice cubes', 1, { m: 2, T: 30, what: 'ice', want: 10, at: 0 }, 'Cool a jug to 10 °C with ice at 0 °C.', 'The ice melts, then warms to 10 °C.'], ['Frozen hard', 2, { m: 5, T: 28, what: 'ice', want: 5, at: -10 }, 'This ice is at −10 °C and has to warm up first.', 'Three steps for the ice.'], ['Steam heater', 2, { m: 40, T: 20, what: 'steam', want: 45, at: 100 }, 'Steam gives its latent heat first.', '2260 + 4.2 × 55 per kilogram.'], ['Ice bath', 3, { m: 80, T: 35, what: 'ice', want: 12, at: -6 }, 'An ice bath for a whole team.', 'Heat lost by the water = heat gained by the ice.']],
  make: (r, k) => { const what = (['hot', 'ice', 'steam'] as const)[k - 1], T = what === 'ice' ? r.int(24, 40) : r.int(12, 25); return [{ m: r.int(5, 40), T, what, want: what === 'ice' ? r.int(5, 15) : r.int(32, 42), at: what === 'hot' ? r.int(60, 95) : what === 'ice' ? -r.int(0, 10) : 100 }, 'Reach the temperature wanted.', 'Heat lost = heat gained.'] },
})

/* ------------------------------------------------------------------ Cabin Wall */
export const STUFF = { wool: 0.04, wood: 0.12, brick: 0.7 } as const
export interface Wall { area: number; dT: number; P: number; stuff: keyof typeof STUFF; base: { name: string; k: number; d: number } | null }
const wallR = (d: Wall) => (d.base ? d.base.d / 100 / d.base.k : 0)
export const wallFlow = (d: Wall, cm: number) => d.area * d.dT / (wallR(d) + cm / 100 / STUFF[d.stuff])
export const wall = lab<Wall>({
  id: 'wall', name: 'Cabin Wall', topic: 'matter.heat-transfer', tagline: 'Keep the hut warm with one small stove and the right wall.', run: 'Light the stove',
  goals: ['Calculate the heat that flows through a wall', 'Add thermal resistances in series', 'Name conduction, convection and radiation'],
  ideas: [['Heat runs downhill', 'The flow grows with the area and the temperature difference, and falls with the thickness.'], ['Layers add up', 'Layers one behind the other add their resistances d/k, just like resistors in series.']],
  how: ['Read the power of the stove: that much may leak out.', 'Find the resistance the wall needs.', 'Set the thickness of the layer.'], formulas: [['P = k A ΔT/d', 'one layer'], ['P = A ΔT/(d₁/k₁ + d₂/k₂)', 'two layers']],
  given: (d) => [`Stove ${f(d.P)} W`, `Walls ${f(d.area)} m²`, `ΔT = ${f(d.dT)} K`, `${d.stuff[0].toUpperCase()}${d.stuff.slice(1)}: k = ${STUFF[d.stuff]} W/(m·K)`, ...(d.base ? [`Already there: ${f(d.base.d)} cm of ${d.base.name}, k = ${d.base.k}`] : [])], dials: (d) => [[`Thickness of ${d.stuff}`, 'cm', 0.5, 80, 0.1, 1]], answer: (d) => [(d.area * d.dT / d.P - wallR(d)) * STUFF[d.stuff] * 100], out: (d, [x]) => wallFlow(d, x), want: (d) => d.P, tol: [0.03, 0.7], say: ['Warm, with nothing wasted', 'Thicker than needed: the hut overheats', 'Too thin: the hut cools down'],
  lines: (d, [x]) => [`Resistance needed: A ΔT/P = ${f(d.area * d.dT / d.P, 3)} m²K/W${d.base ? `, of which the ${d.base.name} gives ${f(wallR(d), 3)}` : ''}.`, `d = R k = ${f((d.area * d.dT / d.P - wallR(d)) * STUFF[d.stuff] * 100, 1)} cm. Your ${f(x, 1)} cm lets ${f(wallFlow(d, x), 0)} W out.`],
  levels: [['Log cabin', 1, { area: 50, dT: 20, P: 1000, stuff: 'wood', base: null }, 'How thick must the wooden walls be?', 'd = k A ΔT/P.'], ['Mineral wool', 1, { area: 60, dT: 25, P: 600, stuff: 'wool', base: null }, 'The same warmth with a much thinner layer.', 'k is only 0.04.'], ['Wool on wood', 2, { area: 60, dT: 30, P: 720, stuff: 'wool', base: { name: 'wood', k: 0.12, d: 6 } }, 'The hut has thin wooden walls already. Add wool.', 'The wood gives 0.5 m²K/W.'], ['Old brick house', 2, { area: 90, dT: 25, P: 1500, stuff: 'wool', base: { name: 'brick', k: 0.7, d: 24 } }, 'Bricks alone insulate badly.', 'Add the two resistances.'], ['Polar station', 3, { area: 75, dT: 58, P: 900, stuff: 'wool', base: { name: 'wood', k: 0.12, d: 4 } }, 'It is −38 °C outside.', 'R = 75 × 58/900.']],
  make: (r, k) => [{ area: r.int(4, 10) * 10, dT: r.int(15, 40), P: r.int(5, 12) * 100, stuff: k === 1 ? 'wood' : 'wool', base: k === 3 ? { name: 'wood', k: 0.12, d: r.int(2, 5) } : null }, 'Set the thickness so that the stove just keeps up.', 'R = A ΔT/P, d = R k.'],
})
