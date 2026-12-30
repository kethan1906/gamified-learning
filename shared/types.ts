/** Shapes of the API responses. */
import type { Verdict } from './games/types'
import type { BadgeId, Difficulty } from './progression'
import type { ClassLevel, Exam, SubjectId } from './syllabus'

export type QuizKind = 'chapter' | 'paper' | 'daily'
export type GameId = 'tic-tac-toe' | 'reaction' | 'sudoku'

export type Role = 'student' | 'teacher' | 'admin' | 'super_admin'
/** What the super admin can allow an admin to do, one by one. Making admins is never among them. */
export const PERMISSIONS = ['users', 'passwords', 'games', 'questions', 'content', 'analytics'] as const
export type Permission = (typeof PERMISSIONS)[number]
export const STANDARD_PERMISSIONS: Permission[] = ['users', 'games', 'questions', 'content', 'analytics']
export interface User {
  id: number; name: string; email: string; onLeaderboard: boolean; createdAt: string
  role: Role; exam: Exam; dailyGoal: number; avatar: string; rating: number; classLevel: ClassLevel | null
  /** Accounts made with Google start without one. */
  hasPassword: boolean; google: boolean
  /** For the menu only. The server checks every request itself. */
  permissions: Permission[]
}
/** What this server can do besides email and password. */
export interface SignInOptions { email: boolean; google: boolean; contact: string | null }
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

/* ---------- learning ---------- */
/** `mastery` is 0 to 100, and null until there is something to judge. */
export interface UnitProgress { id: string; mastery: number | null; answers: number }
export interface GameProgress { game: string; levels: Record<string, { best: number; solved: boolean; plays: number }> }
export interface Learning { units: UnitProgress[]; games: GameProgress[]; hidden: string[]; topics: string[] }
export interface TopicDetail { id: string; goals: string[]; text: string[]; question: string; options: string[]; tries: number; done: boolean; answer: number | null; why: string | null }
export interface TopicCheck { right: boolean; xp: number; newBadges: BadgeId[]; why: string | null }
export interface Mission { id: string; text: string; have: number; goal: number }
export interface Dashboard {
  today: number; goal: number; xpWeek: { day: string; xp: number }[]; coins: number
  subjects: { id: SubjectId; mastery: number; touched: number; units: number }[]
  next: { unit: string; reason: string; kind: 'game' | 'practice' | 'read'; to: string; title: string }[]
  weak: { unit: string; mastery: number }[]
  recentGames: { game: string; level: string; score: number; at: string }[]
  recentPapers: PaperSummary[]
  revisionDue: number
  daily: Mission[]; weekly: Mission[]
  /** Topics opened last, newest first. */
  recentTopics: { topic: string; done: boolean; at: string }[]
  saved: number
  /** Answers of the last seven days and of the seven before. */
  week: { answers: number; right: number; levels: number }; lastWeek: { answers: number; right: number; levels: number }
  /** What a new student has tried. */
  tried: { topic: boolean; game: boolean; practice: boolean; test: boolean }
}
export interface UnitDetail { id: string; notes: string[]; formulas: string[]; video: string | null; questions: number; pyqs: number; chapter: string | null; progress: UnitProgress }
export interface PlayState { id: number; tries: number; hints: number; score: number; solved: boolean }
export interface MoveResult { verdict: Verdict; play: PlayState; xp: number; newBadges: BadgeId[] }

/* ---------- papers ---------- */
export type PaperKind = 'practice' | 'pyq' | 'revision' | 'saved' | 'unit' | 'subject' | 'mock'
export interface PaperQuestion { id: string; unit: string; subject: SubjectId; difficulty: Difficulty; prompt: string; options: string[] | null; unitLabel?: string; source?: string; year?: number }
export interface Response { value: number | null; marked: boolean; seconds: number }
/** Present for a question only once its answer may be seen. */
export interface Solution { answer: number; explanation: string; correct: boolean | null }
export interface Paper {
  id: number; kind: PaperKind; title: string; timed: boolean; right: number; wrong: number; startedAt: string; endsAt: string | null; submittedAt: string | null
  questions: PaperQuestion[]; responses: Record<string, Response>; solutions: Record<string, Solution>; saved: string[]
  marks: number | null; maxMarks: number; xp?: number; newBadges?: BadgeId[]; now: string
}
export interface PaperSummary { id: number; kind: PaperKind; title: string; timed: boolean; marks: number | null; maxMarks: number; startedAt: string; submittedAt: string | null }
export interface RevisionState { due: number; waiting: number; saved: number; upcoming: { day: string; count: number }[] }

/* ---------- people ---------- */
export interface Friend { id: number; name: string; avatar: string; rating: number; xpWeek: number; online: boolean }
export interface Friends { code: string; friends: Friend[]; incoming: { id: number; name: string }[]; outgoing: { id: number; name: string }[] }
export interface MatchSummary { id: number; mode: string; subject: string; ranked: boolean; at: string; score: number; place: number; players: { name: string; score: number; place: number }[]; ratingChange: number }
export interface Cup {
  id: string; game: string; name: string; endsAt: string
  rounds: { round: number; score: number; tries: number }[]
  table: { rank: number; name: string; avatar: string; score: number; isYou: boolean }[]
}
export interface Doubt { answer: string | null; sources: { unit: string; name: string; text: string }[]; ai: boolean }
export type Help = 'answer' | 'hint' | 'steps' | 'simple'
export interface AskedDoubt extends Doubt { id: number; place: string; question: string; help: Help; at: string }

