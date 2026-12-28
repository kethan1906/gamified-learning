import { f, game, near, RAD, step, verdict, type Difficulty, type Level } from './types'

/* ------------------------------------------------------------------ Cone Slicer: conic sections */
/** `half` is the half angle of the cone. A cut tilted by β from the horizontal has eccentricity sin β / cos(half). */
export interface Conic { half: number; e: number; ask: string }
export const eccentricity = (half: number, tilt: number) => Math.sin(tilt * RAD) / Math.cos(half * RAD)
export const curveName = (e: number) => (e < 0.005 ? 'circle' : e < 0.99 ? 'ellipse' : e <= 1.01 ? 'parabola' : 'hyperbola')
const conicLevel = (id: string, title: string, difficulty: Difficulty, half: number, e: number, given: string, brief: string, hint: string): Level<Conic> => ({ id, title, difficulty, data: { half, e, ask: given }, brief, hint, given: [`Half angle of the cone ${half}°`, given], solution: [step(Math.asin(e * Math.cos(half * RAD)) / RAD, 0.1)] })
export const conic = game<Conic>({
  id: 'conic', name: 'Cone Slicer', topic: 'coordinate.parabola-ellipse-and-hyperbola', tagline: 'One cone, one blade, and every curve in the chapter.', run: 'Cut the cone',
  goals: ['See the circle, ellipse, parabola and hyperbola as cuts of one cone', 'Link the angle of the cut to the eccentricity', 'Find the eccentricity from the axes of a curve'],
  ideas: [
    { title: 'Four curves, one family', text: 'A level cut is a circle. Tilt it and the circle stretches into an ellipse. Parallel to the side it opens into a parabola. Steeper still, it cuts both halves: a hyperbola.' },
    { title: 'Eccentricity', text: 'e says how far a curve is from a circle: 0 for a circle, below 1 for an ellipse, exactly 1 for a parabola, above 1 for a hyperbola.' },
    { title: 'Focus and directrix', text: 'Every point of a conic is e times as far from the focus as from the directrix.' },
  ],
  how: ['Work out the eccentricity of the curve you need.', 'Find the tilt of the blade: sin β = e cos(half angle).', 'Set the blade and cut.', 'Turn the cone and look at the curve from every side.'],
  formulas: [['e = sin β / cos α', 'α is the half angle of the cone, β the tilt of the cut'], ['e = √(1 − b²/a²)', 'ellipse'], ['e = √(1 + b²/a²)', 'hyperbola']],
  levels: [
    conicLevel('conic-1', 'Level cut', 1, 30, 0, 'Curve wanted: circle', 'Cut a perfect circle.', 'The eccentricity of a circle is 0.'),
    conicLevel('conic-2', 'Open curve', 1, 30, 1, 'Curve wanted: parabola', 'Cut a parabola. The blade must run parallel to the side of the cone.', 'The side makes 90° − α with the horizontal.'),
    conicLevel('conic-3', 'Gentle ellipse', 2, 35, 0.5, 'e = 0.5', 'Cut an ellipse of eccentricity 0.5.', 'sin β = 0.5 × cos 35°.'),
    conicLevel('conic-4', 'From an equation', 2, 40, 0.8, 'x²/25 + y²/9 = 1', 'Cut an ellipse with the shape of this equation.', 'a = 5 and b = 3. Find e first.'),
    conicLevel('conic-5', 'Both halves', 3, 45, Math.sqrt(1 + 4 / 9), 'x²/9 − y²/4 = 1', 'Cut a hyperbola with the shape of this equation.', 'e = √(1 + b²/a²).'),
  ],
  make: (r, difficulty) => {
    const half = r.pick([25, 30, 35, 40, 45])
    if (difficulty === 1) { const e = r.pick([0.3, 0.4, 0.5, 0.6, 0.7, 1]); return conicLevel('conic-x', 'Order', 1, half, e, `e = ${e}`, `Cut ${e === 1 ? 'a parabola' : `an ellipse of eccentricity ${e}`}.`, 'sin β = e cos α.') }
    const a = r.int(4, 8), b = r.int(2, a - 1), hyper = difficulty === 3 && 1 + b * b / (a * a) < 0.97 / Math.cos(half * RAD) ** 2
    return conicLevel('conic-x', 'From an equation', difficulty, half, Math.sqrt(1 + (hyper ? 1 : -1) * b * b / (a * a)), `x²/${a * a} ${hyper ? '−' : '+'} y²/${b * b} = 1`, 'Cut a curve with the shape of this equation.', `e = √(1 ${hyper ? '+' : '−'} b²/a²).`)
  },
  controls: () => [{ kind: 'dial', label: 'Tilt of the blade', unit: '°', min: 0, max: 90, step: 0.1, start: 15 }],
  judge: (d, [tilt]) => {
    const e = eccentricity(d.half, tilt), want = Math.asin(Math.min(1, d.e * Math.cos(d.half * RAD))) / RAD, same = curveName(e) === curveName(d.e)
    return verdict(Math.min(near(tilt - want, 0.5, 14), same || (d.e > 0.005 && d.e < 0.99) ? 100 : 70), [`A ${curveName(d.e)}, as ordered`.replace('A ellipse', 'An ellipse'), `You cut ${curveName(e) === 'ellipse' ? 'an' : 'a'} ${curveName(e)} with e = ${f(e)}`], [
      `Eccentricity wanted: e = ${f(d.e, 3)}${d.ask.startsWith('x²') ? `, from ${d.ask}` : ''}.`,
      `sin β = e cos α = ${f(d.e, 3)} × cos ${d.half}° = ${f(d.e * Math.cos(d.half * RAD), 3)}, so β = ${f(want, 1)}°. You set ${f(tilt, 1)}°, which gives e = ${f(e, 3)}.`,
    ])
  },
})

