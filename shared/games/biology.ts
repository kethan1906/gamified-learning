import { rng } from '../random'
import { f, game, near, verdict, type Level } from './types'

/* ------------------------------------------------------------------ Cell Explorer */
export type CellKind = 'animal' | 'plant'
export const PARTS = {
  nucleus: ['Nucleus', 'holds the DNA and sends out messenger RNA'],
  mitochondrion: ['Mitochondrion', 'makes ATP by aerobic respiration'],
  rough: ['Rough endoplasmic reticulum', 'carries ribosomes that make proteins for export and for membranes'],
  golgi: ['Golgi apparatus', 'modifies, sorts and packs proteins into vesicles'],
  lysosome: ['Lysosome', 'digests worn-out parts and swallowed material with acid enzymes'],
  centriole: ['Centrosome', 'its pair of centrioles organises the spindle in animal cells'],
  membrane: ['Cell membrane', 'controls what enters and leaves the cell'],
  chloroplast: ['Chloroplast', 'captures light and makes sugar'],
  vacuole: ['Large vacuole', 'stores sap and presses outwards to keep the cell firm'],
  wall: ['Cell wall', 'a stiff cellulose coat that stops the cell bursting in water'],
} as const
export type PartId = keyof typeof PARTS
export const CELL_PARTS: Record<CellKind, PartId[]> = { animal: ['nucleus', 'mitochondrion', 'rough', 'golgi', 'lysosome', 'centriole', 'membrane'], plant: ['nucleus', 'chloroplast', 'mitochondrion', 'golgi', 'vacuole', 'wall', 'rough'] }
export interface CellTask { kind: CellKind; jobs: { text: string; part: PartId }[]; order?: boolean }
/** Structures carry numbers, not names, and the numbers change from level to level. */
export const cellNumbers = (d: CellTask): PartId[] => rng(d.kind + d.jobs.map((j) => j.part).join()).shuffle(CELL_PARTS[d.kind])
const cellLevel = (id: string, title: string, difficulty: 1 | 2 | 3, data: CellTask, brief: string, hint: string): Level<CellTask> => { const n = cellNumbers(data); return { id, title, difficulty, data, brief, hint, given: [data.kind === 'animal' ? 'Animal cell' : 'Plant cell', `${data.jobs.length} jobs`], solution: data.jobs.map((j) => n.indexOf(j.part)) } }
const JOBS: Record<PartId, string[]> = {
  nucleus: ['A gene must be copied into messenger RNA', 'Chromatin is packed here'], mitochondrion: ['The cell is running out of ATP', 'Pyruvate must be fully oxidised'], rough: ['An enzyme that will be exported must be put together', 'Ribosomes fixed to a membrane are needed'],
  golgi: ['Finished proteins need sorting and packing', 'Sugar chains must be added to proteins in a stack of flat sacs'], lysosome: ['A worn-out organelle must be broken down', 'A swallowed bacterium must be digested'], centriole: ['A spindle must be organised for division'], membrane: ['Sodium ions must be pumped out of the cell'],
  chloroplast: ['Light must be turned into chemical energy', 'Carbon dioxide must be fixed into sugar'], vacuole: ['The cell must be kept firm by turgor pressure'], wall: ['The cell sits in pure water and must not burst'],
}
export const cell = game<CellTask>({
  id: 'cell', name: 'Cell Explorer', topic: 'cell.cell-organelles', tagline: 'Fly through a living cell and send each job to the right place.', run: 'Send the jobs',
  goals: ['Recognise organelles by their form', 'Match each organelle to its work', 'Follow a protein from gene to exit'],
  ideas: [
    { title: 'Form follows function', text: 'Folded inner membranes give a mitochondrion a large surface for making ATP. Look for the folds.' },
    { title: 'The export route', text: 'Nucleus, rough endoplasmic reticulum, Golgi, vesicle, membrane. Every secreted protein goes this way.' },
    { title: 'Plant or animal', text: 'Only the plant cell has a wall, chloroplasts and one large central vacuole. Centrioles belong to the animal cell.' },
  ],
  how: ['Drag to turn the cell and pinch or scroll to fly in.', 'Each structure has a number instead of a name.', 'Select a job, then tap the structure that does it, or choose its number.', 'Send the jobs. The names appear afterwards.'],
  formulas: [['Endomembrane system', 'endoplasmic reticulum, Golgi, lysosomes and vacuoles'], ['Own DNA and 70S ribosomes', 'mitochondria and chloroplasts']],
  levels: [
    cellLevel('cell-1', 'Animal cell', 1, { kind: 'animal', jobs: [{ text: JOBS.nucleus[0], part: 'nucleus' }, { text: JOBS.mitochondrion[0], part: 'mitochondrion' }, { text: JOBS.lysosome[0], part: 'lysosome' }] }, 'Three jobs are waiting. Send each to the structure that does it.', 'The nucleus is the largest body. The mitochondria are oval, with folds inside.'),
    cellLevel('cell-2', 'Plant cell', 1, { kind: 'plant', jobs: [{ text: JOBS.chloroplast[0], part: 'chloroplast' }, { text: JOBS.vacuole[0], part: 'vacuole' }, { text: JOBS.wall[0], part: 'wall' }] }, 'Three jobs that only a plant cell has a place for.', 'Look for green discs, the large clear space, and the box round the cell.'),
    cellLevel('cell-3', 'Export route', 2, { kind: 'animal', order: true, jobs: [{ text: 'Step 1: the gene for insulin is copied', part: 'nucleus' }, { text: 'Step 2: the protein is put together', part: 'rough' }, { text: 'Step 3: it is trimmed, sorted and packed', part: 'golgi' }, { text: 'Step 4: the vesicle empties outside', part: 'membrane' }] }, 'Follow insulin from its gene to the blood.', 'Ribosomes sit on a folded membrane next to the nucleus. The Golgi is a stack of curved sacs.'),
    cellLevel('cell-4', 'Division and defence', 2, { kind: 'animal', jobs: [{ text: JOBS.centriole[0], part: 'centriole' }, { text: JOBS.lysosome[1], part: 'lysosome' }, { text: JOBS.membrane[0], part: 'membrane' }, { text: JOBS.mitochondrion[1], part: 'mitochondrion' }] }, 'Four jobs, harder to spot.', 'The centrioles are two short barrels at right angles.'),
    cellLevel('cell-5', 'Day in the leaf', 3, { kind: 'plant', jobs: [{ text: JOBS.chloroplast[1], part: 'chloroplast' }, { text: JOBS.mitochondrion[1], part: 'mitochondrion' }, { text: JOBS.golgi[1], part: 'golgi' }, { text: JOBS.rough[1], part: 'rough' }, { text: JOBS.nucleus[1], part: 'nucleus' }] }, 'Five jobs in a leaf cell. Two of the structures look alike at first.', 'Chloroplasts are green and hold stacks. Mitochondria are smaller, with folds.'),
  ],
  make: (r, difficulty) => { const kind = r.pick(['animal', 'plant'] as const), parts = r.shuffle(CELL_PARTS[kind]).slice(0, 2 + difficulty); return cellLevel('cell-x', 'Rapid dispatch', difficulty, { kind, jobs: parts.map((part) => ({ part, text: r.pick(JOBS[part]) })) }, 'Send each job to the structure that does it.', 'Look at the form first: folds, stacks, barrels, discs.') },
  controls: (d) => d.jobs.map((j) => ({ kind: 'pick', label: j.text, options: CELL_PARTS[d.kind].map((_, i) => String(i + 1)), start: -1 })),
  judge: (d, move) => {
    const n = cellNumbers(d), right = d.jobs.filter((j, i) => n[move[i]] === j.part).length
    return verdict(100 * right / d.jobs.length, ['Every job is done', `${right} of ${d.jobs.length} jobs reached the right place`], d.jobs.map((j, i) => { const got = n[move[i]]; return `${j.text}: ${PARTS[j.part][0]}, number ${n.indexOf(j.part) + 1}. It ${PARTS[j.part][1]}.${got === j.part ? '' : ` You sent it to the ${PARTS[got]?.[0].toLowerCase() ?? 'wrong place'}.`}` }))
  },
})

