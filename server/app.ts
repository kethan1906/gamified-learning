/** The HTTP API, and in production the built client. */
import { existsSync } from 'node:fs'
import path from 'node:path'
import express, { type Request } from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import { z } from 'zod'
import { MISSION_IDS, type Run, type Save, type Solved } from '../shared/jeeverse'
import { levelFor } from '../shared/progression'
import type { GameStats, Leaderboard, Me, Notification } from '../shared/types'
import { createAuth, toUser } from './auth'
import { CHAPTERS, papers, SUBJECTS } from './content'
import { validTimeZone } from './days'
import type { Db } from './db'
import { errorHandler, HttpError, numericId, parse } from './http'
import { createQuizService } from './quizService'

const LEADERBOARD_SIZE = 20

const name = z.string({ error: 'Name is required.' }).trim().min(2, 'Name must be at least 2 characters.').max(40, 'Name must be at most 40 characters.')
const email = z.string({ error: 'Email is required.' }).trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address.'))
const newPassword = z.string({ error: 'Password is required.' }).min(8, 'Password must be at least 8 characters.').max(200, 'Password is too long.')
const anyPassword = z.string({ error: 'Password is required.' }).max(200)

/** Plausible ranges, so a broken client cannot store nonsense records. */
const gameResult = z.discriminatedUnion('game', [
  z.object({ game: z.literal('tic-tac-toe'), value: z.int().min(-1).max(1) }),
  z.object({ game: z.literal('reaction'), value: z.int().min(80).max(5000) }),
  z.object({ game: z.literal('sudoku'), value: z.int().min(20).max(86_400) }),
], { error: 'That is not a valid game result.' })

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
/** A device sends what it has; anything already stored is ignored. */
const missionSave = z.object({
  runs: z.array(z.object({ id: z.string().min(8).max(40), mission: z.enum(MISSION_IDS), score: z.int().min(0).max(100), time: z.number().min(0).max(7200), day, at: z.iso.datetime() })).max(80),
  solved: z.array(z.object({ question: z.string().regex(/^[a-z]+\d-q\d$/), day })).max(80),
})

interface AppOptions { secureCookie?: boolean; trustProxy?: number; rateLimits?: boolean; clientDir?: string; now?: () => Date }

