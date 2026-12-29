import { f, fixed, game, near, RAD, step, verdict, type Difficulty, type Level } from './types'
const G = 9.8

/* ------------------------------------------------------------------ Loop Master: energy and vertical circles */
/** `press` is how hard the seat must push at the top, in weights. `loss` is the share of the drop lost to friction. */
export interface Loop { R: number; v0: number; loss: number; press: number }
export const loopHeight = (d: Loop) => (2 * d.R + (1 + d.press) * d.R / 2) / (1 - d.loss) - d.v0 ** 2 / (2 * G)
/** Speed squared of the cart at height y after it was let go at height h. */
export const loopSpeed2 = (d: Loop, h: number, y: number) => 2 * G * ((h + d.v0 ** 2 / (2 * G)) * (1 - d.loss) - y)
const loopLevel = (id: string, title: string, difficulty: Difficulty, data: Loop, brief: string, hint: string): Level<Loop> => ({
  id, title, difficulty, data, brief, hint, solution: [step(Math.ceil(loopHeight(data) * 10 - 1e-6) / 10, 0.1)],
  given: [`Loop radius ${f(data.R)} m`, data.v0 ? `Pushed off at ${f(data.v0)} m/s` : 'Let go from rest', data.loss ? `${f(data.loss * 100)}% of the energy is lost before the top` : 'No friction', ...(data.press ? [`Seat must push with ${f(data.press)} mg at the top`] : [])],
})
export const loop = game<Loop>({
  id: 'loop', name: 'Loop Master', topic: 'energy.conservation-of-energy-and-vertical-circles', tagline: 'Start too low and the cart leaves the rails. Start too high and you waste a tower.', run: 'Release the cart',
  goals: ['Turn height into speed with energy conservation', 'Find the least speed at the top of a vertical circle', 'Allow for a push at the start and for losses'],
  ideas: [
    { title: 'Gravity alone can hold the circle', text: 'At the top, gravity already points to the centre. The cart stays on if it needs at least that much force: v² ≥ gR.' },
    { title: 'Height is stored speed', text: 'Every metre the cart drops turns the same amount of potential energy into kinetic energy, whatever the shape of the track.' },
    { title: 'Mass does not matter', text: 'Both the energy and the force needed grow in step with the mass, so it cancels.' },
  ],
  how: ['Find the speed the cart needs at the top of the loop.', 'Work back to the starting height with energy conservation.', 'Set the tower and let go.', 'Extra height costs points: build no more than you need.'],
  formulas: [['v² (top) = gR', 'least speed at the top, when the seat does not push'], ['N + mg = mv²/R', 'forces at the top'], ['mgh = mg(2R) + ½mv²', 'energy from the start to the top']],
  levels: [
    loopLevel('loop-1', 'Just enough', 1, { R: 10, v0: 0, loss: 0, press: 0 }, 'Find the lowest starting height that still carries the cart round the loop.', 'v² = gR at the top, and the top is 2R high.'),
    loopLevel('loop-2', 'A running start', 1, { R: 12, v0: 14, loss: 0, press: 0 }, 'A launcher pushes the cart off at 14 m/s. How high must it start now?', 'The push is worth v₀²/2g metres of height.'),
    loopLevel('loop-3', 'Firm in the seat', 2, { R: 8, v0: 0, loss: 0, press: 1 }, 'Riders must not hang loose. At the top the seat has to push with their full weight.', 'N + mg = mv²/R with N = mg.'),
    loopLevel('loop-4', 'Rusty rails', 2, { R: 10, v0: 0, loss: 0.2, press: 0 }, 'Friction eats 20% of the starting energy before the top.', 'Only 0.8 mgh is left for the climb and the speed.'),
    loopLevel('loop-5', 'Opening day', 3, { R: 9, v0: 10, loss: 0.1, press: 0.5 }, 'A push at the start, some friction, and riders pressed in with half their weight.', 'Do the forces at the top first. Then write one energy equation.'),
  ],
  make: (r, difficulty) => loopLevel('loop-x', 'Test track', difficulty, { R: r.int(6, 14), v0: difficulty === 1 ? 0 : r.pick([0, 6, 8, 10]), loss: difficulty === 3 ? r.pick([0.1, 0.2]) : 0, press: difficulty === 1 ? 0 : r.pick([0.5, 1]) }, 'Find the least starting height that meets the conditions.', 'Forces at the top give the speed. Energy gives the height.'),
  controls: () => [{ kind: 'dial', label: 'Starting height', unit: 'm', min: 5, max: 60, step: 0.1, start: 12 }],
  judge: (d, [h]) => {
    const want = loopHeight(d), v2 = loopSpeed2(d, h, 2 * d.R), short = h < want * 0.985, need = (1 + d.press) * G * d.R
    return verdict(short ? Math.min(45, near(1 - h / want, 0, 0.6) * 0.45) : near(Math.max(0, h / want - 1), 0.02, 0.35), ['Round and safe', short ? v2 < G * d.R ? 'It left the rails' : 'The riders hang too loose' : 'Safe, but far too high'], [
      `Speed needed at the top: v² = ${d.press ? `${f(1 + d.press)} ` : ''}gR = ${f(need, 1)} m²/s², so v = ${f(Math.sqrt(need))} m/s.`,
      `Your cart ${v2 > 0 ? `reaches the top at ${f(Math.sqrt(v2))} m/s` : 'does not reach the top'}.`,
      `Least height: ${d.loss ? `(${f(2 * d.R)} + ${f((1 + d.press) * d.R / 2)})/${f(1 - d.loss)}` : `${f(2 * d.R)} + ${f((1 + d.press) * d.R / 2)}`}${d.v0 ? ` − ${f(d.v0)}²/19.6` : ''} = ${f(want)} m. You chose ${f(h, 1)} m.`,
    ])
  },
})

