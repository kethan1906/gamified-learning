/** Shapes of the API responses. */
import type { BadgeId, Difficulty } from './progression'

export type QuizKind = 'chapter' | 'paper' | 'daily'
export type GameId = 'tic-tac-toe' | 'reaction' | 'sudoku'

export interface User {
  id: number; name: string; email: string; onLeaderboard: boolean; createdAt: string
}
export interface Stats {
  xp: number; quizzes: number; averageScore: number | null; streak: number; dailyDone: boolean; badges: { id: BadgeId; earnedAt: string }[]
}
export interface Me { user: User; stats: Stats }

export interface ChapterSummary { id: string; title: string; questions: number; bestScore: number | null }
export interface SubjectSummary { id: string; name: string; blurb: string; kind: 'chapter' | 'paper'; chapters: ChapterSummary[] }
export interface ChapterDetail extends ChapterSummary { subjectId: string; subjectName: string; notes: string[]; formulas: string[] }

export interface PublicQuestion { id: string; difficulty: Difficulty; prompt: string; options: string[]; subject: string }
export interface Attempt { id: number; title: string; kind: QuizKind; subjectId: string | null; questions: PublicQuestion[]; answers: Record<string, AnswerResult> }
export interface AnswerResult { choice: number; correctIndex: number; correct: boolean; explanation: string; xp: number }
export interface QuizResult { score: number; total: number; xp: number; bonus: number; newBadges: BadgeId[]; levelUp: string | null; streak: number }

export interface HistoryItem { id: number; title: string; score: number; total: number; xp: number; completedAt: string }
export interface SubjectAccuracy { subject: string; answered: number; correct: number }
export interface Progress { history: HistoryItem[]; accuracy: SubjectAccuracy[] }

export interface LeaderboardRow { rank: number; userId: number; name: string; xp: number; level: string; isYou: boolean }
export interface Leaderboard { rows: LeaderboardRow[]; you: LeaderboardRow | null }

export interface Notification { id: number; title: string; message: string; link: string | null; read: boolean; createdAt: string }
export interface GameStats {
  ticTacToe: { wins: number; draws: number; losses: number }
  reaction: { best: number | null; plays: number }
  sudoku: { best: number | null; plays: number }
}