/* ------------------------------------------------------------------ Heart Voyage */
export const STATIONS = [
  ['Vena cava', 'brings used blood from the body'], ['Right atrium', 'receives it'], ['Tricuspid valve', 'stops it flowing back into the right atrium'], ['Right ventricle', 'pumps it to the lungs'],
  ['Pulmonary artery', 'the artery that carries blood poor in oxygen'], ['Lungs', 'load the blood with oxygen'], ['Pulmonary vein', 'the vein that carries blood rich in oxygen'], ['Left atrium', 'receives it'],
  ['Mitral valve', 'stops it flowing back into the left atrium'], ['Left ventricle', 'has the thickest wall and pumps to the whole body'], ['Aorta', 'carries it out to the body'],
] as const
export type Voyage = { ask: 'route'; from: number; stops: number } | { ask: 'output'; litres: number; rate?: number } | { ask: 'oxygen'; at: number[] }
/** The choices for a route come in a fixed mixed order, so that their place gives nothing away. */
export const STATION_ORDER = [5, 9, 1, 10, 3, 7, 0, 8, 4, 2, 6]
const heartLevel = (id: string, title: string, difficulty: 1 | 2 | 3, data: Voyage, brief: string, hint: string, given: string[], solution: number[]): Level<Voyage> => ({ id, title, difficulty, data, brief, hint, given, solution })
const route = (id: string, title: string, difficulty: 1 | 2 | 3, from: number, stops: number, brief: string, hint: string) => heartLevel(id, title, difficulty, { ask: 'route', from, stops }, brief, hint, [`You are in the ${STATIONS[from][0].toLowerCase()}`, `${stops} stops ahead`], Array.from({ length: stops }, (_, i) => STATION_ORDER.indexOf((from + 1 + i) % 11)))
const RICH = (i: number) => i >= 6
export const heart = game<Voyage>({
  id: 'heart', name: 'Heart Voyage', topic: 'human.circulation-and-the-heart', tagline: 'You are one red blood cell. Find your way through the heart.', run: 'Beat',
  goals: ['Trace double circulation in order', 'Tell which vessels carry oxygenated blood', 'Work out cardiac output'],
  ideas: [
    { title: 'Two pumps, side by side', text: 'The right side sends blood to the lungs. The left side sends it to the body. Blood passes through the heart twice on each trip round.' },
    { title: 'Arteries leave, veins return', text: 'The names tell direction, not oxygen. The pulmonary artery carries blood poor in oxygen.' },
    { title: 'One-way doors', text: 'Valves open and shut by pressure alone. Lub is the closing of the valves between atria and ventricles, and dub of those at the arteries.' },
  ],
  how: ['You ride with a red blood cell, seen from the front. The right side of the heart is on your left.', 'Plan the next stops in order.', 'Press Beat. The cell travels your route and turns back at the first wrong turn.', 'Its colour shows oxygen: dark before the lungs, bright after.'],
  formulas: [['Cardiac output = stroke volume × heart rate', 'about 70 mL × 72 per minute = 5 L per minute'], ['One cardiac cycle ≈ 0.8 s', 'at 75 beats a minute']],
  levels: [
    route('heart-1', 'To the lungs', 1, 0, 4, 'You have just come back from the body. Plan the way to the pulmonary artery.', 'Atrium, valve, ventricle, artery.'),
    route('heart-2', 'Home and out', 1, 5, 5, 'You are in the lungs. Plan the way to the aorta.', 'Veins bring blood back to the heart, also from the lungs. Give the last two chambers and the vessel after them too.'),
    heartLevel('heart-3', 'Rich or poor?', 2, { ask: 'oxygen', at: [4, 6, 0, 9] }, 'Decide for each place whether the blood in it is rich or poor in oxygen.', 'Everything after the lungs and before the body is rich.', ['Four places'], [1, 0, 1, 0]),
    heartLevel('heart-4', 'Enough for a runner', 2, { ask: 'output', litres: 15 }, 'A runner needs 15 L of blood a minute. Set a heart rate and a stroke volume that deliver it.', 'Rate × volume = 15 000 mL per minute.', ['Rate 40 to 200 per minute', 'Stroke volume 40 to 130 mL'], [150, 100]),
    route('heart-5', 'Full circle', 3, 2, 8, 'Start at the tricuspid valve and plan eight stops.', 'Say the whole loop aloud from the vena cava first.'),
  ],
  make: (r, difficulty) => {
    if (difficulty === 1) { const from = r.int(0, 10); return route('heart-x', 'Next stops', 1, from, 3, 'Plan the next three stops.', 'Body, right side, lungs, left side, body.') }
    if (difficulty === 2) { const at = r.shuffle([0, 1, 3, 4, 6, 7, 9, 10]).slice(0, 4); return heartLevel('heart-x', 'Rich or poor?', 2, { ask: 'oxygen', at }, 'Is the blood in each place rich or poor in oxygen?', 'After the lungs it is rich, until it reaches the body.', ['Four places'], at.map((i) => (RICH(i) ? 0 : 1))) }
    return route('heart-x', 'Long voyage', 3, r.int(0, 10), 7, 'Plan the next seven stops.', 'Body, right side, lungs, left side, body.')
  },
  controls: (d) => (d.ask === 'route' ? Array.from({ length: d.stops }, (_, i) => ({ kind: 'pick', label: `Stop ${i + 1}`, options: STATION_ORDER.map((s) => STATIONS[s][0]), start: -1 }))
    : d.ask === 'oxygen' ? d.at.map((i) => ({ kind: 'pick', label: STATIONS[i][0], options: ['Rich in oxygen', 'Poor in oxygen'], start: -1 }))
      : [d.rate ? { kind: 'dial', label: 'Heart rate', unit: 'per min', min: d.rate, max: d.rate, step: 1, start: d.rate } : { kind: 'dial', label: 'Heart rate', unit: 'per min', min: 40, max: 200, step: 1, start: 72 }, { kind: 'dial', label: 'Stroke volume', unit: 'mL', min: 40, max: 130, step: 1, start: 70 }]),
  judge: (d, move) => {
    if (d.ask === 'output') { const L = move[0] * move[1] / 1000; return verdict(near(L / d.litres - 1, 0.02, 0.6), ['The runner keeps going', L > d.litres ? 'More than needed' : 'Not enough blood'], [`Output = ${f(move[0])} × ${f(move[1])} mL = ${f(L)} L per minute. ${f(d.litres)} L was needed.`, 'At rest the heart gives about 5 L a minute. Training raises the stroke volume, so an athlete has a slower pulse at rest.']) }
    if (d.ask === 'oxygen') { const ok = d.at.filter((i, k) => (move[k] === 0) === RICH(i)).length; return verdict(100 * ok / d.at.length, ['All four are right', `${ok} of ${d.at.length} are right`], d.at.map((i) => `${STATIONS[i][0]}: ${RICH(i) ? 'rich' : 'poor'} in oxygen. It ${STATIONS[i][1].replace(/^the (artery|vein) that /, '')}.`)) }
    const want = Array.from({ length: d.stops }, (_, i) => (d.from + 1 + i) % 11)
    let ok = 0
    while (ok < d.stops && STATION_ORDER[move[ok]] === want[ok]) ok++
    return verdict(100 * ok / d.stops, ['The whole way', ok ? `Lost after ${ok} stop${ok === 1 ? '' : 's'}` : 'A wrong turn at the start'], [`The way: ${want.map((i) => STATIONS[i][0]).join(' → ')}.`, 'Body, right side, lungs, left side, body: two trips through the heart in every full circuit.', ...(ok < d.stops ? [`After the ${STATIONS[(d.from + ok) % 11][0].toLowerCase()} comes the ${STATIONS[want[ok]][0].toLowerCase()}: it ${STATIONS[want[ok]][1].replace(/^the (artery|vein) that /, '')}.`] : [])])
  },
})