/* ------------------------------------------------------------------ Banked Curve: circular dynamics */
export interface Bank { r: number; v: number; angle: number; mu: number; ask: 'angle' | 'speed' | 'max' }
const bankAngle = (r: number, v: number) => Math.atan(v * v / (r * G)) / RAD
const bankSpeed = (d: Bank) => { const t = Math.tan(d.angle * RAD), m = d.ask === 'max' ? d.mu : 0; return Math.sqrt(d.r * G * (t + m) / (1 - m * t)) }
const bankLevel = (id: string, title: string, difficulty: Difficulty, data: Bank, brief: string, hint: string): Level<Bank> => ({
  id, title, difficulty, data, brief, hint, solution: data.ask === 'angle' ? [step(bankAngle(data.r, data.v), 0.1), data.v] : [data.angle, step(bankSpeed(data) - (data.ask === 'max' ? 0.05 : 0), 0.1)],
  given: [`Radius ${f(data.r)} m`, data.mu ? `Friction μ = ${data.mu}` : 'Ice: no friction', 'g = 9.8 m/s²'],
})
export const bank = game<Bank>({
  id: 'bank', name: 'Banked Curve', topic: 'laws.circular-dynamics-and-banking', tagline: 'Tilt the road until it steers the car by itself.', run: 'Drive the lap',
  goals: ['Find the force that turns a car on a banked road', 'Match angle, speed and radius', 'Use friction to go faster than the design speed'],
  ideas: [
    { title: 'The road pushes sideways', text: 'On a tilted road the normal force leans towards the centre. Its horizontal part can supply the whole centripetal force.' },
    { title: 'One speed needs no friction', text: 'At v = √(rg tan θ) the car holds the curve even on ice. Slower, it slides down. Faster, it climbs.' },
    { title: 'Friction widens the range', text: 'Friction can point down the slope and help to turn the car, up to its limit μN.' },
  ],
  how: ['Resolve the normal force into a vertical and a horizontal part.', 'The vertical part balances the weight. The horizontal part turns the car.', 'Set the angle or the speed.', 'Watch the tyres: the car drifts up if it is too fast and down if it is too slow.'],
  formulas: [['tan θ = v²/(rg)', 'design angle without friction'], ['v² = rg (tan θ + μ)/(1 − μ tan θ)', 'greatest speed with friction']],
  levels: [
    bankLevel('bank-1', 'Icy corner', 1, { r: 50, v: 15, angle: 0, mu: 0, ask: 'angle' }, 'Cars take this frozen corner at 15 m/s. Tilt the road so that they need no grip at all.', 'N cos θ = mg and N sin θ = mv²/r. Divide.'),
    bankLevel('bank-2', 'Know the limit', 1, { r: 80, v: 0, angle: 25, mu: 0, ask: 'speed' }, 'The bank is built at 25°. At what speed does a car hold it on ice?', 'Turn tan θ = v²/(rg) round.'),
    bankLevel('bank-3', 'Velodrome', 2, { r: 22, v: 16, angle: 0, mu: 0, ask: 'angle' }, 'A cycle track has a tight curve taken at 16 m/s. Find its angle.', 'Expect a steep one.'),
    bankLevel('bank-4', 'As fast as it goes', 2, { r: 60, v: 0, angle: 20, mu: 0.4, ask: 'max' }, 'Now the road is dry. Find the greatest speed that does not slide up the bank.', 'Friction points down the slope at its limit μN.'),
    bankLevel('bank-5', 'Race day', 3, { r: 110, v: 0, angle: 31, mu: 0.8, ask: 'max' }, 'Racing tyres, a 31° bank and a 110 m curve. How fast can the car take it?', 'v² = rg (tan θ + μ)/(1 − μ tan θ).'),
  ],
  make: (r, difficulty) => bankLevel('bank-x', 'Track test', difficulty, difficulty === 1 ? { r: r.int(4, 12) * 10, v: r.int(12, 20), angle: 0, mu: 0, ask: 'angle' } : { r: r.int(4, 12) * 10, v: 0, angle: r.int(12, 30), mu: difficulty === 3 ? r.pick([0.3, 0.4, 0.5, 0.6]) : 0, ask: difficulty === 3 ? 'max' : 'speed' }, difficulty === 1 ? 'Find the angle that needs no friction at the speed shown.' : difficulty === 2 ? 'Find the speed that needs no friction.' : 'Find the greatest speed that does not slide up.', 'Resolve the forces along the horizontal and the vertical.'),
  controls: (d) => [
    d.ask === 'angle' ? { kind: 'dial', label: 'Bank angle', unit: '°', min: 0, max: 70, step: 0.1, start: 5 } : fixed('Bank angle', '°', d.angle),
    d.ask === 'angle' ? fixed('Speed', 'm/s', d.v) : { kind: 'dial', label: 'Speed', unit: 'm/s', min: 5, max: 70, step: 0.1, start: 8 },
  ],
  judge: (d, [a, v]) => {
    const want = d.ask === 'angle' ? bankAngle(d.r, d.v) : bankSpeed(d), have = d.ask === 'angle' ? a : v, off = have / want - 1, over = d.ask === 'angle' ? off < 0 : off > 0
    return verdict(d.ask === 'max' && off > 0.006 ? near(off, 0, 0.15) * 0.5 : near(off, d.ask === 'max' ? 0.015 : 0.02, 0.35), ['It holds the line', over ? 'It slides up the bank' : d.ask === 'max' ? 'It holds, but it could go faster' : 'It slides down the bank'], [
      `Vertical: N cos θ ${d.mu ? '− f sin θ ' : ''}= mg. Horizontal: N sin θ ${d.mu ? '+ f cos θ ' : ''}= mv²/r.`,
      d.ask === 'angle' ? `tan θ = ${f(d.v)}²/(${f(d.r)} × 9.8) = ${f(d.v ** 2 / d.r / G, 3)}, so θ = ${f(want, 1)}°. You set ${f(a, 1)}°.` : `v = √(${f(d.r)} × 9.8 × ${f(want ** 2 / d.r / G, 3)}) = ${f(want, 1)} m/s. You drove at ${f(v, 1)} m/s.`,
    ])
  },
})

