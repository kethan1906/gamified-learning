import { f, game, near, step, verdict, type Level } from './types'

/* ------------------------------------------------------------------ Molecule Forge: VSEPR */
export const SHAPES = ['Linear', 'Trigonal planar', 'Bent', 'Tetrahedral', 'Trigonal pyramidal', 'Trigonal bipyramidal', 'See-saw', 'T-shaped', 'Octahedral', 'Square pyramidal', 'Square planar'] as const
export const HYBRIDS = ['sp', 'sp²', 'sp³', 'sp³d', 'sp³d²'] as const
export interface Molecule { formula: string; centre: string; ligand: string; bonds: number; lone: number; shape: (typeof SHAPES)[number]; valence: number; order: number; note: string }
const mol = (formula: string, centre: string, ligand: string, bonds: number, lone: number, shape: Molecule['shape'], valence: number, order: number, note: string): Molecule => ({ formula, centre, ligand, bonds, lone, shape, valence, order, note })
export const MOLECULES = [
  mol('CH₄', 'C', 'H', 4, 0, 'Tetrahedral', 4, 1, 'All angles are 109.5°.'),
  mol('NH₃', 'N', 'H', 3, 1, 'Trigonal pyramidal', 5, 1, 'The lone pair pushes the bonds together, to about 107°.'),
  mol('H₂O', 'O', 'H', 2, 2, 'Bent', 6, 1, 'Two lone pairs squeeze the angle to about 104.5°.'),
  mol('BF₃', 'B', 'F', 3, 0, 'Trigonal planar', 3, 1, 'Three pairs lie flat, 120° apart.'),
  mol('CO₂', 'C', 'O', 2, 0, 'Linear', 4, 2, 'A double bond counts as one region of electrons.'),
  mol('SO₂', 'S', 'O', 2, 1, 'Bent', 6, 2, 'Three regions, one of them a lone pair.'),
  mol('PCl₅', 'P', 'Cl', 5, 0, 'Trigonal bipyramidal', 5, 1, 'The bonds along the axis are longer than those round the middle.'),
  mol('SF₄', 'S', 'F', 4, 1, 'See-saw', 6, 1, 'The lone pair takes a place round the middle, where there is more room.'),
  mol('ClF₃', 'Cl', 'F', 3, 2, 'T-shaped', 7, 1, 'Both lone pairs sit round the middle.'),
  mol('XeF₂', 'Xe', 'F', 2, 3, 'Linear', 8, 1, 'Three lone pairs round the middle leave the atoms in a line.'),
  mol('SF₆', 'S', 'F', 6, 0, 'Octahedral', 6, 1, 'Six equal bonds at 90°.'),
  mol('BrF₅', 'Br', 'F', 5, 1, 'Square pyramidal', 7, 1, 'One corner of the octahedron is a lone pair.'),
  mol('XeF₄', 'Xe', 'F', 4, 2, 'Square planar', 8, 1, 'The two lone pairs sit opposite each other.'),
]
const molLevel = (id: string, title: string, difficulty: 1 | 2 | 3, formula: string): Level<Molecule> => {
  const m = MOLECULES.find((x) => x.formula === formula)!
  return { id, title, difficulty, data: m, brief: `Build ${m.formula}: count the lone pairs on ${m.centre}, then name its hybridisation and shape.`, hint: `${m.centre} has ${m.valence} outer electrons. Each ${m.ligand} uses ${m.order}. What is left forms lone pairs.`, given: [`${m.bonds} atoms of ${m.ligand} round ${m.centre}`, `${m.centre} has ${m.valence} outer electrons`, m.order === 2 ? 'Double bonds' : 'Single bonds'], solution: [m.lone, HYBRIDS.indexOf(HYBRIDS[m.bonds + m.lone - 2]), SHAPES.indexOf(m.shape)] }
}
export const molecule = game<Molecule>({
  id: 'molecule', name: 'Molecule Forge', topic: 'bonding.vsepr-hybridisation-and-molecular-shape', tagline: 'Add electron pairs and watch them push each other into shape.', run: 'Set the molecule',
  goals: ['Count bonding and lone pairs', 'Predict shape from electron repulsion', 'Match hybridisation to the number of regions'],
  ideas: [
    { title: 'Pairs keep apart', text: 'Electron pairs round an atom repel, so they take up the places farthest from each other.' },
    { title: 'Lone pairs push harder', text: 'A lone pair belongs to one atom only and spreads out. It presses the bonds together.' },
    { title: 'Shape names atoms only', text: 'Lone pairs decide where the atoms go, but the name of the shape describes the atoms alone.' },
  ],
  how: ['The atoms are already in place. Decide how many lone pairs the centre has.', 'Watch the pairs push each other to new places as you add them.', 'Name the hybridisation and the shape.', 'Drag to turn the molecule and look from every side.'],
  formulas: [['regions = bonded atoms + lone pairs', '2: sp, 3: sp², 4: sp³, 5: sp³d, 6: sp³d²'], ['lone pairs = (outer electrons − electrons used in bonds)/2', 'for a neutral molecule']],
  levels: [molLevel('molecule-1', 'Methane', 1, 'CH₄'), molLevel('molecule-2', 'Ammonia', 1, 'NH₃'), molLevel('molecule-3', 'Water', 1, 'H₂O'), molLevel('molecule-4', 'Sulphur dioxide', 2, 'SO₂'), molLevel('molecule-5', 'Sulphur tetrafluoride', 3, 'SF₄'), molLevel('molecule-6', 'Xenon tetrafluoride', 3, 'XeF₄')],
  make: (r, difficulty) => { const list = { 1: ['CH₄', 'NH₃', 'H₂O', 'BF₃'], 2: ['CO₂', 'SO₂', 'PCl₅', 'SF₆'], 3: ['SF₄', 'ClF₃', 'XeF₂', 'BrF₅', 'XeF₄'] }[difficulty]; return molLevel('molecule-x', 'Unknown shape', difficulty, r.pick(list)) },
  controls: () => [{ kind: 'pick', label: 'Lone pairs on the centre', options: ['0', '1', '2', '3'], start: 0 }, { kind: 'pick', label: 'Hybridisation', options: [...HYBRIDS], start: 0 }, { kind: 'pick', label: 'Shape', options: [...SHAPES], start: 0 }],
  judge: (d, [lone, hyb, shape]) => {
    const right = [lone === d.lone, hyb === d.bonds + d.lone - 2, SHAPES[shape] === d.shape], used = d.bonds * d.order
    return verdict((right[0] ? 40 : 0) + (right[1] ? 30 : 0) + (right[2] ? 30 : 0), ['That is the molecule', right[0] ? 'Right pairs, but look at the names again' : 'Count the electrons again'], [
      `${d.centre} has ${d.valence} outer electrons and uses ${used} in bonds. ${d.valence - used} are left: ${d.lone} lone pair${d.lone === 1 ? '' : 's'}. ${right[0] ? 'You had that.' : `You chose ${lone}.`}`,
      `${d.bonds} atoms + ${d.lone} lone pairs = ${d.bonds + d.lone} regions, so the hybridisation is ${HYBRIDS[d.bonds + d.lone - 2]}. ${right[1] ? 'You had that.' : `You chose ${HYBRIDS[hyb]}.`}`,
      `Shape: ${d.shape.toLowerCase()}. ${right[2] ? 'You had that.' : `You chose ${SHAPES[shape].toLowerCase()}.`} ${d.note}`,
    ])
  },
})

