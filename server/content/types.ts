import type { Difficulty } from '../../shared/progression'

/** difficulty, prompt, correct answer, three wrong answers, explanation */
export type QuestionRow = [Difficulty, string, string, [string, string, string], string]

export interface ChapterSource { id: string; title: string; notes: string[]; formulas: string[]; questions: QuestionRow[] }
export interface SubjectSource { id: string; name: string; blurb: string; chapters: ChapterSource[] }
