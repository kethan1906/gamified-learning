/** The lesson of every topic: what to be able to do, a short explanation, and one question to check it. */
import { rng } from '../../../shared/random'
import { UNITS } from '../../../shared/syllabus'
import { BIOLOGY } from './biology'
import { CHEMISTRY } from './chemistry'
import { MATHEMATICS } from './mathematics'
import { PHYSICS } from './physics'

/** Goals and paragraphs are separated by |. The first option is the right one; readers see them shuffled. */
export type TopicRow = [goals: string, text: string, question: string, options: [string, string, string, string], why: string]
export interface TopicLesson { goals: string[]; text: string[]; question: string; options: string[]; answer: number; why: string }

const ROWS: Record<string, TopicRow[]> = { ...PHYSICS, ...CHEMISTRY, ...MATHEMATICS, ...BIOLOGY }
/** A paragraph ends with a full stop. Bars inside mathematics, such as |x|, never follow one. */
const parts = (text: string) => text.split(/(?<=\.)\|/)
export const TOPIC_LESSONS = new Map<string, TopicLesson>(UNITS.flatMap((u) => u.topics.flatMap((t, i) => {
  const row = ROWS[u.id]?.[i]
  if (!row) return []
  const [goals, text, question, options, why] = row, order = rng(t.id).shuffle([0, 1, 2, 3])
  return [[t.id, { goals: goals.split('|'), text: parts(text), question, options: order.map((k) => options[k]), answer: order.indexOf(0), why }] as const]
})))
