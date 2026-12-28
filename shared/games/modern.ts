import { f, game, near, step, verdict, type Difficulty, type Level } from './types'

/* ------------------------------------------------------------------ Light Catcher: the photoelectric effect */
export const METALS = [['Caesium', 2.14], ['Sodium', 2.3], ['Lithium', 2.5], ['Magnesium', 3.7], ['Zinc', 4.3], ['Platinum', 5.6]] as const
export interface Photo { ask: 'threshold' | 'stop' | 'colour' | 'metal'; phi: number; nm: number; volts: number }
const energy = (nm: number) => 1240 / nm
const metalName = (phi: number) => METALS.find((m) => m[1] === phi)?.[0] ?? 'Metal'
const photoLevel = (id: string, title: string, difficulty: Difficulty, ask: Photo['ask'], metal: number, nm: number, brief: string, hint: string, bright = false): Level<Photo> => {
  const phi = METALS[metal][1], volts = Number((energy(nm) - phi).toFixed(2)), data: Photo = { ask, phi, nm, volts }
  return { id, title, difficulty, data, brief, hint, given: ['hc = 1240 eV nm', ...(ask === 'metal' ? METALS.map(([n, w]) => `${n} ${w} eV`) : [`${METALS[metal][0]}, work function ${phi} eV`]), ...(ask === 'stop' || ask === 'metal' ? [`Light of ${nm} nm`] : []), ...(ask === 'colour' || ask === 'metal' ? [`Fastest electrons: ${f(volts)} eV`] : []), ...(bright ? ['The lamp is twice as bright as before'] : [])], solution: [ask === 'threshold' ? Math.floor(1240 / phi) : ask === 'stop' ? step(volts, 0.01) : ask === 'colour' ? nm : metal] }
}
export const photo = game<Photo>({
  id: 'photo', name: 'Light Catcher', topic: 'dual.photoelectric-effect', tagline: 'Red light can shine all day and free nothing. One violet photon is enough.', run: 'Switch on the lamp',
  goals: ['Compare the energy of a photon with the work function', 'Find the stopping voltage', 'Explain why brightness does not change the speed of the electrons'],
  ideas: [
    { title: 'One photon, one electron', text: 'An electron takes a whole photon or nothing. If the photon carries less than the work function, no electron comes out.' },
    { title: 'What is left over', text: 'The energy above the work function becomes kinetic energy of the electron.' },
    { title: 'Brighter means more, not faster', text: 'More light brings more photons and more electrons. Only a shorter wavelength makes them faster.' },
  ],
  how: ['Turn the wavelength into photon energy: E = 1240/λ.', 'Subtract the work function.', 'The stopping voltage in volts equals the kinetic energy in electronvolts.', 'Switch on the lamp and watch whether electrons cross the tube.'],
  formulas: [['E(eV) = 1240/λ(nm)', 'energy of a photon'], ['K(max) = hf − φ', "Einstein's equation"], ['eV₀ = K(max)', 'stopping voltage']],
  levels: [
    photoLevel('photo-1', 'First electron', 1, 'threshold', 1, 539, 'Find the longest wavelength that still frees electrons from sodium.', 'At the threshold the photon carries exactly the work function.'),
    photoLevel('photo-2', 'Hold them back', 1, 'stop', 0, 400, 'Violet light of 400 nm falls on caesium. Which voltage just stops the fastest electrons?', 'K = 1240/400 − 2.14.'),
    photoLevel('photo-3', 'Turn up the lamp', 2, 'stop', 2, 350, 'Lithium under ultraviolet of 350 nm, and somebody has doubled the brightness. Find the stopping voltage.', 'Does brightness appear in Einstein\'s equation?', true),
    photoLevel('photo-4', 'Tune the colour', 2, 'colour', 3, 280, 'Choose the light that gives electrons of the energy shown from magnesium.', 'Add the work function to the kinetic energy first.'),
    photoLevel('photo-5', 'Name the metal', 3, 'metal', 4, 250, 'An unlabelled plate is lit with 250 nm. Which metal is it?', 'φ = photon energy − kinetic energy.'),
  ],
  make: (r, difficulty) => { const metal = r.int(difficulty === 3 ? 1 : 0, 4), nm = r.int(20, Math.floor(1100 / METALS[metal][1] / 10)) * 10; return photoLevel('photo-x', 'Lab test', difficulty, difficulty === 1 ? 'stop' : difficulty === 2 ? 'colour' : 'metal', metal, nm, difficulty === 1 ? 'Find the stopping voltage.' : difficulty === 2 ? 'Find the wavelength that gives electrons of this energy.' : 'Name the metal of the plate.', 'Photon energy = work function + kinetic energy.') },
  controls: (d) => [d.ask === 'metal' ? { kind: 'pick', label: 'Metal', options: METALS.map((m) => m[0]), start: 0 } : d.ask === 'stop' ? { kind: 'dial', label: 'Stopping voltage', unit: 'V', min: 0, max: 6, step: 0.01, start: 0 } : { kind: 'dial', label: 'Wavelength', unit: 'nm', min: 150, max: 750, step: 1, start: 700 }],
  judge: (d, [x]) => {
    const E = energy(d.ask === 'stop' || d.ask === 'metal' ? d.nm : x), K = E - d.phi, first = `Photon energy: 1240/${f(d.ask === 'stop' || d.ask === 'metal' ? d.nm : x)} = ${f(E)} eV. Work function: ${d.ask === 'metal' ? `${f(E)} − ${f(d.volts)} = ${f(E - d.volts)}` : f(d.phi)} eV.`
    if (d.ask === 'metal') return verdict(METALS[x][1] === d.phi ? 100 : near(METALS[x][1] - d.phi, 0, 3) * 0.6, ['Identified', 'A different metal'], [first, `${metalName(d.phi)} has that work function. ${METALS[x][1] === d.phi ? 'You had it.' : `You chose ${METALS[x][0].toLowerCase()}, with ${METALS[x][1]} eV.`}`])
    if (d.ask === 'threshold') { const top = 1240 / d.phi; return verdict(x > top + 0.5 ? near(x - top, 0, 200) * 0.4 : near(top - x, 6, 200), ['Electrons just come free', x > top ? 'Nothing comes out' : 'They come out, but longer waves would do'], [first, `Longest wavelength: 1240/${f(d.phi)} = ${f(top, 1)} nm. You chose ${f(x)} nm.`]) }
    if (d.ask === 'stop') return verdict(near(x - d.volts, 0.03, 0.9), ['Just stopped', x < d.volts ? 'Some still get across' : 'Stopped, with voltage to spare'], [first, `Stopping voltage: ${f(E)} − ${f(d.phi)} = ${f(d.volts)} V. You set ${f(x)} V.`, 'Brightness changes how many electrons come out, not how fast they are.'])
    return verdict(near(K - d.volts, 0.04, 1), ['The right colour', K < 0 ? 'Nothing comes out' : K < d.volts ? 'Too slow' : 'Too fast'], [first, `Kinetic energy: ${f(Math.max(0, K))} eV. Wanted: ${f(d.volts)} eV.`, `λ = 1240/(${f(d.phi)} + ${f(d.volts)}) = ${f(d.nm)} nm.`])
  },
})

