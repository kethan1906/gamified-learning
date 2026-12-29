/** A short way to write a game in which the player sets a few numbers and something measurable happens. */
import type { Rng } from '../random'
import { game, near, step, verdict, type Control, type Difficulty, type Level } from './types'

type DialSpec = [label: string, unit: string, min: number, max: number, step: number, start: number]
type LevelSpec<D> = [title: string, difficulty: Difficulty, data: D, brief: string, hint: string]
export interface Lab<D> {
  id: string; name: string; topic: string; tagline: string; run: string
  goals: string[]; ideas: [title: string, text: string][]; how: string[]; formulas: [math: string, means: string][]
  given: (d: D) => string[]
  dials: (d: D) => DialSpec[]
  /** The exact answer. It is rounded to the step of the dial. */
  answer: (d: D) => number[]
  /** What happens with this move, and what should happen. */
  out: (d: D, move: number[]) => number; want: (d: D) => number
  /** Share of the wanted value that still gets full marks, and the share at which nothing is left. */
  tol?: [full: number, zero: number]
  say: [good: string, low: string, high: string]
  lines: (d: D, move: number[]) => string[]
  levels: LevelSpec<D>[]
  make: (r: Rng, difficulty: Difficulty) => [data: D, brief: string, hint: string]
}
export const lab = <D>(g: Lab<D>) => {
  const [full, zero] = g.tol ?? [0.02, 0.5], level = (id: string, [title, difficulty, data, brief, hint]: LevelSpec<D>): Level<D> => ({ id, title, difficulty, data, brief, hint, given: g.given(data), solution: g.answer(data).map((x, i) => { const [, , min, max, by] = g.dials(data)[i]; return Math.min(max, Math.max(min, Number((Math.round((x - min) / by) * by + min).toFixed(6)))) }) })
  return game<D>({
    id: g.id, name: g.name, topic: g.topic, tagline: g.tagline, run: g.run, goals: g.goals, how: g.how, formulas: g.formulas, ideas: g.ideas.map(([title, text]) => ({ title, text })),
    levels: g.levels.map((l, i) => level(`${g.id}-${i + 1}`, l)),
    make: (r, difficulty) => { const [data, brief, hint] = g.make(r, difficulty); return level(`${g.id}-x`, ['New round', difficulty, data, brief, hint]) },
    controls: (d) => g.dials(d).map(([label, unit, min, max, by, start]): Control => ({ kind: 'dial', label, unit, min, max, step: by, start })),
    judge: (d, move) => { const got = g.out(d, move), want = g.want(d), off = Number.isFinite(got) ? got / want - 1 : 9; return verdict(near(off, full, zero), [g.say[0], off < 0 ? g.say[1] : g.say[2]], g.lines(d, move)) },
  })
}
export { step }

/* ---------- choosing instead of setting ---------- */
/** `look` tells the scene what to draw for this slot. */
export interface Slot { label: string; options: string[]; answer: number; why: string; look?: string }
export interface Picks { slots: Slot[]; note?: string[] }
type PickLevel<D> = [title: string, difficulty: Difficulty, data: D, brief: string, hint: string]
export interface Chooser<D extends Picks> extends Pick<Lab<D>, 'id' | 'name' | 'topic' | 'tagline' | 'run' | 'goals' | 'ideas' | 'how' | 'formulas'> { good: string; levels: PickLevel<D>[]; make: (r: Rng, difficulty: Difficulty) => [data: D, brief: string, hint: string] }
/** A game of decisions: every slot has one right option, and each decision changes what happens in the scene. */
export const chooser = <D extends Picks>(g: Chooser<D>) => {
  const level = (id: string, [title, difficulty, data, brief, hint]: PickLevel<D>): Level<D> => ({ id, title, difficulty, data, brief, hint, given: data.note ?? [], solution: data.slots.map((s) => s.answer) })
  return game<D>({
    id: g.id, name: g.name, topic: g.topic, tagline: g.tagline, run: g.run, goals: g.goals, how: g.how, formulas: g.formulas, ideas: g.ideas.map(([title, text]) => ({ title, text })), levels: g.levels.map((l, i) => level(`${g.id}-${i + 1}`, l)),
    make: (r, difficulty) => { const [data, brief, hint] = g.make(r, difficulty); return level(`${g.id}-x`, ['New round', difficulty, data, brief, hint]) },
    controls: (d) => d.slots.map((s): Control => ({ kind: 'pick', label: s.label, options: s.options, start: -1 })),
    judge: (d, move) => { const right = d.slots.filter((s, i) => s.answer === move[i]).length, n = d.slots.length; return verdict(right === n ? 100 : right / n * 75, [g.good, right ? `${right} of ${n} are right` : 'None of these is right yet'], d.slots.map((s, i) => `${s.label}: ${s.options[s.answer]}. ${s.why}${move[i] === s.answer ? '' : ` You chose ${s.options[move[i]]}.`}`).concat(n === 1 ? ['One decision, one result.'] : [])) },
  })
}
/** Slots for sorting things into the same few groups. */
export const sortInto = (options: string[], items: [name: string, group: number, why: string][]): Slot[] => items.map(([label, answer, why]) => ({ label, options, answer, why }))

/* ---------- whole numbers that must all be right ---------- */
export interface Exact<D> extends Omit<Lab<D>, 'out' | 'want' | 'tol' | 'say'> { say: [good: string, bad: string] }
/** Every dial has one right value, such as the coefficients of an equation. Each right one counts. */
export const exact = <D>(g: Exact<D>) => {
  const base = lab<D>({ ...g, out: () => 1, want: () => 1, say: [g.say[0], g.say[1], g.say[1]] })
  return { ...base, judge: (data: unknown, move: number[]) => { const a = g.answer(data as D), ok = a.filter((x, i) => Math.abs(x - move[i]) < 1e-6).length; return verdict(ok === a.length ? 100 : ok / a.length * 70, [g.say[0], ok ? `${g.say[1]}: ${ok} of ${a.length} right` : g.say[1]], g.lines(data as D, move)) } }
}
