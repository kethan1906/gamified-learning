import { f, game, near, step, verdict, type Difficulty, type Level } from './types'

/* ------------------------------------------------------------------ Battery Builder: galvanic cells */
/** Standard reduction potentials at 298 K, in volts. */
export const PLATES = [['Mg', 'Mg²⁺', -2.36], ['Al', 'Al³⁺', -1.66], ['Zn', 'Zn²⁺', -0.76], ['Fe', 'Fe²⁺', -0.44], ['Ni', 'Ni²⁺', -0.25], ['Cu', 'Cu²⁺', 0.34], ['Ag', 'Ag⁺', 0.8]] as const
export interface Battery { target: number; anode: number | null; cathode: number | null; nernst: boolean; dilute: number }
export const cellVolts = (a: number, c: number) => PLATES[c][2] - PLATES[a][2]
const nernst = (a: number, c: number, anodeM: number, cathodeM: number) => cellVolts(a, c) - 0.0591 / 2 * Math.log10(anodeM / cathodeM)
const names = PLATES.map(([m]) => m)
const batteryLevel = (id: string, title: string, difficulty: Difficulty, a: number, c: number, brief: string, hint: string, o: { a?: boolean; c?: boolean; conc?: number } = {}): Level<Battery> => {
  const target = Number((o.conc ? nernst(a, c, 1, o.conc) : cellVolts(a, c)).toFixed(3)), data: Battery = { target, anode: o.a || o.conc ? a : null, cathode: o.c || o.conc ? c : null, nernst: Boolean(o.conc), dilute: o.conc ?? 1 }
  return { id, title, difficulty, data, brief, hint, given: [`Voltage wanted ${f(target, 3)} V`, ...(o.conc ? [`${PLATES[a][0]} | ${PLATES[a][1]} (1 M) || ${PLATES[c][1]} | ${PLATES[c][0]}`, `E°(cell) = ${f(cellVolts(a, c))} V`, 'n = 2, 298 K'] : [...(o.a ? [`Negative plate: ${PLATES[a][0]}`] : []), ...(o.c ? [`Positive plate: ${PLATES[c][0]}`] : []), ...PLATES.map(([m, , e]) => `${m} ${f(e)} V`)])], solution: o.conc ? [o.conc] : [...(o.a ? [] : [a]), ...(o.c ? [] : [c])] }
}
export const battery = game<Battery>({
  id: 'battery', name: 'Battery Builder', topic: 'redox.galvanic-cells-and-the-nernst-equation', tagline: 'Two metals, two solutions, and a motor that needs the right voltage.', run: 'Connect the wire',
  goals: ['Pick the anode and the cathode from reduction potentials', 'Calculate the voltage of a cell', 'Use the Nernst equation for other concentrations'],
  ideas: [
    { title: 'A tug of war for electrons', text: 'The metal with the lower reduction potential gives its electrons away. It is the anode, the negative plate, and it dissolves.' },
    { title: 'Subtract, never multiply', text: 'E°(cell) = E°(cathode) − E°(anode). Do not multiply potentials by the number of electrons.' },
    { title: 'Concentration shifts the balance', text: 'Fewer ions to plate out at the cathode means a lower voltage, by 0.0591/n volts for every factor of ten.' },
  ],
  how: ['Read the voltage the motor needs.', 'Choose the plates so that the difference of their potentials fits.', 'On later levels, set the concentration instead.', 'Connect the wire. Electrons run from the anode to the cathode.'],
  formulas: [['E° = E°(cathode) − E°(anode)', 'both as reduction potentials'], ['E = E° − (0.0591/n) log Q', 'Nernst equation at 298 K'], ['Q = [anode ions]/[cathode ions]', 'for two ions of charge 2+']],
  levels: [
    batteryLevel('battery-1', 'Daniell cell', 1, 2, 5, 'The motor runs on 1.10 V. The zinc plate is in place. Choose the other one.', 'E°(cathode) = 1.10 + (−0.76).', { a: true }),
    batteryLevel('battery-2', 'Both plates', 1, 3, 6, 'Now choose both plates to give 1.24 V.', 'Look for two potentials that are 1.24 V apart.'),
    batteryLevel('battery-3', 'Strongest pair', 2, 0, 6, 'The big motor needs 3.16 V, the most this shelf can give.', 'Take the two ends of the list.'),
    batteryLevel('battery-4', 'Water it down', 2, 2, 5, 'A sensor needs a little less than a full Daniell cell. Dilute the copper solution until it fits.', 'Q = 1/[Cu²⁺]. Each factor of ten takes 0.0296 V.', { conc: 0.1 }),
    batteryLevel('battery-5', 'Fine tuning', 3, 3, 5, 'An iron and copper cell must give the voltage shown. Find the copper concentration.', 'log Q = (E° − E) × 2/0.0591.', { conc: 0.02 }),
  ],
  make: (r, difficulty) => {
    if (difficulty === 3) return batteryLevel('battery-x', 'Calibration', 3, ...r.pick([[2, 5], [3, 5], [0, 5], [2, 4]] as [number, number][]), 'Set the concentration at the cathode that gives this voltage.', 'log Q = (E° − E) × 2/0.0591.', { conc: r.pick([0.01, 0.02, 0.05, 0.1, 0.2, 0.5]) })
    const a = r.int(0, 4), c = r.int(Math.max(a + 1, 1), 6)
    return batteryLevel('battery-x', 'New motor', difficulty, a, c, 'Choose the plates for this voltage.', 'E° = E°(cathode) − E°(anode).', difficulty === 1 ? { a: true } : {})
  },
  controls: (d) => (d.nernst ? [{ kind: 'dial', label: `Concentration of ${PLATES[d.cathode!][1]}`, unit: 'M', min: 0.001, max: 2, step: 0.001, start: 1 }] : [...(d.anode === null ? [{ kind: 'pick' as const, label: 'Negative plate (anode)', options: [...names], start: 6 }] : []), ...(d.cathode === null ? [{ kind: 'pick' as const, label: 'Positive plate (cathode)', options: [...names], start: 0 }] : [])]),
  judge: (d, move) => {
    if (d.nernst) { const E = nernst(d.anode!, d.cathode!, 1, move[0]), log = (cellVolts(d.anode!, d.cathode!) - d.target) * 2 / 0.0591; return verdict(near(E - d.target, 0.0022, 0.06), ['The needle is on the mark', E > d.target ? 'Too much voltage' : 'Too little voltage'], [`log Q = (${f(cellVolts(d.anode!, d.cathode!))} − ${f(d.target, 3)}) × 2/0.0591 = ${f(log)}.`, `[${PLATES[d.cathode!][1]}] = 10^−${f(log)} = ${f(10 ** -log, 3)} M. You set ${f(move[0], 3)} M, which gives ${f(E, 3)} V.`]) }
    let k = 0; const a = d.anode ?? move[k++], c = d.cathode ?? move[k], E = cellVolts(a, c)
    return verdict(E <= 0 ? 0 : near(E - d.target, 0.004, 1.2), ['The motor runs', a === c ? 'Two equal plates give nothing' : E < 0 ? 'Swap the plates: the current runs backwards' : E > d.target ? 'Too much voltage' : 'Too little voltage'], [
      `E° = E°(${PLATES[c][0]}) − E°(${PLATES[a][0]}) = ${f(PLATES[c][2])} − (${f(PLATES[a][2])}) = ${f(E)} V. The motor needs ${f(d.target)} V.`,
      E > 0 ? `${PLATES[a][0]} gives electrons and dissolves. ${PLATES[c][1]} takes them and plates out as ${PLATES[c][0]}.` : 'A cell only runs by itself when E° is positive.',
    ])
  },
})

