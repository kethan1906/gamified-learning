import { game, verdict, type Difficulty, type Level } from './types'

/* ------------------------------------------------------------------ Gene Reader: transcription and translation */
const U = 'UCAG', AA = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG'
export const ACIDS: Record<string, string> = { F: 'Phe', L: 'Leu', S: 'Ser', Y: 'Tyr', C: 'Cys', W: 'Trp', P: 'Pro', H: 'His', Q: 'Gln', R: 'Arg', I: 'Ile', M: 'Met', T: 'Thr', N: 'Asn', K: 'Lys', V: 'Val', A: 'Ala', D: 'Asp', E: 'Glu', G: 'Gly', '*': 'Stop' }
/** The standard genetic code. */
export const translate = (codon: string) => ACIDS[AA[U.indexOf(codon[0]) * 16 + U.indexOf(codon[1]) * 4 + U.indexOf(codon[2])]]
export const transcribe = (template: string) => [...template].map((b) => ({ A: 'U', T: 'A', G: 'C', C: 'G' })[b]).join('')
const BASES = ['A', 'U', 'G', 'C'], KINDS = ['Silent', 'Missense', 'Nonsense']
export interface Gene { ask: 'mrna' | 'acid' | 'both' | 'mutation'; template: string; coding: boolean; changed: string; options: string[] }
const kindOf = (a: string, b: string) => { const x = translate(transcribe(a)), y = translate(transcribe(b)); return y === x ? 0 : y === 'Stop' ? 2 : 1 }
const complement = (s: string) => [...s].map((b) => ({ A: 'T', T: 'A', G: 'C', C: 'G' })[b]).join('')
const POOL = ['Met', 'Phe', 'Gly', 'Lys', 'Trp', 'Ala', 'Ser', 'Stop', 'Val', 'Glu', 'Leu', 'His', 'Asp', 'Tyr', 'Pro', 'Thr', 'Arg', 'Cys', 'Gln', 'Asn', 'Ile']
const geneLevel = (id: string, title: string, difficulty: Difficulty, ask: Gene['ask'], template: string, brief: string, hint: string, o: { coding?: boolean; changed?: string } = {}): Level<Gene> => {
  const rna = transcribe(template), acids = rna.match(/.../g)!.map(translate), options = [...new Set([...acids, ...POOL])].slice(0, 6).sort(), data: Gene = { ask, template, coding: o.coding ?? false, changed: o.changed ?? '', options }
  const bases = [...rna].map((b) => BASES.indexOf(b)), picks = acids.map((a) => options.indexOf(a))
  return { id, title, difficulty, data, brief, hint, solution: ask === 'mrna' ? bases : ask === 'acid' ? picks : ask === 'both' ? [...bases, ...picks] : [picks[0], options.indexOf(translate(transcribe(o.changed!))) < 0 ? 0 : options.indexOf(translate(transcribe(o.changed!))), kindOf(template, o.changed!)], given: ask === 'acid' ? [`mRNA 5′-${rna.match(/.../g)!.join(' ')}-3′`, 'Codon table: open the hint'] : [data.coding ? `Coding strand 5′-${complement(template)}-3′` : `Template strand 3′-${template}-5′`, ...(ask === 'mutation' ? [`After the mutation 3′-${o.changed}-5′`] : [])] }
}
const mutate = (t: string, i: number, b: string) => t.slice(0, i) + b + t.slice(i + 1)
/** The two amino acids of a mutation level must both be on offer. */
const mutationLevel = (id: string, title: string, difficulty: Difficulty, template: string, changed: string, brief: string, hint: string) => { const l = geneLevel(id, title, difficulty, 'mutation', template, brief, hint, { changed }), a = translate(transcribe(template)), b = translate(transcribe(changed)), options = [...new Set([a, b, ...POOL])].slice(0, 6).sort(); l.data.options = options; l.solution = [options.indexOf(a), options.indexOf(b), kindOf(template, changed)]; return l }
export const reader = game<Gene>({
  id: 'reader', name: 'Gene Reader', topic: 'genetics.molecular-basis-of-inheritance', tagline: 'Copy the gene letter by letter, then build what it says.', run: 'Read the gene',
  goals: ['Transcribe a template strand into mRNA', 'Translate codons into amino acids', 'Tell silent, missense and nonsense mutations apart'],
  ideas: [
    { title: 'Copying with a new letter', text: 'RNA pairs with the template strand: A with U, T with A, G with C and C with G. RNA has uracil where DNA has thymine.' },
    { title: 'Three letters, one amino acid', text: 'The ribosome reads mRNA from 5′ to 3′ in groups of three. AUG means methionine and also start. UAA, UAG and UGA mean stop.' },
    { title: 'The code has spares', text: 'There are 64 codons for 20 amino acids, so many changes in the third letter make no difference.' },
  ],
  how: ['The template strand is read from its 3′ end, so the mRNA comes out from 5′ to 3′.', 'Choose the base that pairs with each letter.', 'Translate each codon.', 'Read the gene: RNA polymerase moves along and checks every pair.'],
  formulas: [['A → U, T → A, G → C, C → G', 'template DNA to mRNA'], ['coding strand = mRNA with T for U', 'the shortcut'], ['AUG start; UAA, UAG, UGA stop', 'worth learning by heart']],
  levels: [
    geneLevel('reader-1', 'Start signal', 1, 'mrna', 'TAC', 'Transcribe the first three letters of a gene.', 'T pairs with A, A pairs with U, C pairs with G.'),
    geneLevel('reader-2', 'Six letters', 1, 'mrna', 'CGATTA', 'Transcribe two codons. Watch out for the A.', 'DNA has no U and RNA has no T.'),
    geneLevel('reader-3', 'Translate', 2, 'acid', 'TACAAACCG', 'The ribosome has reached this mRNA. Name the three amino acids.', 'AUG is Met. UUU is Phe. All codons that start with GG are Gly.'),
    geneLevel('reader-4', 'From the coding strand', 2, 'both', 'TTC', 'You are given the coding strand. Write the mRNA and name its amino acid.', 'The mRNA is the coding strand with U in place of T. AAA and AAG are both Lys.', { coding: true }),
    mutationLevel('reader-5', 'Sickle cell', 3, 'CTC', 'CAC', 'One letter has changed in the gene for haemoglobin. Name both amino acids and the kind of mutation.', 'GAG is Glu. GUG is Val.'),
  ],
  make: (r, difficulty) => {
    const triple = () => Array.from({ length: 3 }, () => r.pick(['A', 'T', 'G', 'C'])).join('')
    if (difficulty === 1) return geneLevel('reader-x', 'Transcribe', 1, 'mrna', triple() + triple(), 'Transcribe this template.', 'A → U, T → A, G → C, C → G.')
    if (difficulty === 2) { const t = triple(); return geneLevel('reader-x', 'Copy and translate', 2, 'both', t, 'Write the mRNA codon and name its amino acid.', `${transcribe(t)} stands for ${translate(transcribe(t))}. Check the letters first.`) }
    const t = triple(), i = r.int(0, 2), c = mutate(t, i, r.pick(['A', 'T', 'G', 'C'].filter((b) => b !== t[i])))
    return mutationLevel('reader-x', 'Mutation', 3, t, c, 'Name both amino acids and the kind of mutation.', `${transcribe(t)} is ${translate(transcribe(t))}. ${transcribe(c)} is ${translate(transcribe(c))}.`)
  },
  controls: (d) => {
    const n = d.template.length / 3, bases = Array.from({ length: d.template.length }, (_, i) => ({ kind: 'pick' as const, label: `mRNA base ${i + 1}`, options: BASES, start: -1 })), acids = Array.from({ length: n }, (_, i) => ({ kind: 'pick' as const, label: `Amino acid ${n > 1 ? i + 1 : ''}`.trim(), options: d.options, start: -1 }))
    return d.ask === 'mrna' ? bases : d.ask === 'acid' ? acids : d.ask === 'both' ? [...bases, ...acids] : [{ kind: 'pick', label: 'Amino acid before', options: d.options, start: -1 }, { kind: 'pick', label: 'Amino acid after', options: d.options, start: -1 }, { kind: 'pick', label: 'Kind of mutation', options: KINDS, start: -1 }]
  },
  judge: (d, move) => {
    const rna = transcribe(d.template), acids = rna.match(/.../g)!.map(translate), want = d.ask === 'mrna' ? [...rna] : d.ask === 'acid' ? acids : d.ask === 'both' ? [...rna, ...acids] : [acids[0], translate(transcribe(d.changed)), KINDS[kindOf(d.template, d.changed)]]
    const said = move.map((m, i) => (d.ask === 'mrna' || (d.ask === 'both' && i < rna.length) ? BASES[m] : d.ask === 'mutation' && i === 2 ? KINDS[m] : d.options[m])), good = said.filter((x, i) => x === want[i]).length
    return verdict(100 * good / want.length - (good < want.length ? 21 : 0), ['Read without a mistake', `${good} of ${want.length} are right`], [
      `Template 3′-${d.template}-5′ gives mRNA 5′-${rna}-3′.`,
      d.ask === 'mutation' ? `${rna} is ${acids[0]}. ${transcribe(d.changed)} is ${want[1]}. That is a ${want[2].toLowerCase()} mutation.` : `${rna.match(/.../g)!.map((c, i) => `${c} is ${acids[i]}`).join(', ')}.`,
      ...(good < want.length ? [`You had ${said.join(' ')}.`] : []),
    ])
  },
})