/* ---------- classrooms ---------- */
export type AssignmentKind = 'game' | 'topic' | 'practice' | 'test'
export interface ClassSummary { id: number; name: string; exam: Exam; teacher: string; students: number; assignments: number; archived: boolean }
export interface Assignment { id: number; kind: AssignmentKind; target: string; goal: number; note: string; dueAt: string | null; createdAt: string; title: string; to: string }
/** `have` is the student's own progress. Teachers get `finished` and one row for each student instead. */
export interface ClassAssignment extends Assignment { have: number; finished: number; progress: { id: number; name: string; have: number; /** Best marks, for a test. */ marks?: string }[]; /** The student's own best marks. */ marks?: string }
export interface MyAssignment extends Assignment { classroom: string; classId: number; have: number }
export interface ClassDetail {
  id: number; name: string; exam: Exam; teacher: string; archived: boolean; teaching: boolean; code: string | null
  board: { id: number; rank: number; name: string; avatar: string; team: 0 | 1 | null; xpWeek: number; isYou: boolean }[]
  matches: { id: number; mode: string; subject: string; at: string; players: { name: string; score: number; place: number; team: 0 | 1 | null }[] }[]
  assignments: ClassAssignment[]
}
export interface ClassReport {
  id: number; name: string; avatar: string; joinedAt: string; lastSeen: string | null; xp: { day: string; xp: number }[]; topics: number
  units: { id: string; mastery: number; answers: number; topics: number; of: number }[]
  games: { game: string; title: string; score: number; solved: boolean; at: string }[]
}
export interface PlayRecord { id: number; game: string; level: string; score: number; solved: boolean; tries: number; at: string }

/* ---------- account management ---------- */
export interface AdminUser { id: number; name: string; email: string; role: Role; exam: Exam; disabled: boolean; createdAt: string; xp: number; lastSeen: string | null; rating: number }
export interface AdminUserDetail extends AdminUser {
  classLevel: ClassLevel | null; permissions: Permission[]; emailProven: boolean; google: boolean; hasPassword: boolean
  sessions: number; plays: number; solved: number; papers: number; topics: number; matches: number; classrooms: number; teaches: number
}
export interface AdminTeam {
  admins: { id: number; name: string; email: string; role: Role; permissions: Permission[] }[]
  invites: { email: string; permissions: Permission[]; at: string }[]; days: number
}
export interface AdminActivity {
  days: { day: string; students: number; plays: number }[]
  /** Null for admins: only the super admin sees who changed what. */
  log: { id: number; admin: string | null; action: string; about: string; at: string }[] | null
  classrooms: { id: number; name: string; teacher: string; students: number; assignments: number; matches: number; archived: boolean }[]
  online: number; rooms: number
}

/** A class as a whole, for its teacher. */
export interface ClassInsight {
  days: { day: string; students: number }[]
  units: { id: string; mastery: number; students: number }[]
  students: { id: number; name: string; mastery: number | null; weakest: string | null; lastSeen: string | null; xpWeek: number; done: number; set: number; overdue: number; flags: ('quiet' | 'overdue' | 'low')[] }[]
}
/** Numbers for the people who run the site. No student is named in them. */
export interface AdminInsight {
  roles: { student: number; teacher: number; admin: number }; suspended: number; active7: number; active30: number
  joined: { day: string; count: number }[]
  teachers: { withClass: number; classrooms: number; assignments: number; matches: number }
  units: { unit: string; answers: number; right: number }[]
  papers: { kind: PaperKind; started: number; finished: number; percent: number | null }[]
  games: { game: string; plays: number; players: number; solved: number }[]
  doubts: { asked: number; answered: number }; gamesTotal: number; gamesHidden: number
  /** The state of the server, for the super admin. */
  health: null | { database: string; databaseMs: number; schema: number; upSince: string; memoryMb: number; version: string; errors: number; lastError: string | null; ai: boolean; mail: boolean; google: boolean; googleCallback: string; problems: string[] }
}

/* ---------- content management ---------- */
export interface CustomQuestion { id: number; unit: string; exam: Exam | null; difficulty: Difficulty; prompt: string; options: string[] | null; answer: number; explanation: string; source: string | null; year: number | null; topic: string | null; live: boolean; deleted: boolean }
export interface AdminOverview { users: number; plays: number; papers: number; matches: number; questions: { written: number; templates: number; facts: number; custom: number }; reports: { id: number; name: string; ref: string; message: string; createdAt: string }[]; hidden: string[]; database: string; ai: boolean }
export interface BuiltInQuestion { key: string; kind: 'written' | 'rule' | 'fact'; live: boolean; edited: boolean; difficulty: Difficulty; prompt: string; options: string[] | null; answer: number; explanation: string }
export interface AdminGame { id: string; name: string; tagline: string; how: string[]; topic: string; topicName: string; subject: SubjectId; live: boolean; category: number | null; levels: { id: string; title: string; on: boolean }[]; edited: boolean; /** The driving, river and laboratory games: only their name, line and visibility can be changed. */ fixed: boolean }
export interface AdminGames { games: AdminGame[]; categories: { id: number; name: string; games: number }[] }
export interface AdminChapter { id: string; subject: SubjectId; name: string; exams: Exam[]; live: boolean; added: boolean; topics: { id: string; name: string; live: boolean; added: boolean; classLevel: ClassLevel }[] }
export interface AdminSyllabus { subjects: { id: SubjectId; name: string; builtIn: string }[]; chapters: AdminChapter[] }
/** The text of a topic page with its check question. */
export interface TopicText { goals: string[]; text: string[]; question: string; options: string[]; answer: number; why: string }