/* ------------------------------------------------------------------ Dose Timer: first-order decay */
export interface Dose { ask: 'time' | 'half'; half: number; start: number; target: number; twice: boolean; k: boolean; after: number }
/** What is left after `t` hours. With `twice`, an equal second dose is given after one half-life. */
export const doseLeft = (d: Dose, t: number, half = d.half) => d.start * 0.5 ** (t / half) + (d.twice && t >= half ? d.start * 0.5 ** ((t - half) / half) : 0)
const doseTime = (d: Dose) => (d.twice ? d.half * (1 + Math.log2(1.5 * d.start / d.target)) : d.half * Math.log2(d.start / d.target))
const doseLevel = (id: string, title: string, difficulty: Difficulty, d: Partial<Dose> & { half: number; start: number; target: number }, brief: string, hint: string): Level<Dose> => {
  const data: Dose = { ask: 'time', twice: false, k: false, after: 0, ...d }
  if (data.ask === 'half') data.after = Number(doseTime(data).toFixed(1))
  return { id, title, difficulty, data, brief, hint, solution: [step(data.ask === 'half' ? data.after / Math.log2(data.start / data.target) : doseTime(data), 0.05)], given: [`Dose ${f(data.start)} mg`, data.ask === 'half' ? `${f(data.target)} mg left after ${f(data.after)} h` : data.k ? `k = ${f(Math.LN2 / data.half, 4)} per hour` : `Half-life ${f(data.half)} h`, ...(data.twice ? [`Second dose of ${f(data.start)} mg after one half-life`] : []), ...(data.ask === 'half' ? [] : [`Wait until ${f(data.target)} mg is left`]), 'First-order decay'] }
}
export const dose = game<Dose>({
  id: 'dose', name: 'Dose Timer', topic: 'kinetics.half-life-and-first-order-decay', tagline: 'Every half-life halves what is left, however much there was.', run: 'Start the clock',
  goals: ['Use half-lives to predict what remains', 'Move between rate constant and half-life', 'Add up overlapping doses'],
  ideas: [
    { title: 'The same share each time', text: 'In a first-order reaction the rate is proportional to what is left. So each half-life removes half, never a fixed amount.' },
    { title: 'Half-life does not care', text: 't½ = 0.693/k. The starting amount does not appear in it.' },
    { title: 'Between the halves', text: 'For amounts that are not neat halves, use logarithms: t = t½ × log₂(N₀/N).' },
  ],
  how: ['Read the dose and the amount that has to be left.', 'Count half-lives, or use logarithms.', 'Set the time and start the clock.', 'Molecules vanish at random, yet the total follows the curve.'],
  formulas: [['N = N₀ (½)^(t/t½)', 'what is left'], ['t½ = 0.693/k', 'half-life'], ['t = (2.303/k) log(N₀/N)', 'time to fall from N₀ to N']],
  levels: [
    doseLevel('dose-1', 'Three halves', 1, { half: 4, start: 400, target: 50 }, 'The next dose is safe once only 50 mg is left. When is that?', '400, 200, 100, 50.'),
    doseLevel('dose-2', 'Not a neat number', 1, { half: 6, start: 300, target: 100 }, 'Wait until a third is left.', 'log₂ 3 = 1.585.'),
    doseLevel('dose-3', 'From the rate constant', 2, { half: 5, start: 500, target: 80, k: true }, 'This time you know only the rate constant.', 't = (1/k) ln(N₀/N).'),
    doseLevel('dose-4', 'New medicine', 2, { half: 3.5, start: 250, target: 60, ask: 'half' }, 'Nobody has measured the half-life. Work it out from one blood test.', 'How many half-lives have passed? Divide the time by that number.'),
    doseLevel('dose-5', 'Second dose', 3, { half: 8, start: 200, target: 50, twice: true }, 'A second dose followed after exactly one half-life. When does the total fall to 50 mg?', 'Just after the second dose there are 100 + 200 mg.'),
  ],
  make: (r, difficulty) => { const half = r.int(2, 12), start = r.int(2, 10) * 50, target = Math.round(start / r.pick(difficulty === 1 ? [2, 4, 8] : [3, 5, 6, 7])); return doseLevel('dose-x', 'Next patient', difficulty, { half, start, target, k: difficulty === 2, ask: difficulty === 3 && r.int(0, 1) ? 'half' : 'time', twice: false }, 'Set the value the nurse needs.', 't = t½ × log₂(N₀/N).') },
  controls: (d) => [{ kind: 'dial', label: d.ask === 'half' ? 'Half-life' : 'Time', unit: 'h', min: 0.5, max: 60, step: 0.05, start: 1 }],
  judge: (d, [x]) => {
    const left = d.ask === 'half' ? doseLeft(d, d.after, x) : doseLeft(d, x), off = left / d.target - 1, n = Math.log2(d.start / d.target)
    return verdict(near(off, 0.03, 0.9), ['Exactly on time', d.ask === 'half' ? off > 0 ? 'That half-life is too long' : 'That half-life is too short' : off > 0 ? 'Too early' : 'Too late'], d.ask === 'half'
      ? [`${f(d.start)}/${f(d.target)} = ${f(d.start / d.target)}, which is ${f(n)} half-lives.`, `t½ = ${f(d.after)}/${f(n)} = ${f(d.after / n)} h. You set ${f(x)} h.`]
      : [...(d.k ? [`t½ = 0.693/k = ${f(d.half)} h.`] : []), d.twice ? `After the second dose ${f(d.start * 1.5)} mg are present. From there it takes ${f(Math.log2(1.5 * d.start / d.target))} half-lives.` : `Half-lives needed: log₂(${f(d.start)}/${f(d.target)}) = ${f(n)}.`, `Time: ${f(doseTime(d))} h. At ${f(x)} h you had ${f(left, 1)} mg.`])
  },
})