/* ------------------------------------------------------------------ Kidney Run: the nephron */
export const SEGMENTS = [['Glomerulus', 'Blood pressure pushes water and small molecules through the filter. Cells and proteins stay behind.'], ['Proximal tubule', 'Takes back all the glucose and amino acids, and most of the water and salt.'], ['Descending limb', 'Lets water out into the salty medulla and keeps salt in.'], ['Ascending limb', 'Pumps salt out and is closed to water. It keeps the medulla salty.'], ['Distal tubule', 'Adjusts sodium, potassium and pH, under the control of aldosterone.'], ['Collecting duct', 'Takes back water when ADH opens its water channels.']] as const
const TASKS: [text: string, segment: number, why: string][] = [
  ['Filter the blood', 0, 'Filtration happens only at the glomerulus.'], ['Take back all the glucose', 1, 'Glucose is taken back in the proximal tubule by active transport.'], ['Take back most of the water and salt', 1, 'About 70% of both returns in the proximal tubule.'],
  ['Lose water but not salt', 2, 'The descending limb is open to water and nearly closed to salt.'], ['Pump out salt but keep water', 3, 'The ascending limb is closed to water and moves salt out.'], ['Respond to aldosterone', 4, 'Aldosterone makes the distal parts take back sodium.'],
  ['Make concentrated urine when ADH is high', 5, 'ADH opens water channels in the collecting duct.'], ['Hold back blood cells and proteins', 0, 'They are too large for the filter.'], ['Take back amino acids', 1, 'All useful small molecules return in the proximal tubule.'],
]
export interface Kidney { tasks: number[] }
const kidneyLevel = (id: string, title: string, difficulty: Difficulty, tasks: number[], brief: string, hint: string): Level<Kidney> => ({ id, title, difficulty, data: { tasks }, brief, hint, given: [`${tasks.length} jobs`, 'Tap a part or choose its number'], solution: tasks.map((t) => TASKS[t][1]) })
export const kidneyTasks = (d: Kidney) => d.tasks.map((t) => TASKS[t])
export const kidney = game<Kidney>({
  id: 'kidney', name: 'Kidney Run', topic: 'human.excretion-and-the-nephron', tagline: 'Follow one drop through the nephron. 180 litres go in each day and about 1.5 come out.', run: 'Send the drop',
  goals: ['Name the parts of a nephron in order', 'Say what each part takes back', 'Explain how urine is concentrated'],
  ideas: [
    { title: 'Filter everything, keep the good', text: 'The glomerulus filters by size, not by usefulness. The tubule then takes back what the body needs.' },
    { title: 'The salty loop', text: 'The two limbs of the loop of Henle work against each other. Salt leaves on the way up, and that pulls water out on the way down.' },
    { title: 'Hormones decide the end', text: 'ADH makes the collecting duct take back more water, so urine becomes less and stronger.' },
  ],
  how: ['Six numbered parts, in the order the fluid passes them.', 'For each job, choose the part that does it.', 'You can tap a part in the picture.', 'Send the drop and see where each job is done.'],
  formulas: [['excreted = filtered − reabsorbed + secreted', 'for any substance'], ['GFR ≈ 125 mL/min ≈ 180 L/day', 'in a healthy adult']],
  levels: [
    kidneyLevel('kidney-1', 'First pass', 1, [0, 1], 'Two jobs. Where are they done?', 'The fluid is filtered first. Useful molecules return at once.'),
    kidneyLevel('kidney-2', 'What stays behind', 1, [7, 2, 8], 'Three jobs at the start of the nephron.', 'One part sorts by size. The next takes back most of what is useful.'),
    kidneyLevel('kidney-3', 'Down and up', 2, [3, 4, 1], 'The two limbs of the loop are easy to mix up.', 'Water leaves on the way down, salt on the way up.'),
    kidneyLevel('kidney-4', 'Hormones', 2, [6, 5, 4], 'Where do the hormones act?', 'ADH acts on water, aldosterone on sodium.'),
    kidneyLevel('kidney-5', 'A hot day', 3, [0, 3, 4, 5, 6], 'You are sweating and have nothing to drink. Assign all five jobs.', 'Follow the drop from the filter to the duct.'),
  ],
  make: (r, difficulty) => kidneyLevel('kidney-x', 'Shift work', difficulty, r.shuffle(TASKS.map((_, i) => i)).slice(0, difficulty + 2), 'Assign each job to a part of the nephron.', 'Go through the parts in order: filter, proximal tubule, loop, distal tubule, duct.'),
  controls: (d) => kidneyTasks(d).map(([text]) => ({ kind: 'pick', label: text, options: ['1', '2', '3', '4', '5', '6'], start: -1 })),
  judge: (d, move) => { const t = kidneyTasks(d), good = t.filter((x, i) => x[1] === move[i]).length; return verdict(100 * good / t.length - (good < t.length ? 21 : 0), ['Every job is in the right place', `${good} of ${t.length} are right`], t.map(([text, s, why], i) => `${text}: ${s + 1}, ${SEGMENTS[s][0].toLowerCase()}. ${why}${move[i] === s ? '' : ` You chose ${move[i] + 1}, ${SEGMENTS[move[i]][0].toLowerCase()}.`}`)) },
})
