/** Typed client for the BTR Bites API. The session travels in an HttpOnly cookie. */
import type {
  AnswerResult, Attempt, ChapterDetail, GameId, GameStats, Leaderboard, Me, Notification, Progress, QuizResult, SubjectSummary,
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
  register: (body: { name: string; email: string; password: string }) => request<Me>('POST', '/auth/register', body),
  login: (body: { email: string; password: string }) => request<Me>('POST', '/auth/login', body),
  logout: () => request('POST', '/auth/logout'),
  updateMe: (body: { name?: string; onLeaderboard?: boolean }) => request<Me>('PATCH', '/me', body),
  changePassword: (body: { current: string; next: string }) => request('PUT', '/me/password', body),
  resetProgress: () => request('DELETE', '/me/progress'),
  progress: () => request<Progress>('GET', '/me/progress'),
  subjects: () => request<SubjectSummary[]>('GET', '/subjects'),
  chapter: (id: string) => request<ChapterDetail>('GET', `/chapters/${id}`),
  startQuiz: (id: string) => request<Attempt>('POST', `/quizzes/${id}/attempts`),
  answer: (attemptId: number, questionId: string, choice: number) =>
    request<{ answer: AnswerResult; result: QuizResult | null }>('POST', `/attempts/${attemptId}/answers`, { questionId, choice }),
  leaderboard: (period: 'all' | 'week') => request<Leaderboard>('GET', `/leaderboard?period=${period}`),
  notifications: () => request<Notification[]>('GET', '/notifications'),
  readNotifications: () => request('POST', '/notifications/read'),
  games: () => request<GameStats>('GET', '/games'),
  saveGame: (game: GameId, value: number) => request('POST', '/games', { game, value }),
}
