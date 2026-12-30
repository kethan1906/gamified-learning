/** Typed client for the JEEVERSE API. The session travels in an HttpOnly cookie. */
import type { Verdict } from '../../shared/games/types'
import type { ClassLevel, Exam, SubjectId } from '../../shared/syllabus'
import type {
  AdminActivity, AdminGames, AdminInsight, AdminOverview, AdminSyllabus, AdminTeam, AdminUserDetail, BuiltInQuestion, Permission, TopicText, AskedDoubt, ClassInsight, AdminUser, AnswerResult, AssignmentKind, ClassDetail, ClassReport, ClassSummary, MyAssignment, PlayRecord, TopicCheck, TopicDetail, Attempt, ChapterDetail, Cup, CustomQuestion, Dashboard, Friends, GameId, GameStats, Leaderboard, Learning, MatchSummary, Me, MoveResult, Notification, Paper, PaperSummary,
  PlayState, Progress, QuizResult, Response as Given, RevisionState, SignInOptions, Solution, SubjectSummary, UnitDetail,
} from '../../shared/types'

export type NewTopic = TopicText & { name: string; classLevel: ClassLevel }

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
  register: (body: { name: string; email: string; password: string; exam?: Exam }) => request<Me>('POST', '/auth/register', body),
  login: (body: { email: string; password: string }) => request<Me>('POST', '/auth/login', body),
  signInOptions: () => request<SignInOptions>('GET', '/auth/options'),
  forgotPassword: (body: { email: string }) => request<{ sent: true }>('POST', '/auth/forgot', body),
  choosePassword: (body: { token: string; password: string }) => request('POST', '/auth/reset', body),
  logout: () => request('POST', '/auth/logout'),
  updateMe: (body: { name?: string; onLeaderboard?: boolean; exam?: Exam; dailyGoal?: number; classLevel?: 11 | 12 | null }) => request<Me>('PATCH', '/me', body),
  changePassword: (body: { current: string; next: string }) => request('PUT', '/me/password', body),
  deleteAccount: (body: { password?: string; email?: string }) => request('DELETE', '/me', body),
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
  topic: (id: string) => request<TopicDetail>('GET', `/topics/${id}`),
  checkTopic: (id: string, choice: number) => request<TopicCheck>('POST', `/topics/${id}/check`, { choice }),
  plays: (before?: number) => request<PlayRecord[]>('GET', `/plays${before ? `?before=${before}` : ''}`),
  startPlay: (game: string, level: string) => request<PlayState>('POST', '/plays', { game, level }),
  hint: (play: number) => request<PlayState>('POST', `/plays/${play}/hint`),
  move: (play: number, move: number[]) => request<MoveResult>('POST', `/plays/${play}/moves`, { move }),
  cup: () => request<Cup>('GET', '/cup'),
  cupMove: (round: number, move: number[]) => request<{ verdict: Verdict; tries: number; score: number; xp: number }>('POST', `/cup/${round}`, { move }),

  papers: () => request<PaperSummary[]>('GET', '/papers'),
  createPaper: (body: PaperRequest) => request<Paper>('POST', '/papers', body),
  paper: (id: number) => request<Paper>('GET', `/papers/${id}`),
  respond: (id: number, questionId: string, r: Given) => request<{ solution: Solution | null; xp: number }>('PUT', `/papers/${id}/responses`, { questionId, ...r }),
  submitPaper: (id: number, late: Record<string, Given> = {}) => request<Paper>('POST', `/papers/${id}/submit`, { late }),
  bookmark: (id: number, questionId: string, on: boolean) => request('POST', `/papers/${id}/bookmarks`, { questionId, on }),
  revision: () => request<RevisionState>('GET', '/revision'),
  ask: (question: string, about: { unit?: string; topic?: string; help?: string }) => request<AskedDoubt>('POST', '/doubts', { question, ...about }),
  doubts: (place?: string) => request<AskedDoubt[]>('GET', `/doubts${place === undefined ? '' : `?place=${encodeURIComponent(place)}`}`),
  forgetDoubts: (place?: string) => request('DELETE', `/doubts${place === undefined ? '' : `?place=${encodeURIComponent(place)}`}`),
  report: (ref: string, message: string) => request('POST', '/reports', { ref, message }),

  friends: () => request<Friends>('GET', '/friends'),
  addFriend: (code: string) => request<{ name: string; friends: boolean }>('POST', '/friends', { code }),
  acceptFriend: (id: number) => request('POST', `/friends/${id}/accept`),
  removeFriend: (id: number) => request('DELETE', `/friends/${id}`),
  matches: () => request<MatchSummary[]>('GET', '/matches'),
  classrooms: () => request<{ teaching: ClassSummary[]; joined: ClassSummary[] }>('GET', '/classrooms'),
  classroom: (id: number) => request<ClassDetail>('GET', `/classrooms/${id}`),
  createClassroom: (body: { name: string; exam: Exam }) => request<{ id: number }>('POST', '/classrooms', body),
  changeClassroom: (id: number, body: { name?: string; archived?: boolean; newCode?: boolean }) => request('PATCH', `/classrooms/${id}`, body),
  joinClassroom: (code: string) => request<{ id: number; name: string }>('POST', '/classrooms/join', { code }),
  leaveClassroom: (id: number) => request('POST', `/classrooms/${id}/leave`),
  mixTeams: (id: number) => request('POST', `/classrooms/${id}/mix`),
  setTeam: (id: number, student: number, team: 0 | 1 | null) => request('PUT', `/classrooms/${id}/students/${student}`, { team }),
  removeStudent: (id: number, student: number) => request('DELETE', `/classrooms/${id}/students/${student}`),
  classInsight: (id: number) => request<ClassInsight>('GET', `/classrooms/${id}/insight`),
  studentReport: (id: number, student: number) => request<ClassReport>('GET', `/classrooms/${id}/students/${student}`),
  assign: (id: number, body: { kind: AssignmentKind; target: string; goal: number; note: string; dueAt: string | null }) => request<{ id: number }>('POST', `/classrooms/${id}/assignments`, body),
  unassign: (id: number, assignment: number) => request('DELETE', `/classrooms/${id}/assignments/${assignment}`),
  assignments: () => request<MyAssignment[]>('GET', '/assignments'),
  classes: () => request<{ id: number; mode: string; subject: string; at: string; players: { name: string; score: number; place: number }[] }[]>('GET', '/classes'),
  shop: () => request<{ coins: number; owned: string[] }>('GET', '/shop'),
  wear: (avatar: string) => request<Me>('PUT', '/me/avatar', { avatar }),

  adminOverview: () => request<AdminOverview>('GET', '/admin/overview'),
  adminUsers: (q: string, role: string, page: number) => request<{ total: number; users: AdminUser[] }>('GET', `/admin/users?${new URLSearchParams({ q, role, page: String(page) })}`),
  changeUser: (id: number, body: { role?: 'student' | 'teacher'; disabled?: boolean }) => request('PATCH', `/admin/users/${id}`, body),
  resetPassword: (id: number) => request<{ password: string }>('POST', `/admin/users/${id}/password`),
  signOutUser: (id: number) => request('POST', `/admin/users/${id}/sign-out`),
  testEmail: () => request('POST', '/admin/test-email'),
  adminInsight: () => request<AdminInsight>('GET', '/admin/insight'),
  adminActivity: () => request<AdminActivity>('GET', '/admin/activity'),
  adminUser: (id: number) => request<AdminUserDetail>('GET', `/admin/users/${id}`),
  adminTeam: () => request<AdminTeam>('GET', '/admin/team'),
  inviteAdmin: (email: string, permissions: Permission[]) => request<{ state: 'admin' | 'invited'; mailed: boolean }>('POST', '/admin/team', { email, permissions }),
  changeAdmin: (id: number, permissions: Permission[]) => request('PUT', `/admin/team/${id}`, { permissions }),
  removeAdmin: (id: number) => request('DELETE', `/admin/team/${id}`),
  uninvite: (email: string) => request('POST', '/admin/team/uninvite', { email }),
  adminTopic: (id: string) => request<TopicText>('GET', `/admin/topics/${id}`),
  saveTopic: (id: string, body: TopicText) => request('PUT', `/admin/topics/${id}`, body),
  resetTopic: (id: string) => request('DELETE', `/admin/topics/${id}`),
  changeTopic: (id: string, body: { name?: string; live?: boolean }) => request('PATCH', `/admin/topics/${id}`, body),
  addTopic: (chapter: string, body: NewTopic) => request<{ id: string }>('POST', `/admin/chapters/${chapter}/topics`, body),
  adminSyllabus: () => request<AdminSyllabus>('GET', '/admin/syllabus'),
  addChapter: (body: { subject: SubjectId; name: string; exams: Exam[]; topic: NewTopic }) => request<{ id: string; topic: string }>('POST', '/admin/chapters', body),
  changeChapter: (id: string, body: { name?: string; exams?: Exam[]; live?: boolean }) => request('PATCH', `/admin/chapters/${id}`, body),
  renameSubject: (id: SubjectId, name: string) => request('PUT', `/admin/subjects/${id}`, { name }),
  resolveReport: (id: number) => request('POST', `/admin/reports/${id}/resolve`),
  adminQuestions: (f: { unit: string; topic: string; difficulty: string; state: string; q: string }) => request<CustomQuestion[]>('GET', `/admin/questions?${new URLSearchParams(f)}`),
  saveQuestion: (q: Omit<CustomQuestion, 'id' | 'live' | 'deleted'>, id?: number) => request(id ? 'PUT' : 'POST', `/admin/questions${id ? `/${id}` : ''}`, q),
  importQuestions: (questions: unknown) => request<{ added: number }>('POST', '/admin/questions/import', { questions }),
  setQuestionLive: (id: number, live: boolean) => request('PATCH', `/admin/questions/${id}`, { live }),
  deleteQuestion: (id: number) => request('DELETE', `/admin/questions/${id}`),
  restoreQuestion: (id: number) => request('POST', `/admin/questions/${id}/restore`),
  builtInQuestions: (unit: string) => request<BuiltInQuestion[]>('GET', `/admin/builtin?unit=${unit}`),
  setBuiltInLive: (key: string, live: boolean) => request('PATCH', `/admin/builtin/${key}`, { live }),
  saveBuiltIn: (key: string, body: Pick<BuiltInQuestion, 'difficulty' | 'prompt' | 'options' | 'answer' | 'explanation'>) => request('PUT', `/admin/builtin/${key}`, body),
  resetBuiltIn: (key: string) => request('DELETE', `/admin/builtin/${key}`),
  saveLesson: (unit: string, body: { notes: string[]; formulas: string[]; video: string | null }) => request('PUT', `/admin/lessons/${unit}`, body),
  resetLesson: (unit: string) => request('DELETE', `/admin/lessons/${unit}`),
  adminGames: () => request<AdminGames>('GET', '/admin/games'),
  editGame: (id: string, body: { live?: boolean; name?: string; tagline?: string; how?: string[]; category?: number | null; levelsOff?: string[] }) => request('PUT', `/admin/games/${id}`, body),
  resetGame: (id: string) => request('DELETE', `/admin/games/${id}`),
  addCategory: (name: string) => request<{ id: number }>('POST', '/admin/categories', { name }),
  renameCategory: (id: number, name: string) => request('PUT', `/admin/categories/${id}`, { name }),
  removeCategory: (id: number) => request('DELETE', `/admin/categories/${id}`),
}
export type PaperRequest = { kind: 'practice' | 'unit' | 'pyq'; unit: string } | { kind: 'subject'; subject: SubjectId; exam: Exam } | { kind: 'mock'; pattern: string } | { kind: 'revision' | 'saved' }