/* ------------------------------------------------------------------ Land Under the Curve: definite integrals */
export const LANDS = {
  line: { text: 'y = 2x', y: (x: number) => 2 * x, F: (x: number) => x * x, anti: 'x²', max: 5 },
  square: { text: 'y = x²', y: (x: number) => x * x, F: (x: number) => x ** 3 / 3, anti: 'x³/3', max: 4 },
  root: { text: 'y = 3√x', y: (x: number) => 3 * Math.sqrt(x), F: (x: number) => 2 * x ** 1.5, anti: '2x^(3/2)', max: 6 },
  sine: { text: 'y = 4 sin x', y: (x: number) => 4 * Math.sin(x), F: (x: number) => -4 * Math.cos(x), anti: '−4 cos x', max: Math.PI },
  exp: { text: 'y = eˣ', y: (x: number) => Math.exp(x), F: (x: number) => Math.exp(x), anti: 'eˣ', max: 2.4 },
  between: { text: 'between y = 4x and y = x²', y: (x: number) => 4 * x - x * x, F: (x: number) => 2 * x * x - x ** 3 / 3, anti: '2x² − x³/3', max: 4 },
} as const
export type Land = keyof typeof LANDS
export interface Area { land: Land; from: number; area: number; to: number }
export const areaOf = (d: { land: Land; from: number }, b: number) => LANDS[d.land].F(b) - LANDS[d.land].F(d.from)
const areaLevel = (id: string, title: string, difficulty: Difficulty, land: Land, from: number, to: number, brief: string, hint: string): Level<Area> => { const area = Number(areaOf({ land, from }, to).toFixed(2)); return { id, title, difficulty, data: { land, from, area, to }, brief, hint, given: [land === 'between' ? `Land ${LANDS[land].text}` : `Edge: ${LANDS[land].text}`, `Starts at x = ${f(from)}`, `Area wanted ${f(area)}`], solution: [step(to, 0.01)] } }
export const area = game<Area>({
  id: 'area', name: 'Land Surveyor', topic: 'integrals.definite-integrals-and-area', tagline: 'Plant the fence where the land under the curve is exactly enough.', run: 'Measure the land',
  goals: ['Read a definite integral as an area', 'Find an antiderivative and put in the limits', 'Work back from an area to a limit'],
  ideas: [
    { title: 'A sum of thin strips', text: 'Cut the land into strips of width dx. Each has area y dx. Add them up and let the strips get thinner: that is the integral.' },
    { title: 'The shortcut', text: 'You never have to add the strips. If F′ = f, the area from a to b is F(b) − F(a).' },
    { title: 'Between two curves', text: 'Subtract the lower curve from the upper one and integrate the difference.' },
  ],
  how: ['The curve is the edge of the land. It starts at the left fence.', 'Find the antiderivative.', 'Solve F(b) − F(a) = area for b.', 'Set the right fence and measure. The strips rise one by one.'],
  formulas: [['∫ₐᵇ f(x) dx = F(b) − F(a)', 'where F′ = f'], ['∫ xⁿ dx = xⁿ⁺¹/(n + 1)', 'for n ≠ −1'], ['∫ sin x dx = −cos x', 'and ∫ eˣ dx = eˣ']],
  levels: [
    areaLevel('area-1', 'A triangle', 1, 'line', 0, 3, 'Start at the origin and fence off the area shown under y = 2x.', '∫ 2x dx = x².'),
    areaLevel('area-2', 'Under a parabola', 1, 'square', 0, 3, 'Fence off the area shown under y = x².', 'b³/3 = area.'),
    areaLevel('area-3', 'Not from zero', 2, 'root', 1, 4, 'The left fence stands at x = 1 this time.', '2b^(3/2) − 2 = area.'),
    areaLevel('area-4', 'One hill', 2, 'sine', 0, 2 * Math.PI / 3, 'Fence off the area shown under one arch of a sine curve.', '4(1 − cos b) = area.'),
    areaLevel('area-5', 'Between two rivers', 3, 'between', 0, 3, 'The land lies between y = 4x and y = x². Fence off the area shown.', 'Integrate 4x − x². You get a cubic: try whole numbers.'),
  ],
  make: (r, difficulty) => { const land = r.pick<Land>(difficulty === 1 ? ['line', 'square'] : difficulty === 2 ? ['root', 'exp', 'line'] : ['between', 'sine', 'root']), from = difficulty === 1 || land === 'between' || land === 'sine' ? 0 : r.pick(land === 'exp' ? [0, 0.5] : [0, 1]), to = Math.min(LANDS[land].max * 0.95, from + r.int(12, land === 'exp' ? 18 : 28) / 10); return areaLevel('area-x', 'New plot', difficulty, land, from, step(to, 0.1), 'Set the right fence for the area shown.', 'F(b) − F(a) = area.') },
  controls: (d) => [{ kind: 'dial', label: 'Right fence, x', unit: '', min: d.from, max: Number(LANDS[d.land].max.toFixed(2)), step: 0.01, start: Number((d.from + 0.5).toFixed(2)) }],
  judge: (d, [b]) => { const have = areaOf(d, b), L = LANDS[d.land]; return verdict(near(have / d.area - 1, 0.015, 0.6), ['The land is exactly enough', have < d.area ? 'Too little land' : 'Too much land'], [`Antiderivative: F(x) = ${L.anti}.`, `F(b) − F(${f(d.from)}) = ${f(d.area)} gives b = ${f(d.to)}.`, `Your fence at ${f(b)} encloses ${f(have)}.`]) },
})