/* ------------------------------------------------------------------ Gene Garden */
export interface Look { name: string; color: string; tall: number; round?: boolean }
interface Trait { name: string; parents: string[]; looks: Look[]; look: (genes: string) => number; note: string }
/** Genes are pairs of letters; the capital one comes first. */
const pair = (a: string, b: string) => [a, b].sort((x, y) => (x.toLowerCase() === y.toLowerCase() ? (x < y ? -1 : 1) : x < y ? -1 : 1)).join('')
export const TRAITS: Record<string, Trait> = {
  height: { name: 'Pea height: T tall, t dwarf', parents: ['TT', 'Tt', 'tt'], looks: [{ name: 'Tall', color: '#ff8fb0', tall: 1 }, { name: 'Dwarf', color: '#ff8fb0', tall: 0.42 }], look: (g) => (g.includes('T') ? 0 : 1), note: 'T is dominant, so one T is enough to make a plant tall.' },
  snapdragon: { name: 'Snapdragon colour: R and r', parents: ['RR', 'Rr', 'rr'], looks: [{ name: 'Red', color: '#e2283c', tall: 0.8 }, { name: 'Pink', color: '#ff9db4', tall: 0.8 }, { name: 'White', color: '#ffffff', tall: 0.8 }], look: (g) => ({ RR: 0, Rr: 1, rr: 2 })[g]!, note: 'Neither colour is dominant, so Rr is pink. This is incomplete dominance.' },
  seeds: { name: 'Pea seeds: R round, r wrinkled; Y yellow, y green', parents: ['RRYY', 'RrYy', 'Rryy', 'rrYy', 'rryy'], looks: [{ name: 'Round yellow', color: '#ffd23f', tall: 0.7, round: true }, { name: 'Round green', color: '#5fc46a', tall: 0.7, round: true }, { name: 'Wrinkled yellow', color: '#ffd23f', tall: 0.7 }, { name: 'Wrinkled green', color: '#5fc46a', tall: 0.7 }], look: (g) => (g.slice(0, 2).includes('R') ? 0 : 2) + (g.slice(2).includes('Y') ? 0 : 1), note: 'The two pairs are on different chromosomes and are shared out independently.' },
}
/** The sixteen squares of the cross: every gamete of one parent with every gamete of the other. */
export const offspring = (p: string, q: string) => {
  const gametes = (g: string) => (g.length === 2 ? [g[0], g[1], g[0], g[1]] : [g[0] + g[2], g[0] + g[3], g[1] + g[2], g[1] + g[3]])
  return gametes(p).flatMap((a) => gametes(q).map((b) => [...a].map((x, i) => pair(x, b[i])).join('')))
}
export interface Cross { trait: keyof typeof TRAITS; target: number[]; noHybrid?: boolean }
export const shares = (d: Cross, p: number, q: number) => { const t = TRAITS[d.trait], out = t.looks.map(() => 0); for (const g of offspring(t.parents[p], t.parents[q])) out[t.look(g)]++; return out }
const crossLevel = (id: string, title: string, difficulty: 1 | 2 | 3, trait: string, p: number, q: number, brief: string, hint: string, noHybrid = false): Level<Cross> => { const data: Cross = { trait, target: [], ...(noHybrid && { noHybrid }) }; data.target = shares(data, p, q); const t = TRAITS[trait]; return { id, title, difficulty, data, brief, hint, given: [t.name, `Wanted: ${t.looks.flatMap((l, i) => (data.target[i] ? [`${data.target[i]} ${l.name.toLowerCase()}`] : [])).join(', ')} of 16`], solution: [p, q] } }
export const gene = game<Cross>({
  id: 'gene', name: 'Gene Garden', topic: 'genetics.inheritance', tagline: 'Choose two parents. The garden grows their children.', run: 'Grow the garden',
  goals: ['Work out gametes and a Punnett square', 'Read a genotype back from a ratio', 'Tell dominance from incomplete dominance'],
  ideas: [
    { title: 'One allele from each parent', text: 'A parent has two alleles and passes on one, chosen by chance. The two children alleles make the new genotype.' },
    { title: 'Ratios are clues', text: '3 : 1 means both parents were hybrids. 1 : 1 means a hybrid crossed with a pure recessive: the test cross.' },
    { title: 'Two pairs at once', text: 'Genes on different chromosomes are shared out independently. Two double hybrids give 9 : 3 : 3 : 1.' },
  ],
  how: ['The order asks for a garden with certain numbers of each kind.', 'Choose the genes of both parents.', 'Grow the garden. Its sixteen plants are the sixteen squares of the cross.', 'Compare the garden with the order.'],
  formulas: [['Tt × Tt → 3 : 1', 'dominant to recessive'], ['Tt × tt → 1 : 1', 'test cross'], ['RrYy × RrYy → 9 : 3 : 3 : 1', 'independent assortment'], ['Rr × Rr → 1 : 2 : 1', 'incomplete dominance']],
  levels: [
    crossLevel('gene-1', 'Three to one', 1, 'height', 1, 1, 'Grow a garden with 12 tall and 4 dwarf plants.', 'Dwarf plants are tt, so each parent must carry t.'),
    crossLevel('gene-2', 'Test cross', 1, 'height', 1, 2, 'Grow equal numbers of tall and dwarf plants.', 'One parent gives only t. What must the other be?'),
    crossLevel('gene-3', 'A blend', 2, 'snapdragon', 0, 2, 'The order is for nothing but pink snapdragons.', 'Every child must be Rr, so each parent can give only one kind of allele.'),
    crossLevel('gene-4', 'Nine, three, three, one', 2, 'seeds', 1, 1, 'Grow all four kinds of seed in the ratio 9 : 3 : 3 : 1.', 'Both parents must carry every allele.'),
    crossLevel('gene-5', 'Name the parents', 3, 'seeds', 2, 3, 'Equal numbers of all four kinds, but no parent may be a double hybrid.', 'One parent supplies the variety in shape and the other in colour.', true),
  ],
  make: (r, difficulty) => {
    const trait = difficulty === 1 ? 'height' : difficulty === 2 ? 'snapdragon' : 'seeds', n = TRAITS[trait].parents.length
    let p = r.int(0, n - 1), q = r.int(0, n - 1)
    while (TRAITS[trait].looks.length > 1 && shares({ trait, target: [] }, p, q).filter(Boolean).length < 2) { p = r.int(0, n - 1); q = r.int(0, n - 1) }
    return crossLevel('gene-x', 'Garden order', difficulty, trait, p, q, 'Choose parents that give this garden.', 'Start from the plants that show only recessive alleles.')
  },
  controls: (d) => ['First parent', 'Second parent'].map((label) => ({ kind: 'pick', label, options: TRAITS[d.trait].parents, start: -1 })),
  judge: (d, [p, q]) => {
    const t = TRAITS[d.trait], got = shares(d, p, q), off = got.reduce((sum, n, i) => sum + Math.abs(n - d.target[i]), 0) / 2
    const banned = d.noHybrid && [p, q].includes(TRAITS.seeds.parents.indexOf('RrYy'))
    const list = (n: number[]) => t.looks.map((l, i) => `${n[i]} ${l.name.toLowerCase()}`).join(', ')
    return verdict(banned ? 60 : near(off, 0, 12), ['The garden matches the order', banned ? 'Right garden, but one parent is a double hybrid' : `${off} of 16 plants are of the wrong kind`], [`${t.parents[p]} × ${t.parents[q]} gives ${list(got)}.`, `The order was ${list(d.target)}.`, t.note])
  },
})