/* ------------------------------------------------------------------ Clock Tower: the simple pendulum */
export interface Swing { ask: 'length' | 'gravity'; T: number; g: number; L: number; lift: number; place: string }
export const swingTime = (L: number, g: number) => 2 * Math.PI * Math.sqrt(L / g)
const swingLevel = (id: string, title: string, difficulty: Difficulty, d: { place: string; g: number; T?: number; L?: number; lift?: number; ask?: 'gravity' }, brief: string, hint: string): Level<Swing> => {
  const lift = d.lift ?? 0, g = d.g + lift, L = d.L ?? d.T! ** 2 * g / (4 * Math.PI ** 2), T = d.T ?? swingTime(d.L!, g)
  return { id, title, difficulty, brief, hint, data: { ask: d.ask ?? 'length', T, g: d.g, L, lift, place: d.place }, solution: [d.ask === 'gravity' ? step(d.g, 0.01) : step(L, 0.005)], given: d.ask === 'gravity' ? [d.place, `Length ${f(L)} m`, `10 swings take ${f(T * 10, 1)} s`] : [d.place, `g = ${f(d.g)} m/s²`, `Period wanted ${f(T, 2)} s`, ...(lift ? [`The lift accelerates ${lift > 0 ? 'upwards' : 'downwards'} at ${f(Math.abs(lift))} m/s²`] : [])] }
}
export const pendulum = game<Swing>({
  id: 'pendulum', name: 'Clock Tower', topic: 'oscillations.simple-pendulum', tagline: 'Cut the pendulum to length and set the town to the right time.', run: 'Let it swing',
  goals: ['Find the length that gives a period', 'Measure gravity with a pendulum', 'Say what does and does not change the period'],
  ideas: [
    { title: 'Only length and gravity', text: 'For small swings the period does not depend on the mass or on how far you pull it back.' },
    { title: 'A square root', text: 'To double the period you need four times the length.' },
    { title: 'Weighing gravity', text: 'Turn the formula round and a string, a stone and a watch measure g anywhere.' },
  ],
  how: ['Read the period the clock needs, and the gravity there.', 'Calculate the length from T = 2π√(L/g).', 'Set it and let the pendulum swing next to the lamp.', 'The lamp flashes with the right period. They must stay together.'],
  formulas: [['T = 2π√(L/g)', 'period for small swings'], ['g(felt) = g + a', 'in a lift that accelerates upwards at a']],
  levels: [
    swingLevel('pendulum-1', 'Seconds pendulum', 1, { place: 'Earth', g: 9.8, T: 2 }, 'A tower clock ticks once each way, so its pendulum needs a period of exactly 2 s.', 'L = gT²/4π².'),
    swingLevel('pendulum-2', 'Slow and grand', 1, { place: 'Earth', g: 9.8, T: 3 }, 'The cathedral wants a slower swing of 3 s.', 'The length grows with the square of the period.'),
    swingLevel('pendulum-3', 'Moon base', 2, { place: 'Moon', g: 1.62, T: 2 }, 'The same 2 s clock is needed on the Moon.', 'Weaker gravity pulls the bob back more slowly.'),
    swingLevel('pendulum-4', 'Unknown planet', 2, { place: 'Unknown planet', g: 3.71, L: 1.2, ask: 'gravity' }, 'You land with a 1.2 m pendulum and a stopwatch. Work out the gravity here.', 'Find T for one swing first. Then g = 4π²L/T².'),
    swingLevel('pendulum-5', 'Clock in a lift', 3, { place: 'Lift on Earth', g: 9.8, T: 1.8, lift: 2.2 }, 'The clock rides in a lift that speeds up. It still has to swing once in 1.8 s.', 'In the lift everything weighs more: use g + a.'),
  ],
  make: (r, difficulty) => (difficulty === 1 ? swingLevel('pendulum-x', 'New clock', 1, { place: 'Earth', g: 9.8, T: r.int(12, 32) / 10 }, 'Find the length for the period shown.', 'L = gT²/4π².') : difficulty === 2 ? swingLevel('pendulum-x', 'Survey', 2, { place: 'Unknown planet', g: r.int(20, 140) / 10, L: r.int(5, 20) / 10, ask: 'gravity' }, 'Work out the gravity of this planet.', 'g = 4π²L/T².') : swingLevel('pendulum-x', 'Moving clock', 3, { place: 'Lift on Earth', g: 9.8, T: r.int(12, 26) / 10, lift: r.pick([-4, -3, -2, 2, 3, 4]) }, 'Find the length for this period inside the moving lift.', 'Use the gravity that is felt: g + a.')),
  controls: (d) => [d.ask === 'gravity' ? { kind: 'dial', label: 'Gravity', unit: 'm/s²', min: 0.5, max: 25, step: 0.01, start: 9.8 } : { kind: 'dial', label: 'Length', unit: 'm', min: 0.05, max: 4, step: 0.005, start: 0.5 }],
  judge: (d, [x]) => {
    const g = d.g + d.lift, T = d.ask === 'gravity' ? swingTime(d.L, x) : swingTime(x, g), off = T / d.T - 1
    return verdict(near(off, 0.006, 0.2), ['In step with the lamp', off > 0 ? 'Too slow' : 'Too fast'], d.ask === 'gravity'
      ? [`One swing takes ${f(d.T)} s.`, `g = 4π² × ${f(d.L)}/${f(d.T)}² = ${f(d.g)} m/s². You said ${f(x)}.`]
      : [`${d.lift ? `Felt gravity: 9.8 ${d.lift > 0 ? '+' : '−'} ${f(Math.abs(d.lift))} = ${f(g)} m/s². ` : ''}L = gT²/4π² = ${f(g)} × ${f(d.T)}²/39.48 = ${f(d.L, 3)} m.`, `Your ${f(x, 3)} m swings once in ${f(T, 3)} s. The clock needs ${f(d.T)} s.`])
  },
})

