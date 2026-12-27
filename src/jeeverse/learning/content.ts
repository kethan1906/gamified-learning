/** Lessons, mission briefings and questions. To add a chapter: add its game in shared/jeeverse.ts, then its entries here. */
import type { GameKey, MissionId } from '../../../shared/jeeverse'

export type VisualId = 'uniform' | 'accelerate' | 'stopping' | 'route' | 'boat' | 'titration' | 'dilute' | 'energy' | 'ions'
export interface Card { title: string; text: string; visual?: VisualId }
export interface Formula { math: string; means: string }
export interface Lesson { cards: Card[]; terms: [term: string, meaning: string][]; formulas: Formula[] }

export const LESSONS: Record<GameKey, Lesson> = {
  velocity: {
    cards: [
      { title: 'Velocity is rate of change of position', text: 'It has a size and a direction. When both stay the same, equal displacements happen in equal times, and acceleration is zero.', visual: 'uniform' },
      { title: 'Read it from the graph', text: 'On a velocity–time graph, constant velocity is a flat line. The area under the line is the displacement. On a position–time graph the same motion is a straight slope.' },
      { title: 'Distance is not displacement', text: 'Distance is the whole path. Displacement is the straight arrow from start to finish. Drag the route: distance changes, displacement does not.', visual: 'route' },
    ],
    terms: [['Displacement', 'Change in position, with direction'], ['Average speed', 'Total distance ÷ total time'], ['Average velocity', 'Displacement ÷ total time']],
    formulas: [{ math: 'v = Δx / Δt', means: 'velocity from displacement and time' }, { math: 'x = x₀ + vt', means: 'position at constant velocity' }, { math: '|Δr| = √(Δx² + Δy²)', means: 'size of a displacement in a plane' }, { math: 'average speed ≥ |average velocity|', means: 'equal only on a straight path without turning back' }],
  },
  acceleration: {
    cards: [
      { title: 'Acceleration is rate of change of velocity', text: 'At 2 m/s² the car gains 2 m/s every second. Slide the acceleration and watch the velocity line tilt while the distance curves upward.', visual: 'accelerate' },
      { title: 'Three equations, one condition', text: 'v = u + at, s = ut + ½at² and v² = u² + 2as hold only while acceleration is constant. Pick the one that leaves out the quantity you do not know.' },
      { title: 'Braking is acceleration against motion', text: 'Retardation is acceleration opposite to velocity. Stopping distance is u²/2a, so double the speed needs four times the road.', visual: 'stopping' },
    ],
    terms: [['Uniform acceleration', 'Velocity changes by equal amounts in equal times'], ['Retardation', 'Acceleration opposite to the velocity'], ['Stopping distance', 'Distance covered while braking to rest']],
    formulas: [{ math: 'v = u + at', means: 'no s in it' }, { math: 's = ut + ½at²', means: 'no v in it' }, { math: 'v² = u² + 2as', means: 'no t in it' }, { math: 'd = u² / 2a', means: 'stopping distance with retardation a' }],
  },
  river: {
    cards: [
      { title: 'Velocities add as vectors', text: 'The engine moves the boat through the water, and the river moves the water. What the bank sees is the sum of the two arrows.', visual: 'boat' },
      { title: 'Across and along are independent', text: 'Only the part of v that points across decides the crossing time. The current only carries you along the bank.' },
      { title: 'Two different bests', text: 'Least time: point straight across and accept the drift. Least drift: point upstream until v sin φ equals u. That works only when v is larger than u.' },
    ],
    terms: [['v', 'Velocity of the boat relative to the water'], ['u', 'Velocity of the water relative to the ground'], ['Drift', 'Distance carried downstream while crossing'], ['φ', 'Angle of the bow upstream of straight across']],
    formulas: [{ math: 'v(boat, ground) = v(boat, water) + v(water, ground)', means: 'always, as vectors' }, { math: 't = W / (v cos φ)', means: 'crossing time' }, { math: 'drift = (u − v sin φ) t', means: 'zero when v sin φ = u' }, { math: 't(least) = W / v', means: 'at φ = 0' }],
  },
  lab: {
    cards: [
      { title: 'Acid meets base', text: 'H⁺ and OH⁻ join to form water. The other ions make a salt. Add base slowly and pH creeps, then leaps at the equivalence point.', visual: 'titration' },
      { title: 'Ions that leave the solution', text: 'Mix two solutions and every ion meets every other. If one pair passes its solubility product, Ksp, it drops out as a precipitate.', visual: 'ions' },
      { title: 'Dilution keeps the moles', text: 'Water adds volume, not solute. So M × V stays the same, and concentration falls as volume grows.', visual: 'dilute' },
      { title: 'Heat in, heat out', text: 'Breaking attractions costs energy and forming them releases it. If more is released the mixture warms: exothermic. If more is taken in, it cools: endothermic.', visual: 'energy' },
    ],
    terms: [['Molarity (M)', 'Moles of solute per litre of solution'], ['pH', '−log₁₀[H⁺]'], ['Limiting reagent', 'The reactant that runs out first'], ['Enthalpy change ΔH', 'Heat absorbed at constant pressure. Negative means released']],
    formulas: [{ math: 'n = M × V(L)', means: 'moles in a solution' }, { math: 'M₁V₁ = M₂V₂', means: 'dilution' }, { math: 'pH = −log₁₀[H⁺]', means: 'and pH + pOH = 14 at 25 °C' }, { math: 'q = m c ΔT = −n ΔH', means: 'heat from a temperature change' }, { math: 'Q > Ksp → precipitate', means: 'compare ionic product with solubility product' }],
  },
}