export const createApp = (db: Db, { secureCookie = false, trustProxy, rateLimits = true, clientDir, now }: AppOptions = {}) => {
  const app = express()
  const auth = createAuth(db, secureCookie)
  const quizzes = createQuizService(db, now)
  const zone = (req: Request) => validTimeZone(req.get('X-Time-Zone'))
  const limit = (max: number) => rateLimit({ windowMs: 15 * 60_000, limit: max, skip: () => !rateLimits, message: { error: 'Too many requests. Try again in a few minutes.' } })

  if (trustProxy) app.set('trust proxy', trustProxy)
  // The CSP would force https for assets even on plain-http local runs without this override.
  // blob: is how the 3D loader hands model textures to the browser.
  app.use(helmet({ contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': null, 'img-src': ["'self'", 'data:', 'blob:'], 'connect-src': ["'self'", 'blob:', 'data:'] } }, strictTransportSecurity: secureCookie }))

  const api = express.Router()
  app.use('/api', limit(1000), express.json({ limit: '20kb' }), api)

  api.get('/health', (_req, res) => void res.json({ status: 'ok' }))

  const me = (userId: number, req: Request): Me => ({
    user: toUser(db.get('SELECT * FROM users WHERE id = ?', userId)!), stats: quizzes.stats(userId, zone(req)),
  })

  api.post('/auth/register', limit(20), async (req, res) => {
    const body = parse(z.object({ name, email, password: newPassword }), req.body)
    const id = await auth.register(body.name, body.email, body.password)
    auth.startSession(res, id)
    res.status(201).json(me(id, req))
  })
  api.post('/auth/login', limit(20), async (req, res) => {
    const body = parse(z.object({ email, password: anyPassword }), req.body)
    const id = await auth.login(body.email, body.password)
    auth.startSession(res, id)
    res.json(me(id, req))
  })
  api.post('/auth/logout', (req, res) => {
    auth.endSession(req, res)
    res.sendStatus(204)
  })

  /** Who is signed in, or null. Never a 401, so the client can ask before anyone has signed in. */
  api.get('/session', (req, res) => {
    const user = auth.findUser(req)
    res.json(user ? me(user.id, req) : null)
  })

  // Everything below needs a signed-in user.
  api.use(auth.requireUser)

  api.patch('/me', (req, res) => {
    const { user } = res.locals
    const body = parse(z.object({ name: name.optional(), onLeaderboard: z.boolean().optional() }), req.body)
    db.run('UPDATE users SET name = ?, on_leaderboard = ? WHERE id = ?', body.name ?? user.name, Number(body.onLeaderboard ?? user.on_leaderboard === 1), user.id)
    res.json(me(user.id, req))
  })
  api.put('/me/password', limit(20), async (req, res) => {
    const body = parse(z.object({ current: anyPassword, next: newPassword }), req.body)
    await auth.changePassword(req, res.locals.user, body.current, body.next)
    res.sendStatus(204)
  })
  api.delete('/me/progress', (_req, res) => {
    quizzes.reset(res.locals.user.id)
    res.sendStatus(204)
  })
  api.get('/me/progress', (_req, res) => void res.json(quizzes.progress(res.locals.user.id)))

  api.get('/subjects', (_req, res) => {
    const best = quizzes.bestScores(res.locals.user.id)
    const summary = (id: string, title: string, questions: number) => ({ id, title, questions, bestScore: best.get(id) ?? null })
    res.json([
      ...SUBJECTS.map((s) => ({
        id: s.id, name: s.name, blurb: s.blurb, kind: 'chapter', chapters: s.chapters.map((c) => summary(c.id, c.title, c.questions.length)),
      })),
      { id: 'neet', name: 'NEET', blurb: 'Mixed papers in physics, chemistry and biology.', kind: 'paper', chapters: papers.map((p) => summary(p.id, p.title, p.questions.length)) },
    ])
  })
  api.get('/chapters/:id', (req, res) => {
    const chapter = CHAPTERS.find((c) => c.source.id === req.params.id)
    if (!chapter) throw new HttpError(404, 'Chapter not found.')
    const { source, subject } = chapter
    res.json({
      id: source.id, title: source.title, questions: source.questions.length, bestScore: quizzes.bestScores(res.locals.user.id).get(source.id) ?? null,
      subjectId: subject.id, subjectName: subject.name, notes: source.notes, formulas: source.formulas,
    })
  })

  api.post('/quizzes/:id/attempts', (req, res) => void res.json(quizzes.start(res.locals.user.id, req.params.id, zone(req))))
  api.post('/attempts/:id/answers', (req, res) => {
    const body = parse(z.object({ questionId: z.string().max(60), choice: z.int().min(0) }), req.body)
    res.json(quizzes.answer(res.locals.user.id, numericId(req.params.id), body.questionId, body.choice, zone(req)))
  })

  api.get('/leaderboard', (req, res) => {
    const { period } = parse(z.object({ period: z.enum(['all', 'week']).default('all') }), req.query)
    const since = period === 'week' ? new Date(Date.now() - 7 * 86_400_000).toISOString() : ''
    const rows = db.all<{ userId: number; name: string; periodXp: number; totalXp: number; rank: number }>(`
      SELECT u.id AS userId, u.name,
             SUM(CASE WHEN a.completed_at > ? THEN a.xp ELSE 0 END) AS periodXp,
             SUM(a.xp) AS totalXp,
             RANK() OVER (ORDER BY SUM(CASE WHEN a.completed_at > ? THEN a.xp ELSE 0 END) DESC) AS rank
      FROM users u JOIN attempts a ON a.user_id = u.id AND a.completed_at IS NOT NULL
      WHERE u.on_leaderboard = 1
      GROUP BY u.id HAVING periodXp > 0
      ORDER BY periodXp DESC, u.id`, since, since)
      .map(({ totalXp, periodXp, ...r }) => ({ ...r, xp: periodXp, level: levelFor(totalXp).name, isYou: r.userId === res.locals.user.id }))
    res.json({ rows: rows.slice(0, LEADERBOARD_SIZE), you: rows.find((r) => r.isYou) ?? null } satisfies Leaderboard)
  })

  api.get('/notifications', (_req, res) => {
    const rows = db.all<Omit<Notification, 'read'> & { read: number }>(
      'SELECT id, title, message, link, read, created_at AS createdAt FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 20', res.locals.user.id,
    )
    res.json(rows.map((r) => ({ ...r, read: r.read === 1 })) satisfies Notification[])
  })
  api.post('/notifications/read', (_req, res) => {
    db.run('UPDATE notifications SET read = 1 WHERE user_id = ?', res.locals.user.id)
    res.sendStatus(204)
  })

  api.get('/games', (_req, res) => {
    const rows = db.all<{ game: string; value: number; n: number }>('SELECT game, value, COUNT(*) AS n FROM game_results WHERE user_id = ? GROUP BY game, value', res.locals.user.id)
    const of = (game: string) => rows.filter((r) => r.game === game)
    const outcomes = (value: number) => of('tic-tac-toe').find((r) => r.value === value)?.n ?? 0
    const record = (game: string) => ({ best: of(game).length ? Math.min(...of(game).map((r) => r.value)) : null, plays: of(game).reduce((sum, r) => sum + r.n, 0) })
    res.json({ ticTacToe: { wins: outcomes(1), draws: outcomes(0), losses: outcomes(-1) }, reaction: record('reaction'), sudoku: record('sudoku') } satisfies GameStats)
  })
  api.post('/games', (req, res) => {
    const { game, value } = parse(gameResult, req.body)
    db.run('INSERT INTO game_results (user_id, game, value, created_at) VALUES (?, ?, ?, ?)', res.locals.user.id, game, value, new Date().toISOString())
    res.sendStatus(201)
  })

  const missions = (userId: number): Save => ({
    runs: db.all<Run>('SELECT id, mission, score, time, day, at FROM mission_runs WHERE user_id = ? ORDER BY at', userId),
    solved: db.all<Solved>('SELECT question, day FROM mission_questions WHERE user_id = ?', userId),
  })
  api.get('/missions', (_req, res) => void res.json(missions(res.locals.user.id)))
  api.post('/missions', (req, res) => {
    const save = parse(missionSave, req.body)
    const userId = res.locals.user.id
    db.transaction(() => {
      for (const r of save.runs) db.run('INSERT OR IGNORE INTO mission_runs (user_id, id, mission, score, time, day, at) VALUES (?, ?, ?, ?, ?, ?, ?)', userId, r.id, r.mission, r.score, r.time, r.day, r.at)
      for (const q of save.solved) db.run('INSERT OR IGNORE INTO mission_questions (user_id, question, day) VALUES (?, ?, ?)', userId, q.question, q.day)
    })
    res.json(missions(userId))
  })

  api.use(() => { throw new HttpError(404, 'Not found.') })

  if (clientDir && existsSync(path.join(clientDir, 'index.html'))) {
    app.use('/assets', express.static(path.join(clientDir, 'assets'), { immutable: true, maxAge: '1y' }))
    app.use(express.static(clientDir))
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(clientDir, 'index.html')))
  }
  app.use(errorHandler)
  return app
}
