/**
 * Topic games. The rules live here, with no drawing, so that the server judges a move with the same code the browser
 * uses to show it. A move is always a plain list of numbers, one per control.
 */
import type { Rng } from '../random'

export type Difficulty = 1 | 2 | 3
/** A dial gives a number. A pick gives the index of an option. */
export type Control =
  | { kind: 'dial'; label: string; unit: string; min: number; max: number; step: number; start: number }
  | { kind: 'pick'; label: string; options: string[]; start: number }

export interface Level<D> { id: string; title: string; brief: string; given: string[]; hint: string; difficulty: Difficulty; data: D; solution: number[] }
/** `lines` is the worked solution with the player's own numbers. */
export interface Verdict { score: number; solved: boolean; headline: string; lines: string[] }

export interface TopicGame<D = unknown> {
  id: string; name: string; topic: string; tagline: string
  /** What the student will be able to do afterwards. */
  goals: string[]
  ideas: { title: string; text: string }[]
  /** The tutorial, one step at a time. */
  how: string[]
  formulas: [math: string, means: string][]
  run: string
  levels: Level<D>[]
  /** A fresh level for multiplayer and the weekly cup. */
  make: (r: Rng, difficulty: Difficulty) => Level<D>
  controls: (data: D) => Control[]
  judge: (data: D, move: number[]) => Verdict
  /** A real-time game: a move is a log of the controls, and trying again costs nothing. */
  action?: boolean
  legal?: (data: D, move: number[]) => boolean
}
/** Keeps each game's own data type while its rules are written, and hides it from code that handles any game. */
export const game = <D>(g: TopicGame<D>) => g as unknown as TopicGame

export const PASS = 80
/** 100 inside `full`, falling in a straight line to 0 at `zero`. */
export const near = (error: number, full: number, zero: number) => Math.max(0, Math.min(100, 100 * (1 - (Math.abs(error) - full) / (zero - full))))
export const verdict = (score: number, headline: [good: string, bad: string], lines: string[]): Verdict => {
  const s = Math.round(Math.max(0, Math.min(100, score)))
  return { score: s, solved: s >= PASS, headline: s >= PASS ? headline[0] : headline[1], lines }
}
export const f = (x: number, places = 2) => { const s = Number(x.toFixed(places)); return (Object.is(s, -0) ? 0 : s).toString().replace('-', '−') }
export const step = (x: number, by: number) => Number((Math.round(x / by) * by).toFixed(6))
/** A dial whose value the level fixes. It is shown, but it cannot be moved. */
export const fixed = (label: string, unit: string, value: number): Control => ({ kind: 'dial', label, unit, min: value, max: value, step: 1, start: value })
export const RAD = Math.PI / 180
