/** One supply of questions for practice, tests, revision and multiplayer, whatever they were made from. */
import type { Difficulty } from '../../shared/progression'
import { rng, type Rng } from '../../shared/random'
import { MOCKS } from '../../shared/tests'
import { CHAPTER_UNIT, topicById, unitById, unitsFor, type Exam, type SubjectId } from '../../shared/syllabus'
import { CHAPTERS } from '.'
import type { Db } from '../db'
import { FACTS } from './facts'
import { TEMPLATES } from './templates'

/** `options` is null for a numerical answer; then `answer` is the number, otherwise the index of the right option. */
export interface BankQuestion {
  id: string; unit: string; difficulty: Difficulty; prompt: string; options: string[] | null; answer: number; unitLabel?: string; explanation: string
  source?: string; year?: number
}
type Maker = { unit: string; key: string; numeric: boolean; make: (seed: string, asNumber: boolean) => BankQuestion }

const TYPO = (v: number | string, unit?: string) => `${typeof v === 'number' ? String(v).replace('-', '−') : v}${unit ? ` ${unit}` : ''}`.replace(' %', '%')

/** A capital for words, but not for formulas such as n(n − 1)/2 or sp³. */
const sentence = (text: string) => (/^(a [a-z]|[a-z]{2,}(?=[ ,’'-]|$))/.test(text) && !/^(sp|dsp)/.test(text) ? text[0].toUpperCase() + text.slice(1) : text)

const written: Maker[] = CHAPTERS.flatMap((c) => c.questions.map((q) => ({
  unit: q.id.startsWith('calculus') && /integral|area|∫/i.test(q.prompt) ? 'integrals' : CHAPTER_UNIT[c.source.id], key: q.id, numeric: false,
  make: () => ({ id: q.id, unit: CHAPTER_UNIT[c.source.id], difficulty: q.difficulty, prompt: q.prompt, options: q.options, answer: q.correctIndex, explanation: q.explanation }),
})))

/** The number of a template is judged with a small tolerance, so only answers with few digits are asked that way. */
const computed: Maker[] = TEMPLATES.map((t) => ({
  unit: t.unit, key: t.id, numeric: true,
  make: (seed, asNumber) => {
    const r = rng(`${t.id}|${seed}`), m = t.make(r), base = { id: `${t.id}:${seed}`, unit: t.unit, difficulty: t.level, explanation: m.why }
    if (asNumber && typeof m.answer === 'number') return { ...base, prompt: m.prompt, options: null, answer: m.answer, unitLabel: m.unit }
    const right = TYPO(m.answer, m.unit), options = [right]
    for (const w of r.shuffle(m.wrong).map((x) => TYPO(x, m.unit))) if (!options.includes(w) && options.length < 4) options.push(w)
    // Two mistakes can land on the same number. Fill the gap with a nearby one.
    for (let k = 1; options.length < 4 && typeof m.answer === 'number'; k++) { const w = TYPO(Number((m.answer + k * (Math.abs(m.answer) >= 4 ? Math.ceil(Math.abs(m.answer) / 4) : 1)).toFixed(3)), m.unit); if (!options.includes(w)) options.push(w) }
    const shown = r.shuffle(options)
    return { ...base, prompt: m.prompt, options: shown, answer: shown.indexOf(right) }
  },
}))

const facts: Maker[] = FACTS.flatMap((table, n) => table.rows.flatMap(([term, fact], i) => {
  const ask = (back: boolean): Maker => ({
    unit: table.unit, key: `f${n}-${i}${back ? 'r' : ''}`, numeric: false,
    make: (seed) => {
      const r = rng(`f${n}-${i}${back}|${seed}`)
      // "Forward" shows the fact and asks for the term, unless the table itself is written the other way round.
      const termAsked = table.ask.includes('{fact}') || !table.ask.includes('{term}')
      const wantTerm = back ? !termAsked : termAsked
      const text = (back ? table.reverse! : table.ask).replace('{fact}', fact).replace('{term}', term)
      const all = table.rows.map((row) => (wantTerm ? row[0] : row[1])), right = all[i]
      const one = table.unit === 'periodic'
      const options = r.shuffle([right, ...r.shuffle(all.filter((x) => x !== right)).slice(0, 3)])
      return { id: `f${n}-${i}${back ? 'r' : ''}:${seed}`, unit: table.unit, difficulty: back ? 'medium' : 'easy', prompt: one ? `Which of these elements ${fact}?` : text, options: options.map(sentence), answer: options.indexOf(right), explanation: `${sentence(term)}${one ? '' : ':'} ${fact}.` }
    },
  })
  return table.reverse ? [ask(false), ask(true)] : [ask(false)]
}))

const EVERY = [...written.map((m) => ({ ...m, kind: 'written' as const })), ...computed.map((m) => ({ ...m, kind: 'rule' as const })), ...facts.map((m) => ({ ...m, kind: 'fact' as const }))]
/** The built-in questions that are in use. An admin can switch single ones off. */
let MAKERS = EVERY
export const switchOff = (keys: Set<string>) => { MAKERS = keys.size ? EVERY.filter((m) => !keys.has(m.key)) : EVERY }
/** For the admin pages: every built-in question of a chapter, with one example of those that are worked out. */
export const builtIn = (unit: string) => EVERY.filter((m) => m.unit === unit).map((m) => ({ key: m.key, kind: m.kind, example: m.make('example', false) }))
export const builtInKind = (key: string) => EVERY.find((m) => m.key === key)?.kind
export const BANK_SIZE = { written: written.length, templates: computed.length, facts: facts.length }

interface CustomRow { id: number; unit: string; exam: string | null; difficulty: Difficulty; prompt: string; options: string | null; answer: number; explanation: string; source: string | null; year: number | null }
const fromRow = (c: CustomRow): BankQuestion => ({ id: `custom-${c.id}`, unit: c.unit, difficulty: c.difficulty, prompt: c.prompt, options: c.options ? JSON.parse(c.options) : null, answer: c.answer, explanation: c.explanation, ...(c.source && { source: c.source }), ...(c.year && { year: c.year }) })

/** Previous-year questions come only from what an admin has entered with its paper and year. */
export const previousYear = async (db: Db, unit: string) => (await db.all<CustomRow>('SELECT * FROM custom_questions WHERE unit = ? AND live = 1 AND source IS NOT NULL ORDER BY year DESC, id', unit)).map(fromRow)

/** `count` different questions from the units, spread evenly over them. The same seed gives the same set. */
export const draw = async (db: Db, unitIds: string[], count: number, seed: string, options: { numeric?: number; choiceOnly?: boolean; exam?: Exam } = {}): Promise<BankQuestion[]> => {
  const r: Rng = rng(seed), extra = await db.all<CustomRow>(`SELECT * FROM custom_questions WHERE live = 1 AND unit IN (${unitIds.map(() => '?').join()}) ORDER BY id`, ...unitIds)
  const fits = (c: CustomRow) => (!options.exam || !c.exam || c.exam === options.exam) && (options.numeric === undefined || c.options !== null)
  const piles = r.shuffle(unitIds).map((unit) => r.shuffle<Maker>([
    ...MAKERS.filter((m) => m.unit === unit),
    ...extra.filter((c) => c.unit === unit && fits(c)).map((c) => ({ unit, key: `custom-${c.id}`, numeric: false, make: () => fromRow(c) })),
  ]))
  const chosen: Maker[] = [], numericWanted = options.numeric ?? 0
  // Since 2026 the numerical answers of JEE (Main) are whole numbers, so a rule is used there only if this draw of it gives one.
  const has = (m: Maker) => { const q = m.make(seed, true); return m.numeric && q.options === null && Number.isInteger(q.answer) }
  const typed = extra.filter((c) => numericWanted && c.options === null && Number.isInteger(c.answer) && (!options.exam || !c.exam || c.exam === options.exam)).map((c): Maker => ({ unit: c.unit, key: `custom-${c.id}`, numeric: true, make: () => fromRow(c) }))
  const numbers = r.shuffle([...typed, ...piles.flat().filter(has)]).slice(0, numericWanted)
  while (chosen.length < count - numbers.length && piles.some((p) => p.length)) for (const pile of piles) {
    const next = pile.pop()
    if (next && !numbers.includes(next) && chosen.length < count - numbers.length) chosen.push(next)
  }
  const list = [...chosen.map((m) => m.make(seed, false)), ...numbers.map((m) => m.make(seed, true))]
  // A small unit can run out of different rules. Then the same rules return with new numbers.
  const rules = MAKERS.filter((m) => unitIds.includes(m.unit) && m.numeric)
  for (let k = 1; list.length < count && rules.length && k < 40; k++) for (const m of rules) {
    const q = m.make(`${seed}-${k}`, false)
    if (list.length < count && !list.some((x) => x.prompt === q.prompt)) list.push(q)
  }
  return options.choiceOnly ? list.filter((q) => q.options) : list
}

export const available = (unit: string) => MAKERS.filter((m) => m.unit === unit).length
/** A whole number has to be hit exactly, or round to it, as in the exam. Other numbers may be off by 1%, for rounding on the way. */
export const isRight = (q: BankQuestion, response: number) => (q.options ? response === q.answer : Number.isInteger(q.answer) ? Math.abs(response - q.answer) < 0.5 : Math.abs(response - q.answer) <= Math.max(0.011, Math.abs(q.answer) * 0.01))

export interface Pattern { id: string; title: string; exam: Exam; minutes: number; right: number; wrong: number; sections: { subject: SubjectId; count: number; numeric: number }[] }
/**
 * Structure of the real papers, checked on 29 December 2026.
 * JEE (Main) 2027, Paper 1: NTA bulletin of 24 October 2026. 20 + 5 questions in each subject, 3 hours, +4 and −1 in both sections, whole-number answers.
 * NEET (UG): 180 questions in 3 hours, +4 and −1, as in 2026. NTA has not published the bulletin for 2027 yet.
 */
export const PATTERNS: Pattern[] = [
  { id: 'jee', title: MOCKS.jee.title, exam: 'jee', minutes: 180, right: 4, wrong: -1, sections: (['mathematics', 'physics', 'chemistry'] as const).map((subject) => ({ subject, count: 25, numeric: 5 })) },
  { id: 'neet', title: MOCKS.neet.title, exam: 'neet', minutes: 180, right: 4, wrong: -1, sections: [{ subject: 'physics', count: 45, numeric: 0 }, { subject: 'chemistry', count: 45, numeric: 0 }, { subject: 'biology', count: 90, numeric: 0 }] },
  { id: 'jee-short', title: MOCKS['jee-short'].title, exam: 'jee', minutes: 36, right: 4, wrong: -1, sections: (['mathematics', 'physics', 'chemistry'] as const).map((subject) => ({ subject, count: 5, numeric: 1 })) },
  { id: 'neet-short', title: MOCKS['neet-short'].title, exam: 'neet', minutes: 20, right: 4, wrong: -1, sections: [{ subject: 'physics', count: 5, numeric: 0 }, { subject: 'chemistry', count: 5, numeric: 0 }, { subject: 'biology', count: 10, numeric: 0 }] },
]
export const unitsOf = (exam: Exam, subject: SubjectId) => unitsFor(exam, subject).map((u) => u.id)
export const unitName = (id: string) => unitById.get(id)?.name ?? topicById.get(id)?.topic.name ?? id
