/** Typed client for the JEEVERSE API. The session travels in an HttpOnly cookie. */
import type { Verdict } from '../../shared/games/types'
import type { Exam, SubjectId } from '../../shared/syllabus'
import type {
  AdminOverview, AnswerResult, Attempt, ChapterDetail, Cup, CustomQuestion, Dashboard, Doubt, Friends, GameId, GameStats, Leaderboard, Learning, MatchSummary, Me, MoveResult, Notification, Paper, PaperSummary,
  PlayState, Progress, QuizResult, Response as Given, RevisionState, Role, Solution, SubjectSummary, UnitDetail,
} from '../../shared/types'

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

const request = async <T = void>(method: string, path: string, body?: unknown): Promise<T> => {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'X-Time-Zone': timeZone, ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.')
  }
  const text = await response.text()
  let data: unknown
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    data = undefined     // "Created" and proxy error pages are not JSON
  }
  if (!response.ok) throw new ApiError(response.status, (data as { error?: string })?.error ?? 'Something went wrong. Please try again.')
  return data as T
}

export const api = {
  session: () => request<Me | null>('GET', '/session'),
  register: (body: { name: string; email: string; password: string; role?: Role; exam?: Exam }) => request<Me>('POST', '/auth/register', body),
  login: (body: { email: string; password: string }) => request<Me>('POST', '/auth/login', body),
  logout: () => request('POST', '/auth/logout'),
  updateMe: (body: { name?: string; onLeaderboard?: boolean; exam?: Exam; dailyGoal?: number }) => request<Me>('PATCH', '/me', body),
  changePassword: (body: { current: string; next: string }) => request('PUT', '/me/password', body),
  resetProgress: () => request('DELETE', '/me/progress'),
  progress: () => request<Progress>('GET', '/me/progress'),
  subjects: () => request<SubjectSummary[]>('GET', '/subjects'),
  chapter: (id: string) => request<ChapterDetail>('GET', `/chapters/${id}`),
  startQuiz: (id: string) => request<Attempt>('POST', `/quizzes/${id}/attempts`),
  answer: (attemptId: number, questionId: string, choice: number) =>
    request<{ answer: AnswerResult; result: QuizResult | null }>('POST', `/attempts/${attemptId}/answers`, { questionId, choice }),
  leaderboard: (period: 'all' | 'week', among: 'everyone' | 'friends' = 'everyone') => request<Leaderboard>('GET', `/leaderboard?period=${period}&among=${among}`),
  notifications: () => request<Notification[]>('GET', '/notifications'),
  readNotifications: () => request('POST', '/notifications/read'),
  games: () => request<GameStats>('GET', '/games'),
  saveGame: (game: GameId, value: number) => request('POST', '/games', { game, value }),

  learning: () => request<Learning>('GET', '/learning'),
  dashboard: () => request<Dashboard>('GET', '/dashboard'),
  unit: (id: string) => request<UnitDetail>('GET', `/units/${id}`),
  startPlay: (game: string, level: string) => request<PlayState>('POST', '/plays', { game, level }),
  hint: (play: number) => request<PlayState>('POST', `/plays/${play}/hint`),
  move: (play: number, move: number[]) => request<MoveResult>('POST', `/plays/${play}/moves`, { move }),
  cup: () => request<Cup>('GET', '/cup'),
  cupMove: (round: number, move: number[]) => request<{ verdict: Verdict; tries: number; score: number; xp: number }>('POST', `/cup/${round}`, { move }),

  papers: () => request<PaperSummary[]>('GET', '/papers'),
  createPaper: (body: PaperRequest) => request<Paper>('POST', '/papers', body),
  paper: (id: number) => request<Paper>('GET', `/papers/${id}`),
  respond: (id: number, questionId: string, r: Given) => request<{ solution: Solution | null; xp: number }>('PUT', `/papers/${id}/responses`, { questionId, ...r }),
  submitPaper: (id: number) => request<Paper>('POST', `/papers/${id}/submit`),
  bookmark: (id: number, questionId: string, on: boolean) => request('POST', `/papers/${id}/bookmarks`, { questionId, on }),
  revision: () => request<RevisionState>('GET', '/revision'),
  ask: (question: string, unit?: string) => request<Doubt>('POST', '/doubts', { question, unit }),
  report: (ref: string, message: string) => request('POST', '/reports', { ref, message }),

  friends: () => request<Friends>('GET', '/friends'),
  addFriend: (code: string) => request<{ name: string; friends: boolean }>('POST', '/friends', { code }),
  acceptFriend: (id: number) => request('POST', `/friends/${id}/accept`),
  removeFriend: (id: number) => request('DELETE', `/friends/${id}`),
  matches: () => request<MatchSummary[]>('GET', '/matches'),
  classes: () => request<{ id: number; mode: string; subject: string; at: string; players: { name: string; score: number; place: number }[] }[]>('GET', '/classes'),
  shop: () => request<{ coins: number; owned: string[] }>('GET', '/shop'),
  wear: (avatar: string) => request<Me>('PUT', '/me/avatar', { avatar }),

  claimAdmin: (token: string) => request<Me>('POST', '/admin/claim', { token }),
  adminOverview: () => request<AdminOverview>('GET', '/admin/overview'),
  resolveReport: (id: number) => request('POST', `/admin/reports/${id}/resolve`),
  adminQuestions: (unit: string) => request<CustomQuestion[]>('GET', `/admin/questions?unit=${unit}`),
  saveQuestion: (q: Omit<CustomQuestion, 'id' | 'live'>, id?: number) => request(id ? 'PUT' : 'POST', `/admin/questions${id ? `/${id}` : ''}`, q),
  importQuestions: (questions: unknown) => request<{ added: number }>('POST', '/admin/questions/import', { questions }),
  setQuestionLive: (id: number, live: boolean) => request('PATCH', `/admin/questions/${id}`, { live }),
  saveLesson: (unit: string, body: { notes: string[]; formulas: string[]; video: string | null }) => request('PUT', `/admin/lessons/${unit}`, body),
  resetLesson: (unit: string) => request('DELETE', `/admin/lessons/${unit}`),
  setGameLive: (game: string, live: boolean) => request('PUT', `/admin/games/${game}`, { live }),
}
export type PaperRequest = { kind: 'practice' | 'unit' | 'pyq'; unit: string } | { kind: 'subject'; subject: SubjectId; exam: Exam } | { kind: 'mock'; pattern: string } | { kind: 'revision' | 'saved' }