/* ------------------------------------------------------------------ Quantum Leap: Bohr model */
export interface Leap { Z: number; from: number; to: number; mode: 'absorb' | 'ionise' | 'emit'; nm?: number }
export const ion = (Z: number) => ['', 'H', 'He⁺', 'Li²⁺'][Z]
export const bohr = (Z: number, n: number) => -13.6 * Z * Z / (n * n)
const jump = (d: Leap) => (d.mode === 'ionise' ? -bohr(d.Z, d.from) : Math.abs(bohr(d.Z, d.to) - bohr(d.Z, d.from)))
export const wavelength = (eV: number) => 1240 / eV
const leapLevel = (id: string, title: string, difficulty: 1 | 2 | 3, data: Leap, brief: string, hint: string): Level<Leap> => ({
  id, title, difficulty, data: data.mode === 'emit' ? { ...data, nm: Math.round(wavelength(jump(data))) } : data, brief, hint,
  given: [`${ion(data.Z)}, Z = ${data.Z}`, data.mode === 'emit' ? `Light wanted: ${Math.round(wavelength(jump(data)))} nm` : `Electron at n = ${data.from}`, ...(data.mode === 'emit' ? ['hc = 1240 eV nm'] : [])],
  solution: data.mode === 'emit' ? [data.from - 2, data.to - 1] : [step(jump(data) + (data.mode === 'ionise' ? 0.02 : 0), 0.01)],
})
export const leap = game<Leap>({
  id: 'leap', name: 'Quantum Leap', topic: 'atom.bohr-model-and-hydrogen-spectrum', tagline: 'An electron takes the exact photon, or none at all.', run: 'Fire the photon',
  goals: ['Find the energy of a Bohr level', 'Work out the photon for a jump up or down', 'Link energy, wavelength and series'],
  ideas: [
    { title: 'Only certain levels', text: 'The electron of hydrogen can have energy −13.6/n² eV and nothing between. Zero means free.' },
    { title: 'All or nothing', text: 'A photon is absorbed only if its energy equals the gap between two levels. Otherwise it passes straight through.' },
    { title: 'Falling makes light', text: 'When the electron drops, it gives out one photon that carries the difference. Drops to n = 2 make the visible lines.' },
  ],
  how: ['The electron waits on its ring.', 'To lift it, set a photon with exactly the energy of the gap.', 'To make light, choose the level it falls from and the level it lands on.', 'A photon of the wrong energy leaves the atom unchanged.'],
  formulas: [['E(n) = −13.6 Z²/n² eV', 'energy of level n'], ['E(photon) = E(high) − E(low)', 'for a jump either way'], ['λ(nm) = 1240/E(eV)', 'wavelength of the photon']],
  levels: [
    leapLevel('leap-1', 'First step', 1, { Z: 1, from: 1, to: 2, mode: 'absorb' }, 'Lift the electron of hydrogen from n = 1 to n = 2.', 'E₂ − E₁ = 13.6 × (1 − 1/4).'),
    leapLevel('leap-2', 'Red light', 1, { Z: 1, from: 3, to: 2, mode: 'emit' }, 'Make the atom give out red light of 656 nm. Choose the start and the landing.', 'Visible lines of hydrogen all land on n = 2.'),
    leapLevel('leap-3', 'Set it free', 2, { Z: 1, from: 2, to: 0, mode: 'ionise' }, 'Free the electron from n = 2 with as little energy to spare as you can.', 'A free electron has energy zero.'),
    leapLevel('leap-4', 'Into the ultraviolet', 2, { Z: 1, from: 4, to: 1, mode: 'emit' }, 'Give out ultraviolet light of 97 nm.', 'Find the energy from 1240/λ first. Is it more than a drop to n = 2 can give?'),
    leapLevel('leap-5', 'Heavier nucleus', 3, { Z: 2, from: 2, to: 4, mode: 'absorb' }, 'The ion is He⁺ now. Lift its electron from n = 2 to n = 4.', 'Every energy is Z² = 4 times larger than in hydrogen.'),
  ],
  make: (r, difficulty) => {
    if (difficulty === 2) { const to = r.int(1, 3), from = to + r.int(1, 2), d: Leap = { Z: 1, from, to, mode: 'emit' }; return leapLevel('leap-x', 'Spectral line', 2, d, `Give out light of ${Math.round(wavelength(jump(d)))} nm.`, 'E = 1240/λ. Then find two levels with that gap.') }
    const from = r.int(1, 3), to = from + r.int(1, 3), Z = difficulty === 3 ? r.int(2, 3) : 1
    return leapLevel('leap-x', 'Lift off', difficulty, { Z, from, to, mode: 'absorb' }, `Lift the electron of ${ion(Z)} from n = ${from} to n = ${to}.`, 'Use E(n) = −13.6 Z²/n² for both levels.')
  },
  controls: (d) => (d.mode === 'emit'
    ? [{ kind: 'pick', label: 'Falls from', options: ['n = 2', 'n = 3', 'n = 4', 'n = 5', 'n = 6'], start: 0 }, { kind: 'pick', label: 'Lands on', options: ['n = 1', 'n = 2', 'n = 3', 'n = 4', 'n = 5'], start: 0 }]
    : [{ kind: 'dial', label: 'Photon energy', unit: 'eV', min: 0, max: d.Z > 1 ? 125 : 14, step: 0.01, start: 5 }]),
  judge: (d, move) => {
    if (d.mode === 'emit') {
      const from = move[0] + 2, to = move[1] + 1, E = from > to ? bohr(1, from) - bohr(1, to) : 0, nm = E ? wavelength(E) : 0
      return verdict(from <= to ? 0 : near(nm / d.nm! - 1, 0.01, 0.5), ['That is the line', from <= to ? 'It has to fall to a lower level' : 'Wrong colour'], [
        `The light you want carries 1240/${d.nm} = ${f(1240 / d.nm!)} eV.`,
        from <= to ? `n = ${from} to n = ${to} is not a drop, so no light comes out.` : `n = ${from} to n = ${to}: 13.6 × (1/${to * to} − 1/${from * from}) = ${f(E)} eV, which is ${f(nm, 0)} nm.`,
      ])
    }
    const E = move[0], want = jump(d), over = E - want, loose = Math.max(0.03, want * 0.004)
    const score = d.mode === 'ionise' ? (over < -0.005 ? 40 * near(over, 0, want) / 100 : near(over, want * 0.03, want)) : near(over, loose, want * 0.4)
    return verdict(score, [d.mode === 'ionise' ? 'The electron is free' : 'Absorbed', 'It passed straight through'], [
      `E(${d.from}) = −13.6 × ${d.Z * d.Z}/${d.from ** 2} = ${f(bohr(d.Z, d.from))} eV.${d.mode === 'absorb' ? ` E(${d.to}) = −13.6 × ${d.Z * d.Z}/${d.to ** 2} = ${f(bohr(d.Z, d.to))} eV.` : ''}`,
      `Energy needed: ${f(want)} eV. Your photon carried ${f(E)} eV.`,
      ...(d.mode === 'ionise' && over > 0 ? [`The spare ${f(over)} eV became kinetic energy of the electron.`] : []),
    ])
  },
})