export interface Dial { label: string; unit: string; min: number; max: number; step: number; start: number }
export interface Question { id: string; text: string; options: string[]; answer: number; why: string }
export interface Mission { title: string; concept: string; story: string; rules: string[]; ask: string; given: string[]; dials: Dial[]; hint: string; questions: Question[] }
const q = (id: string, text: string, options: string[], answer: number, why: string): Question => ({ id, text, options, answer, why })

export const MISSIONS: Record<MissionId, Mission> = {
  vr1: {
    title: 'Hold the line', concept: 'Constant velocity', story: 'Get up to 20 m/s, cross the start gate, and hold that velocity for 600 m. A hologram car beside you moves with perfect constant velocity.',
    rules: ['Stay within 20 ± 1 m/s from gate to gate', 'The road rises and dips, so the pedal needs small corrections', 'Overtake slower cars without touching them'],
    ask: 'How long will 600 m take?', given: ['v = 20 m/s', 'x = 600 m'], dials: [{ label: 'Predicted time', unit: 's', min: 10, max: 60, step: 0.5, start: 20 }], hint: 'x = vt, so t = x / v.',
    questions: [
      q('vr1-q1', 'A particle moves so that x = 5 + 20t, in SI units. Which statement is correct?', ['It starts from the origin with velocity 25 m/s', 'It starts 5 m from the origin and its acceleration is zero', 'Its velocity grows by 20 m/s each second', 'It starts 20 m from the origin with velocity 5 m/s'], 1, 'Compare with x = x₀ + vt: x₀ = 5 m and v = 20 m/s, constant. So a = 0.'),
      q('vr1-q2', 'A train 150 m long crosses a 250 m bridge at a constant 20 m/s. How long does it take to cross completely?', ['7.5 s', '12.5 s', '20 s', '25 s'], 2, 'The front travels bridge plus train: 400 m. t = 400 / 20 = 20 s.'),
    ],
  },
  vr4: {
    title: 'Two roads to B', concept: 'Distance and displacement', story: 'B lies 300 m east and 400 m north of A. The lake road is wide and long. The canyon road is short and tight. Choose at the fork.',
    rules: ['Reach the beacon at B by either road', 'Average velocity counts, not top speed', 'Keep off the barriers'],
    ask: 'How large is the displacement from A to B?', given: ['300 m east', '400 m north'], dials: [{ label: 'Size of displacement', unit: 'm', min: 100, max: 1000, step: 10, start: 700 }], hint: 'The two parts are at right angles, so use Pythagoras.',
    questions: [
      q('vr4-q1', 'A particle moves along a semicircle of radius R. What is the ratio of distance to size of displacement?', ['π', 'π/2', '2/π', '1'], 1, 'Distance = πR and displacement = 2R, so the ratio is π/2.'),
      q('vr4-q2', 'You drive to a town at 30 km/h and return by the same road at 60 km/h. What are the average speed and average velocity for the whole trip?', ['45 km/h and 45 km/h', '45 km/h and 0', '40 km/h and 0', '40 km/h and 40 km/h'], 2, 'For equal distances, average speed = 2v₁v₂/(v₁+v₂) = 40 km/h. You end where you started, so displacement and average velocity are zero.'),
    ],
  },
  vr2: {
    title: 'Perfect launch', concept: 'Constant acceleration', story: 'A night strip with two timed stretches. The car reaches each gate at speed u by itself. You set the acceleration in advance, then hold the pedal down.',
    rules: ['Stretch 1: 10 → 25 m/s in 175 m', 'Stretch 2: 25 → 45 m/s in 200 m', 'Hold the pedal steady: uniform acceleration is the point', 'Leaving a gate too fast costs as much as too slow'],
    ask: 'What acceleration does each stretch need?', given: ['1: u = 10, v = 25 m/s, s = 175 m', '2: u = 25, v = 45 m/s, s = 200 m'],
    dials: [{ label: 'Stretch 1', unit: 'm/s²', min: 0.5, max: 6, step: 0.1, start: 3 }, { label: 'Stretch 2', unit: 'm/s²', min: 0.5, max: 6, step: 0.1, start: 3 }], hint: 'Time is not given, so use v² = u² + 2as.',
    questions: [
      q('vr2-q1', 'Starting from rest with uniform acceleration, a body covers 20 m in the first 2 s. How far does it go in the next 2 s?', ['20 m', '40 m', '60 m', '80 m'], 2, 's ∝ t² from rest. In 4 s it covers 80 m, so the second 2 s give 80 − 20 = 60 m.'),
      q('vr2-q2', 'A train passes points A and B with speeds u and v under uniform acceleration. What is its speed at the midpoint of AB?', ['(u + v)/2', '√(uv)', '√((u² + v²)/2)', '2uv/(u + v)'], 2, 'v² changes linearly with distance, so at half the distance the square of the speed is the mean of u² and v².'),
    ],
  },
  vr3: {
    title: 'Braking point', concept: 'Retardation and stopping distance', story: 'Rain on the monsoon road and two barriers ahead. The distance you calculate is painted on the road as your braking line. Trust it, or react.',
    rules: ['Stop 1: 20 m/s, brakes give 8 m/s²', 'Stop 2: 30 m/s, flooded road, brakes give only 5 m/s²', 'Stop at the red line. The barrier is 9 m past it', 'Full, steady braking gives the predicted distance'],
    ask: 'How far before each stop line must you brake?', given: ['1: u = 20 m/s, a = −8 m/s²', '2: u = 30 m/s, a = −5 m/s²'],
    dials: [{ label: 'Stop 1', unit: 'm', min: 5, max: 150, step: 1, start: 60 }, { label: 'Stop 2', unit: 'm', min: 5, max: 150, step: 1, start: 60 }], hint: 'v = 0 at the line: 0 = u² − 2as.',
    questions: [
      q('vr3-q1', 'With the same brakes, the speed of a car is doubled. The stopping distance becomes', ['the same', 'twice as long', 'four times as long', 'eight times as long'], 2, 's = u²/2a, so it grows with the square of the speed.'),
      q('vr3-q2', 'A driver at 20 m/s sees an obstacle 40 m ahead, reacts after 0.5 s, and just stops in time. What was the retardation?', ['5.0 m/s²', '6.7 m/s²', '8.0 m/s²', '10 m/s²'], 1, 'In 0.5 s the car covers 10 m, which leaves 30 m to brake. a = 400 / (2 × 30) = 6.7 m/s².'),
    ],
  },
  rr1: {
    title: 'Down and back', concept: 'Adding velocities on a line', story: 'Race 165 m downstream to the orange buoys, turn round, and fight your way back to the start. Same engine, same water, two very different speeds.',
    rules: ['The boat makes 8 m/s through the water', 'The river flows at 3 m/s', 'Each leg is timed between the buoys, and turning is free', 'Steer round the rocks'],
    ask: 'How long will the round trip take?', given: ['v = 8 m/s', 'u = 3 m/s', '165 m each way'], dials: [{ label: 'Both legs together', unit: 's', min: 20, max: 80, step: 0.5, start: 30 }], hint: 'Find the two ground speeds, v + u and v − u, then add the two times.',
    questions: [
      q('rr1-q1', 'A boat takes 2 h to go from A to B downstream and 3 h to return. How long would a raft take to float from A to B?', ['5 h', '6 h', '10 h', '12 h'], 3, 'v + u = d/2 and v − u = d/3. Subtract: 2u = d/6, so u = d/12 and the raft takes 12 h.'),
      q('rr1-q2', 'A boat with speed 5 km/h in still water goes 8 km downstream and back, in a 3 km/h current. The total time is', ['3.2 h', '4 h', '5 h', '8 h'], 2, '8/(5+3) + 8/(5−3) = 1 + 4 = 5 h.'),
    ],
  },
  rr2: {
    title: 'Let it drift', concept: 'Crossing a river', story: 'Your jetty is on the far bank, some way downstream. The bow points straight across and the engine is on cruise. If your sums are right, you barely need to steer.',
    rules: ['The river is 120 m wide', 'Boat 6 m/s through the water, current 3 m/s', 'Land at the orange jetty', 'Watch the arrows: engine, river, and their sum'],
    ask: 'How far downstream will the river carry you?', given: ['W = 120 m', 'v = 6 m/s, straight across', 'u = 3 m/s'], dials: [{ label: 'Drift', unit: 'm', min: 0, max: 150, step: 1, start: 100 }], hint: 'First the crossing time W/v, then the drift u × t.',
    questions: [
      q('rr2-q1', 'A swimmer who does 4 km/h in still water heads straight across a river 1 km wide flowing at 3 km/h. How far downstream does he land?', ['0.50 km', '0.75 km', '1.00 km', '1.33 km'], 1, 't = 1/4 h. Drift = 3 × 1/4 = 0.75 km.'),
      q('rr2-q2', 'The bow stays straight across while the current doubles. The crossing time', ['doubles', 'halves', 'stays the same', 'grows by √2'], 2, 'Time depends only on the velocity component across the river, which the current does not change.'),
    ],
  },
  rr3: {
    title: 'Fast or straight', concept: 'Shortest time, shortest path', story: 'Two crossings, one river. First reach the far bank in the least time, wherever you land. Then land exactly opposite your starting point.',
    rules: ['River 120 m wide, v = 6 m/s, u = 3 m/s', 'Challenge A: least time', 'Challenge B: least drift', 'The bow starts at the angle you set, and you may steer'],
    ask: 'What bow angle, upstream of straight across, suits each?', given: ['v = 6 m/s', 'u = 3 m/s'], dials: [{ label: 'A: least time', unit: '°', min: -30, max: 70, step: 1, start: 15 }, { label: 'B: least drift', unit: '°', min: -30, max: 70, step: 1, start: 15 }], hint: 'A: put all of v across. B: v sin φ must equal u.',
    questions: [
      q('rr3-q1', 'A man swims at twice the speed of a river. To land directly opposite, at what angle to the direction of flow must he swim?', ['30°', '60°', '90°', '120°'], 3, 'sin φ = u/v = 1/2, so φ = 30° upstream of straight across. That is 90° + 30° = 120° from the flow.'),
      q('rr3-q2', 'With v = 5 m/s and u = 4 m/s, what is the ratio of time by the shortest path to the shortest time?', ['5/4', '4/3', '5/3', '3/5'], 2, 'Shortest path: W/√(25 − 16) = W/3. Shortest time: W/5. The ratio is 5/3.'),
    ],
  },
  rr4: {
    title: 'Broken water', concept: 'A current that changes', story: 'Storm water. The river runs in three bands of 50 m, each at its own speed, marked by yellow buoys. Land directly opposite your start.',
    rules: ['River 150 m wide, v = 6 m/s', 'Bands: 1.5, then 4.5, then 3 m/s', 'Hold one good angle, or adjust in every band'],
    ask: 'Which single bow angle would bring you out level?', given: ['v = 6 m/s', 'u = 1.5, 4.5, 3 m/s in equal bands'], dials: [{ label: 'Bow angle upstream', unit: '°', min: 0, max: 70, step: 1, start: 10 }], hint: 'At a fixed angle every band takes the same time, so only the average current matters.',
    questions: [
      q('rr4-q1', 'The current rises linearly from zero at each bank to u₀ in the middle of a river of width W. A boat heads straight across at speed v. The drift is', ['Wu₀/v', 'Wu₀/2v', 'Wu₀/4v', '2Wu₀/v'], 1, 'The average current is u₀/2 and the crossing time is W/v.'),
      q('rr4-q2', 'The current is faster than the boat’s speed in still water. Which statement is true?', ['The boat can land directly opposite if it points far enough upstream', 'The boat can never land directly opposite', 'The boat cannot cross', 'The crossing time is infinite'], 1, 'It needs v sin φ = u, which has no solution when u > v. It can still cross, with some drift.'),
    ],
  },
  lab1: {
    title: 'Neutral ground', concept: 'Neutralisation and pH', story: 'Five bottles, two indicators and a pH probe. Bring at least 30 mL of acid to its end point. Pour freely at first, then by drops.',
    rules: ['Drag a bottle over a vessel to pour', 'Drag the probe into the vessel to read pH', 'Score depends on moles, not on luck'],
    ask: 'How much 0.80 M NaOH neutralises 40 mL of 0.25 M H₂SO₄?', given: ['H₂SO₄: 40 mL, 0.25 M', 'NaOH: 0.80 M'], dials: [{ label: 'Volume of NaOH', unit: 'mL', min: 5, max: 60, step: 0.5, start: 40 }], hint: 'Each H₂SO₄ gives two H⁺.',
    questions: [
      q('lab1-q1', '50 mL of 0.10 M HCl is mixed with 50 mL of 0.05 M NaOH. The pH is about', ['1.0', '1.6', '2.6', '7.0'], 1, 'H⁺ left = 5.0 − 2.5 = 2.5 mmol in 100 mL = 0.025 M. pH = 1.6.'),
      q('lab1-q2', 'At the equivalence point of acetic acid with sodium hydroxide, the solution is', ['neutral, because moles are equal', 'acidic, because the acid is weak', 'basic, because acetate ions react with water', 'basic, because NaOH is left over'], 2, 'CH₃COO⁻ + H₂O ⇌ CH₃COOH + OH⁻. The salt of a weak acid and strong base is basic.'),
    ],
  },
  lab2: {
    title: 'Golden rain', concept: 'Precipitation and ionic equations', story: 'Nine clear bottles hide a golden, a white and a blue solid. Work out which ions must meet, then make each in its own vessel.',
    rules: ['All solutions are 0.10 M', 'Make golden PbI₂, a white solid and blue Cu(OH)₂', 'Find one pair that does not react', 'For PbI₂, use exact amounts'],
    ask: 'How much 0.10 M KI reacts exactly with 20 mL of 0.10 M Pb(NO₃)₂?', given: ['Pb(NO₃)₂: 20 mL, 0.10 M', 'KI: 0.10 M'], dials: [{ label: 'Volume of KI', unit: 'mL', min: 5, max: 80, step: 1, start: 20 }], hint: 'Lead is Pb²⁺ and iodide is I⁻. Balance the charges.',
    questions: [
      q('lab2-q1', 'Ksp of AgCl is 1.8 × 10⁻¹⁰. Its solubility in 0.10 M NaCl is about', ['1.3 × 10⁻⁵ M', '1.8 × 10⁻⁹ M', '1.8 × 10⁻¹⁰ M', '4.2 × 10⁻⁶ M'], 1, 'Common ion effect: s × 0.10 = 1.8 × 10⁻¹⁰, so s = 1.8 × 10⁻⁹ M.'),
      q('lab2-q2', '10 mL of 0.10 M Pb(NO₃)₂ is mixed with 10 mL of 0.10 M KI. How much PbI₂ can form?', ['0.25 mmol', '0.50 mmol', '1.0 mmol', '2.0 mmol'], 1, '1 mmol Pb²⁺ would need 2 mmol I⁻, but there is only 1 mmol. Iodide limits: 0.50 mmol PbI₂.'),
    ],
  },
  lab3: {
    title: 'Paler blue', concept: 'Dilution', story: 'Copper sulfate at 1.00 M is deep blue. Take the right amount, add water, and hand in 100 mL at exactly 0.20 M.',
    rules: ['The measuring cylinder is the most precise vessel', 'Stock first, then water', 'You can rinse a vessel and start again'],
    ask: 'What volume of stock do you need?', given: ['M₁ = 1.00 M', 'M₂ = 0.20 M', 'V₂ = 100 mL'], dials: [{ label: 'V₁', unit: 'mL', min: 2, max: 100, step: 1, start: 50 }], hint: 'M₁V₁ = M₂V₂.',
    questions: [
      q('lab3-q1', '300 mL of water is added to 100 mL of 2.0 M HCl. The final molarity is', ['0.50 M', '0.67 M', '1.0 M', '1.5 M'], 0, 'The final volume is 400 mL, not 300. M₂ = 2.0 × 100 / 400 = 0.50 M.'),
      q('lab3-q2', '100 mL of 0.50 M NaCl is mixed with 200 mL of 0.20 M NaCl. The result is', ['0.35 M', '0.30 M', '0.25 M', '0.70 M'], 1, 'Add moles, then divide by total volume: (50 + 40) mmol / 300 mL = 0.30 M.'),
    ],
  },
  lab4: {
    title: 'Hot pack, cold pack', concept: 'Exothermic and endothermic', story: 'Sports packs work by dissolving a salt. Build one that cools 100 mL of water to 15 °C and one that warms it to 45 °C. Then find a reaction that fizzes.',
    rules: ['Water starts at 25 °C, 100 mL for each pack', 'NH₄NO₃: ΔH = +25.7 kJ/mol, 80 g/mol', 'CaCl₂: ΔH = −81.3 kJ/mol, 111 g/mol', 'Put in the thermometer, and stir to dissolve faster'],
    ask: 'What mass does each pack need?', given: ['c = 4.18 J/g·K', 'cold: ΔT = −10 °C', 'hot: ΔT = +20 °C'], dials: [{ label: 'NH₄NO₃, cold pack', unit: 'g', min: 1, max: 40, step: 0.5, start: 5 }, { label: 'CaCl₂, hot pack', unit: 'g', min: 1, max: 40, step: 0.1, start: 5 }], hint: 'Heat needed q = mcΔT, with m = water plus salt. Then moles = q/ΔH.',
    questions: [
      q('lab4-q1', '50 mL each of 1 M HCl and 1 M NaOH warm by ΔT when mixed. With 100 mL of each, the rise is', ['ΔT/2', 'ΔT', '2ΔT', '4ΔT'], 1, 'Twice the heat goes into twice the mass, so the rise is the same.'),
      q('lab4-q2', 'Ammonium nitrate dissolves by itself although it absorbs heat. This is because', ['ΔH is negative', 'the entropy of the system increases', 'the solution is ideal', 'the water is warm'], 1, 'ΔG = ΔH − TΔS. The ions become more disordered, so TΔS outweighs the positive ΔH.'),
    ],
  },
}
