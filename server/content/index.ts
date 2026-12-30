/** The question bank, and the quizzes built from it. */
import type { Difficulty } from '../../shared/progression'
import type { QuizKind } from '../../shared/types'
import { biology } from './biology'
import { chemistry } from './chemistry'
import { mathematics } from './mathematics'
import { physics } from './physics'
import type { ChapterSource, SubjectSource } from './types'

export interface Question {
  id: string; subjectId: string; difficulty: Difficulty; prompt: string; options: string[]; correctIndex: number; explanation: string
}
export interface Quiz { id: string; kind: QuizKind; title: string; subjectId: string | null; questions: Question[] }

const NEET_PAPERS = 3
const PER_SUBJECT_IN_PAPER = 4
const DAILY_QUESTIONS = 5

const hash = (text: string) => {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619)
  return h >>> 0
}
/** A fixed order that depends only on the seed, so the same seed always gives the same quiz. */
const shuffled = <T>(items: T[], seed: string, key: (item: T) => string): T[] =>
  [...items].sort((a, b) => hash(`${seed}|${key(a)}`) - hash(`${seed}|${key(b)}`))

export const SUBJECTS: SubjectSource[] = [physics, chemistry, biology, mathematics]

/** Questions are written with the correct answer first; the options are put in a fixed shuffled order here. */
const toQuestions = (subject: SubjectSource, chapter: ChapterSource): Question[] =>
  chapter.questions.map(([difficulty, prompt, answer, wrong, explanation], i) => {
    const id = `${chapter.id}-${i + 1}`
    const options = shuffled([answer, ...wrong], id, String)
    return { id, subjectId: subject.id, difficulty, prompt, options, correctIndex: options.indexOf(answer), explanation }
  })

export const CHAPTERS = SUBJECTS.flatMap((subject) => subject.chapters.map((source) => ({ subject, source, questions: toQuestions(subject, source) })))
export const QUESTIONS = CHAPTERS.flatMap((c) => c.questions)
const questionById = new Map(QUESTIONS.map((q) => [q.id, q]))
export const getQuestion = (id: string) => questionById.get(id)

const chapterQuizzes: Quiz[] = CHAPTERS.map((c) => ({ id: c.source.id, kind: 'chapter', title: c.source.title, subjectId: c.subject.id, questions: c.questions }))

/** NEET covers physics, chemistry and biology. Papers never share a question. */
export const papers: Quiz[] = Array.from({ length: NEET_PAPERS }, (_, n) => ({
  id: `neet-${n + 1}`, kind: 'paper', title: `NEET practice paper ${n + 1}`, subjectId: 'neet',
  questions: ['physics', 'chemistry', 'biology'].flatMap((subject) =>
    shuffled(QUESTIONS.filter((q) => q.subjectId === subject), 'neet', (q) => q.id).slice(n * PER_SUBJECT_IN_PAPER, (n + 1) * PER_SUBJECT_IN_PAPER)),
}))

const quizById = new Map([...chapterQuizzes, ...papers].map((q) => [q.id, q]))

/** The same five questions for everyone on a given day. */
export const dailyQuiz = (day: string): Quiz => ({
  id: `daily-${day}`, kind: 'daily', title: 'Daily mission', subjectId: null,
  questions: shuffled(QUESTIONS, day, (q) => q.id).slice(0, DAILY_QUESTIONS),
})

export const getQuiz = (id: string): Quiz | undefined =>
  /^daily-\d{4}-\d{2}-\d{2}$/.test(id) ? dailyQuiz(id.slice(6)) : quizById.get(id)

export const subjectName = (id: string) => (id === 'neet' ? 'NEET' : SUBJECTS.find((s) => s.id === id)?.name ?? id)

/** Changes by admins to the written questions. The objects stay the same, so every quiz and set that holds them sees it. */
export interface QuestionEdit { key: string; difficulty: Difficulty; prompt: string; options: string[]; answer: number; explanation: string }
const original = QUESTIONS.map((q) => ({ q, was: { ...q } }))
export const editQuestions = (edits: QuestionEdit[]) => {
  const by = new Map(edits.map((e) => [e.key, e]))
  for (const { q, was } of original) { const e = by.get(q.id); Object.assign(q, was, e && { difficulty: e.difficulty, prompt: e.prompt, options: e.options, correctIndex: e.answer, explanation: e.explanation }) }
}