/* ------------------------------------------------------------------ Vault Logic: logic gates */
export const GATES = ['AND', 'OR', 'NAND', 'NOR', 'XOR'] as const
export type Gate = (typeof GATES)[number]
const act = (g: Gate, a: number, b: number) => ({ AND: a & b, OR: a | b, NAND: 1 - (a & b), NOR: 1 - (a | b), XOR: a ^ b })[g]
/** Two gates read the keys A and B. The third reads those two and drives the lock. A single gate uses only the third. */
export interface Vault { single: boolean; fixed: (Gate | null)[]; stock: Gate[]; want: number[]; rule: string }
export const ROWS = [[0, 0], [0, 1], [1, 0], [1, 1]] as const
export const vaultGates = (d: Vault, move: number[]): Gate[] => { let k = 0; return d.fixed.map((x) => x ?? d.stock[move[k++]]) }
export const vaultOut = (d: Vault, gates: Gate[], a: number, b: number) => { if (d.single) return { x: a, y: b, z: act(gates[0], a, b) }; const x = act(gates[0], a, b), y = act(gates[1], a, b); return { x, y, z: act(gates[2], x, y) } }
const table = (d: Vault, gates: Gate[]) => ROWS.map(([a, b]) => vaultOut(d, gates, a, b).z)
const vaultLevel = (id: string, title: string, difficulty: Difficulty, d: Omit<Vault, 'want'>, gates: Gate[], brief: string, hint: string): Level<Vault> => { const data = { ...d, want: table({ ...d, want: [] }, gates) }; return { id, title, difficulty, data, brief, hint, given: [`Opens for A B = ${ROWS.filter((_, i) => data.want[i]).map((r) => r.join('')).join(', ')}`, `Stays shut for ${ROWS.filter((_, i) => !data.want[i]).map((r) => r.join('')).join(', ')}`, `In stock: ${d.stock.join(', ')}`], solution: gates.flatMap((g, i) => (d.fixed[i] ? [] : [d.stock.indexOf(g)])) } }
const ALL = [...GATES]
export const vault = game<Vault>({
  id: 'vault', name: 'Vault Logic', topic: 'devices.logic-gates', tagline: 'Two keys, a few gates, and one table of truth that opens the door.', run: 'Test all four keys',
  goals: ['Read and build truth tables', 'Combine gates into a new function', 'Build any function from NAND or NOR alone'],
  ideas: [
    { title: 'Six words of one language', text: 'AND needs both, OR needs at least one, XOR needs exactly one. NAND and NOR are AND and OR turned over.' },
    { title: 'Bubbles and De Morgan', text: 'NOT (A AND B) is the same as (NOT A) OR (NOT B). NOT (A OR B) is (NOT A) AND (NOT B).' },
    { title: 'Universal gates', text: 'NAND alone can build every other gate. So can NOR.' },
  ],
  how: ['The door has a rule: for which keys it must open.', 'Fill the empty sockets with gates.', 'The two left gates read the keys. The right gate reads the two left ones.', 'All four pairs of keys are tried. Every one must be right.'],
  formulas: [['(A·B)′ = A′ + B′', 'De Morgan'], ['(A + B)′ = A′·B′', 'De Morgan'], ['A ⊕ B = (A + B)·(A·B)′', 'XOR from three gates']],
  levels: [
    vaultLevel('vault-1', 'One key only', 1, { single: true, fixed: [null], stock: ALL, rule: 'exactly one key' }, ['XOR'], 'One gate. The door opens when exactly one of the keys is turned.', 'Which gate says no to both 00 and 11?'),
    vaultLevel('vault-2', 'Never both', 1, { single: true, fixed: [null], stock: ALL, rule: 'not both keys' }, ['NAND'], 'One gate. The door opens unless both keys are turned.', 'It is AND turned over.'),
    vaultLevel('vault-3', 'Build an XOR', 2, { single: false, fixed: ['OR', null, null], stock: ['AND', 'OR', 'NAND', 'NOR'], rule: 'exactly one key' }, ['OR', 'NAND', 'AND'], 'XOR is out of stock. Build it from three other gates.', 'At least one key, and not both.'),
    vaultLevel('vault-4', 'Keys that agree', 2, { single: false, fixed: [null, null, 'OR'], stock: ['AND', 'OR', 'NAND', 'NOR'], rule: 'both keys alike' }, ['AND', 'NOR', 'OR'], 'Open when both keys are in the same position.', 'One gate for 11, one for 00, and OR to join them.'),
    vaultLevel('vault-5', 'Only two kinds left', 3, { single: false, fixed: [null, null, null], stock: ['OR', 'NAND', 'NOR'], rule: 'both keys' }, ['NAND', 'NAND', 'NOR'], 'The door needs both keys, but no AND gate is left.', 'NOR of two equal signals turns the signal over.'),
  ],
  make: (r, difficulty) => {
    for (;;) {
      const single = difficulty === 1, stock = difficulty === 3 ? r.shuffle(ALL).slice(0, 3) : ALL, gates = Array.from({ length: single ? 1 : 3 }, () => r.pick(stock)), fixedAt = gates.map((g, i) => (difficulty === 2 && i === 0 ? g : null)), d = { single, fixed: fixedAt, stock, rule: 'the table' }, want = table({ ...d, want: [] }, gates), idle = table({ ...d, want: [] }, vaultGates({ ...d, want: [] }, gates.map(() => 0)))
      if (want.some(Boolean) && !want.every(Boolean) && String(idle) !== String(want)) return vaultLevel('vault-x', 'New lock', difficulty, d, gates, 'Fill the sockets so that the door follows its table.', 'Work backwards from the last gate.')
    }
  },
  controls: (d) => d.fixed.flatMap((x, i) => (x ? [] : [{ kind: 'pick' as const, label: d.single ? 'Gate' : ['Upper gate', 'Lower gate', 'Last gate'][i], options: [...d.stock], start: 0 }])),
  judge: (d, move) => {
    const gates = vaultGates(d, move), out = table(d, gates), good = out.filter((x, i) => x === d.want[i]).length
    return verdict([0, 10, 30, 55, 100][good], ['The vault is open', `${good} of 4 key pairs are right`], [
      d.single ? `Your gate: ${gates[0]}.` : `Your circuit: (A ${gates[0]} B) ${gates[2]} (A ${gates[1]} B).`,
      `Output for 00, 01, 10, 11: ${out.join(', ')}. The door needs ${d.want.join(', ')}.`,
      ...(good < 4 ? [`Look at A B = ${ROWS[out.findIndex((x, i) => x !== d.want[i])].join('')} first.`] : []),
    ])
  },
})