/* ------------------------------------------------------------------ Beam Bender: force on moving charges */
/** Mass in u, charge in e, speed in 10⁵ m/s, distances in cm. `side` is 1 when the detector is above the slit. */
export interface Beam { m: number; q: number; v: number; d: number; side: 1 | -1; B0: number | null }
export const beamRadius = (m: number, q: number, v: number, B: number) => (B ? 0.10364 * m * v / (Math.abs(q) * Math.abs(B)) : Infinity)       // cm
const beamField = (d: Beam) => step(d.side * Math.sign(d.q) * 0.10364 * d.m * d.v / (Math.abs(d.q) * d.d / 2), 0.001)
const ionName = (q: number) => `${q > 0 ? '+' : '−'}${Math.abs(q) === 1 ? '' : Math.abs(q)}e`
const beamLevel = (id: string, title: string, difficulty: Difficulty, data: Beam, brief: string, hint: string): Level<Beam> => ({
  id, title, difficulty, data, brief, hint, solution: data.B0 ? [step(data.v * data.B0 * 100, 0.1), beamField(data)] : [beamField(data)],
  given: [`Ion: ${f(data.m)} u, charge ${ionName(data.q)}`, `Speed ${f(data.v)} × 10⁵ m/s`, `Detector ${f(data.d)} cm ${data.side > 0 ? 'above' : 'below'} the slit`, ...(data.B0 ? [`Selector field B₀ = ${f(data.B0)} T`] : []), '1 u = 1.66 × 10⁻²⁷ kg'],
})
export const beam = game<Beam>({
  id: 'beam', name: 'Beam Bender', topic: 'magnetism.force-on-moving-charges', tagline: 'A magnetic field never speeds an ion up. It only turns it.', run: 'Open the slit',
  goals: ['Find the radius of a charge in a magnetic field', 'Choose the direction of the field from the sign of the charge', 'Pick out one speed with crossed fields'],
  ideas: [
    { title: 'Always sideways', text: 'The force qv × B is at right angles to the motion, so it changes the direction and never the speed.' },
    { title: 'Half a circle', text: 'The beam leaves the slit, turns through half a circle and lands one diameter away.' },
    { title: 'Crossed fields choose a speed', text: 'With E and B at right angles the two forces cancel only for v = E/B. Every other speed hits a wall.' },
  ],
  how: ['A positive field points into the screen.', 'Decide which way the ion has to turn.', 'Calculate the field from r = mv/qB. The detector is 2r from the slit.', 'With a selector, first set the electric field that lets the right speed through.'],
  formulas: [['r = mv/(qB)', 'radius of the path'], ['d = 2r', 'where the beam lands'], ['v = E/B₀', 'speed that a selector lets through']],
  levels: [
    beamLevel('beam-1', 'Neon', 1, { m: 20, q: 1, v: 1, d: 10, side: 1, B0: null }, 'Bend a beam of neon ions up onto the detector.', 'r is half of 10 cm. For a positive ion moving right, a field into the screen pushes up.'),
    beamLevel('beam-2', 'Negative ions', 1, { m: 35, q: -1, v: 1, d: 14, side: 1, B0: null }, 'Chloride ions carry a negative charge. The detector is still above.', 'The force on a negative charge is reversed.'),
    beamLevel('beam-3', 'Alpha particles', 2, { m: 4, q: 2, v: 8, d: 16, side: -1, B0: null }, 'Alpha particles are light, fast and doubly charged. Send them down.', 'Remember both the charge and the direction.'),
    beamLevel('beam-4', 'Choose a speed', 2, { m: 24, q: 1, v: 1.5, d: 12, side: 1, B0: 0.2 }, 'The source makes ions of many speeds. Let only 1.5 × 10⁵ m/s through, then bend them.', 'E = vB₀ for the selector.'),
    beamLevel('beam-5', 'Weigh an isotope', 3, { m: 87, q: 2, v: 2.2, d: 18, side: -1, B0: 0.25 }, 'Strontium-87, doubly charged. Select its speed and land it on the lower detector.', 'Two steps: E = vB₀, then B = mv/(qr).'),
  ],
  make: (r, difficulty) => beamLevel('beam-x', 'Unknown beam', difficulty, { m: r.pick([4, 12, 14, 16, 20, 24, 28, 32, 40]), q: r.pick(difficulty === 1 ? [1] : [1, -1, 2]), v: r.int(5, 25) / 10, d: r.int(4, 9) * 2, side: r.pick([1, -1]), B0: difficulty === 3 ? r.pick([0.2, 0.25, 0.4]) : null }, 'Land the beam on the detector.', 'B = mv/(qr), and r is half the distance.'),
  controls: (d) => [...(d.B0 ? [{ kind: 'dial' as const, label: 'Electric field', unit: 'kV/m', min: 0, max: 150, step: 0.1, start: 5 }] : []), { kind: 'dial', label: 'Magnetic field', unit: 'T', min: -4, max: 4, step: 0.001, start: 0 }],
  judge: (d, move) => {
    const B = move.at(-1)!, v = d.B0 ? move[0] / d.B0 / 100 : d.v, r = beamRadius(d.m, d.q, v, B), up = Math.sign(B) * Math.sign(d.q), land = up * 2 * r, want = d.side * d.d
    const gate = d.B0 ? near(v / d.v - 1, 0.01, 0.2) / 100 : 1, turn = beamRadius(d.m, d.q, d.v, B)
    const aim = up === d.side ? near(2 * turn / d.d - 1, 0.015, 0.4) : 0
    return verdict(d.B0 ? 40 * gate + 0.6 * aim : aim, ['On the detector', !B ? 'It goes straight on' : up !== d.side ? 'It bends the wrong way' : gate < 0.8 ? 'The wrong speed gets through' : 2 * turn > d.d ? 'Not bent enough' : 'Bent too much'], [
      ...(d.B0 ? [`Selector: E = vB₀ = ${f(d.v)} × 10⁵ × ${f(d.B0)} = ${f(d.v * d.B0 * 100, 1)} kV/m. You set ${f(move[0], 1)}, which passes ${f(v)} × 10⁵ m/s.`] : []),
      `Radius needed: ${f(d.d / 2)} cm, so B = mv/(qr) = ${f(Math.abs(beamField(d)), 3)} T, ${beamField(d) > 0 ? 'into' : 'out of'} the screen.`,
      B ? `With ${f(B, 3)} T the ion turns with r = ${f(turn)} cm and lands ${f(2 * turn)} cm ${up > 0 ? 'above' : 'below'} the slit.` : `Without a field there is no force. It lands nowhere near ${f(want)} cm.`, ...(Number.isFinite(land) ? [] : []),
    ])
  },
})
