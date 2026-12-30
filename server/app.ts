/** The HTTP API, and in production the built client. */
import { existsSync } from 'node:fs'
import path from 'node:path'
import express, { type NextFunction, type Request, type Response } from 'express'
import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import { z } from 'zod'
import { LOG_MAX } from '../shared/dropzone/sim'
import { content } from '../shared/content'
import { MISSION_IDS, type Run, type Save, type Solved } from '../shared/jeeverse'
import { DAILY_GOALS, levelFor } from '../shared/progression'
import { topicById, unitById } from '../shared/syllabus'
import type { GameStats, Leaderboard, Me, Notification } from '../shared/types'
import { adminRoutes } from './admin'
import { createAuth, toUser, verifyPassword, type UserRow } from './auth'
import { createClassrooms } from './classrooms'
import { contentRoutes } from './contentAdmin'
import { CHAPTERS, papers as neetPapers, SUBJECTS } from './content'
import { validTimeZone } from './days'
import type { Db } from './db'
import { errorHandler, HttpError, numericId, parse } from './http'
import { createDoubts, type AiConfig } from './doubts'
import { createLearning } from './learn'
import { createPapers, type PaperRequest } from './papers'
import { createPeople } from './people'
import { createQuizService } from './quizService'
import { createRecovery, type GoogleConfig, type MailConfig } from './recovery'
import { createRewards } from './rewards'
import { createRoles, guard, isAdmin } from './roles'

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

const exam = z.enum(['jee', 'neet'])
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
/** A device sends what it has; anything already stored is ignored. */
const missionSave = z.object({
  runs: z.array(z.object({ id: z.string().min(8).max(40), mission: z.enum(MISSION_IDS), score: z.int().min(0).max(100), time: z.number().min(0).max(7200), day, at: z.iso.datetime() })).max(80),
  solved: z.array(z.object({ question: z.string().regex(/^[a-z]+\d-q\d$/), day })).max(80),
})

interface AppOptions { secureCookie?: boolean; trustProxy?: number; addressHeader?: string; rateLimits?: boolean; clientDir?: string; now?: () => Date; owner?: string; ai?: AiConfig; mail?: MailConfig; contact?: string; settingsProblems?: string[]; google?: GoogleConfig; site?: string; fetcher?: typeof fetch; online?: (userId: number) => boolean; signOut?: (userId: number) => void; live?: () => { online: number; rooms: number } }

export const createApp = (db: Db, { secureCookie = false, trustProxy, addressHeader, rateLimits = true, clientDir, now = () => new Date(), owner, ai, mail, contact, settingsProblems = [], google, site = 'http://localhost:8080', fetcher, online = () => false, signOut = () => {}, live = () => ({ online: 0, rooms: 0 }) }: AppOptions = {}) => {
  const app = express()
  const roles = createRoles(db, now, owner?.trim().toLowerCase()), auth = createAuth(db, secureCookie, roles)
  const quizzes = createQuizService(db, now)
  const rewards = createRewards(db, now)
  const learn = createLearning(db, quizzes, rewards, now)
  const papers = createPapers(db, quizzes, rewards, now)
  const people = createPeople(db, quizzes, rewards, now, online)
  const classrooms = createClassrooms(db, quizzes, now)
  const doubts = createDoubts(db, learn, now, ai, fetcher)
  const zone = (req: Request) => validTimeZone(req.get('X-Time-Zone'))
  /** Whom a limit counts. With the address of a proxy instead, all students would share one limit. */
  const address = (req: Request) => ipKeyGenerator((addressHeader && req.get(addressHeader)) || req.ip || 'unknown')
  const limit = (max: number) => rateLimit({ windowMs: 15 * 60_000, limit: max, skip: () => !rateLimits, keyGenerator: address, message: { error: 'Too many requests. Try again in a few minutes.' } })

  if (trustProxy) app.set('trust proxy', trustProxy)
  // The CSP would force https for assets even on plain-http local runs without this override.
  // blob: is how the 3D loader hands model textures to the browser.
  app.use(helmet({ contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': null, 'img-src': ["'self'", 'data:', 'blob:'], 'connect-src': ["'self'", 'ws:', 'wss:', 'blob:', 'data:'], 'frame-src': ['https://www.youtube-nocookie.com'] } }, strictTransportSecurity: secureCookie }))

  const api = express.Router()
  // The session cookie is SameSite=Strict already. This also turns away writes that a page of another site sends.
  const sameSite = (req: Request, _res: Response, next: NextFunction) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next()
    const origin = req.get('Origin'), from = origin && URL.canParse(origin) ? new URL(origin).host : null
    if (req.get('Sec-Fetch-Site') === 'cross-site' || (origin && from !== req.get('Host') && from !== new URL(site).host)) throw new HttpError(403, 'That request came from another site.')
    next()
  }
  /** Personal data must not stay in a cache on the way or in a shared browser. Slow answers are logged without what was asked. */
  const fresh = (req: Request, res: Response, next: NextFunction) => {
    res.set('Cache-Control', 'no-store')
    const start = performance.now()
    res.on('finish', () => { const ms = performance.now() - start; if (ms > 3000 && !req.path.startsWith('/doubts')) console.warn(`Slow: ${req.method} ${req.path.replace(/\d+/g, ':id')} took ${Math.round(ms)} ms`) })
    next()
  }
  // A whole school can share one address, so the general limit is wide. Signing in has a narrow one for each email.
  app.use('/api', fresh, limit(12_000), sameSite, express.json({ limit: '400kb' }), api)

  // The host calls this every few seconds, so it leaves the database alone: a sleeping free database should stay asleep.
  api.get('/health', (_req, res) => void res.json({ status: 'ok' }))
  /** Whether the database answers, and whether accounts will outlive a restart. For people and monitors, not for the host. */
  let checked = 0, works = false
  api.get('/ready', async (_req, res) => {
    if (Date.now() - checked > 10_000) { checked = Date.now(); works = await db.get('SELECT 1 AS n').then(() => true, (error) => { console.error('The database does not answer:', error); return false }) }
    res.status(works ? 200 : 503).json({ database: db.kind, works })
  })

  const me = async (userId: number, req: Request): Promise<Me> => ({
    user: toUser((await db.get<UserRow>('SELECT * FROM users WHERE id = ?', userId))!), stats: await quizzes.stats(userId, zone(req)),
  })

  /** Wrong passwords for one email from one address. Right ones are not counted. */
  const guess = rateLimit({ windowMs: 15 * 60_000, limit: 10, skip: () => !rateLimits, skipSuccessfulRequests: true, keyGenerator: (req: Request) => `${address(req)}|${String((req.body as { email?: unknown } | undefined)?.email ?? '').trim().toLowerCase().slice(0, 200)}`, message: { error: 'Too many wrong passwords for this account. Wait 15 minutes, or choose "Forgot password?".' } })
  api.post('/auth/register', limit(150), async (req, res) => {
    const body = parse(z.object({ name, email, password: newPassword, exam: exam.default('jee') }), req.body)
    const id = await auth.register(body.name, body.email, body.password, body.exam)
    await auth.startSession(res, id)
    res.status(201).json(await me(id, req))
  })
  api.post('/auth/login', limit(400), guess, async (req, res) => {
    const body = parse(z.object({ email, password: anyPassword }), req.body)
    const id = await auth.login(body.email, body.password)
    await auth.startSession(res, id)
    res.json(await me(id, req))
  })
  api.post('/auth/logout', async (req, res) => {
    const user = await auth.findUser(req)
    await auth.endSession(req, res)
    if (user) signOut(user.id)
    res.sendStatus(204)
  })

  const recovery = createRecovery({ db, auth, roles, now, mail, google, site, secureCookie, fetcher, signOut, limit, contact, email, password: newPassword })
  api.use(recovery)

  /** Who is signed in, or null. Never a 401, so the client can ask before anyone has signed in. */
  api.get('/session', async (req, res) => {
    const user = await auth.findUser(req)
    res.json(user ? await me(user.id, req) : null)
  })

  /** Names, texts and visibility that admins changed. Nothing in it is personal, so guests get it too. */
  api.get('/content', (_req, res) => void res.json(content()))

  // Everything below needs a signed-in user.
  api.use(auth.requireUser)

  api.patch('/me', async (req, res) => {
    const { user } = res.locals
    const body = parse(z.object({ name: name.optional(), onLeaderboard: z.boolean().optional(), exam: exam.optional(), dailyGoal: z.int().refine((n) => (DAILY_GOALS as readonly number[]).includes(n), 'Choose one of the goals.').optional(), classLevel: z.union([z.literal(11), z.literal(12)]).nullable().optional() }), req.body)
    await db.run('UPDATE users SET name = ?, on_leaderboard = ?, exam = ?, daily_goal = ?, class_level = ? WHERE id = ?', body.name ?? user.name, Number(body.onLeaderboard ?? user.on_leaderboard === 1), body.exam ?? user.exam, body.dailyGoal ?? user.daily_goal, body.classLevel === undefined ? user.class_level : body.classLevel, user.id)
    res.json(await me(user.id, req))
  })
  api.put('/me/password', limit(20), async (req, res) => {
    const body = parse(z.object({ current: anyPassword, next: newPassword }), req.body)
    await auth.changePassword(req, res.locals.user, body.current, body.next)
    signOut(res.locals.user.id)
    res.sendStatus(204)
  })
  /** Everything that belongs to the account goes with it. The password, or the email of an account without one, shows that it is meant. */
  api.delete('/me', limit(20), async (req, res) => {
    const { user } = res.locals, body = parse(z.object({ password: anyPassword.optional(), email: z.string().max(200).optional() }), req.body)
    if (isAdmin(user.role)) throw new HttpError(409, user.role === 'super_admin' ? 'The super admin account cannot be deleted, or nobody could manage the site.' : 'An admin account cannot be deleted. Ask the super admin to take the role away first.')
    if (user.password_hash ? !(await verifyPassword(body.password ?? '', user.password_hash)) : body.email?.trim().toLowerCase() !== user.email) throw new HttpError(400, user.password_hash ? 'That password is wrong.' : 'That is not the email of this account.')
    await db.run('DELETE FROM users WHERE id = ?', user.id)
    signOut(user.id)
    await auth.endSession(req, res)
    res.sendStatus(204)
  })
  api.delete('/me/progress', async (_req, res) => {
    await quizzes.reset(res.locals.user.id)
    res.sendStatus(204)
  })
  api.get('/me/progress', async (_req, res) => void res.json(await quizzes.progress(res.locals.user.id)))

  api.get('/subjects', async (_req, res) => {
    const best = await quizzes.bestScores(res.locals.user.id)
    const summary = (id: string, title: string, questions: number) => ({ id, title, questions, bestScore: best.get(id) ?? null })
    res.json([
      ...SUBJECTS.map((s) => ({
        id: s.id, name: s.name, blurb: s.blurb, kind: 'chapter', chapters: s.chapters.map((c) => summary(c.id, c.title, c.questions.length)),
      })),
      { id: 'neet', name: 'NEET', blurb: 'Mixed papers in physics, chemistry and biology.', kind: 'paper', chapters: neetPapers.map((p) => summary(p.id, p.title, p.questions.length)) },
    ])
  })
  api.get('/chapters/:id', async (req, res) => {
    const chapter = CHAPTERS.find((c) => c.source.id === req.params.id)
    if (!chapter) throw new HttpError(404, 'Chapter not found.')
    const { source, subject } = chapter
    res.json({
      id: source.id, title: source.title, questions: source.questions.length, bestScore: (await quizzes.bestScores(res.locals.user.id)).get(source.id) ?? null,
      subjectId: subject.id, subjectName: subject.name, notes: source.notes, formulas: source.formulas,
    })
  })

  api.post('/quizzes/:id/attempts', async (req, res) => void res.json(await quizzes.start(res.locals.user.id, req.params.id, zone(req))))
  api.post('/attempts/:id/answers', async (req, res) => {
    const body = parse(z.object({ questionId: z.string().max(60), choice: z.int().min(0) }), req.body)
    res.json(await quizzes.answer(res.locals.user.id, numericId(req.params.id), body.questionId, body.choice, zone(req)))
  })

  api.get('/leaderboard', async (req, res) => {
    const { period, among } = parse(z.object({ period: z.enum(['all', 'week']).default('all'), among: z.enum(['everyone', 'friends']).default('everyone') }), req.query)
    const since = period === 'week' ? new Date(now().getTime() - 7 * 86_400_000).toISOString() : '', you = res.locals.user.id
    const totals = await db.all<{ userId: number; name: string; periodXp: number; totalXp: number }>(`
      SELECT u.id AS "userId", u.name, SUM(CASE WHEN e.at > ? THEN e.xp ELSE 0 END) AS "periodXp", SUM(e.xp) AS "totalXp"
      FROM users u JOIN (SELECT user_id, xp, completed_at AS at FROM attempts WHERE completed_at IS NOT NULL UNION ALL SELECT user_id, xp, at FROM xp_events) AS e ON e.user_id = u.id
      WHERE u.on_leaderboard = 1 ${among === 'friends' ? 'AND (u.id = ? OR (EXISTS (SELECT 1 FROM friendships f WHERE f.user_id = ? AND f.friend_id = u.id) AND EXISTS (SELECT 1 FROM friendships f WHERE f.friend_id = ? AND f.user_id = u.id)))' : ''}
      GROUP BY u.id, u.name HAVING SUM(CASE WHEN e.at > ? THEN e.xp ELSE 0 END) > 0
      ORDER BY 3 DESC, u.id`, since, ...(among === 'friends' ? [you, you, you] : []), since)
    const rows = totals.map(({ totalXp, periodXp, ...r }) => ({ ...r, xp: periodXp, rank: 1 + totals.findIndex((o) => o.periodXp === periodXp), level: levelFor(totalXp).name, isYou: r.userId === you }))
    res.json({ rows: rows.slice(0, LEADERBOARD_SIZE), you: rows.find((r) => r.isYou) ?? null } satisfies Leaderboard)
  })

  api.get('/notifications', async (_req, res) => {
    const rows = await db.all<Omit<Notification, 'read'> & { read: number }>(
      'SELECT id, title, message, link, read, created_at AS "createdAt" FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 20', res.locals.user.id,
    )
    res.json(rows.map((r) => ({ ...r, read: r.read === 1 })) satisfies Notification[])
  })
  api.post('/notifications/read', async (_req, res) => {
    await db.run('UPDATE notifications SET read = 1 WHERE user_id = ?', res.locals.user.id)
    res.sendStatus(204)
  })

  api.get('/games', async (_req, res) => {
    const rows = await db.all<{ game: string; value: number; n: number }>('SELECT game, value, COUNT(*) AS n FROM game_results WHERE user_id = ? GROUP BY game, value', res.locals.user.id)
    const of = (game: string) => rows.filter((r) => r.game === game)
    const outcomes = (value: number) => of('tic-tac-toe').find((r) => r.value === value)?.n ?? 0
    const record = (game: string) => ({ best: of(game).length ? Math.min(...of(game).map((r) => r.value)) : null, plays: of(game).reduce((sum, r) => sum + r.n, 0) })
    res.json({ ticTacToe: { wins: outcomes(1), draws: outcomes(0), losses: outcomes(-1) }, reaction: record('reaction'), sudoku: record('sudoku') } satisfies GameStats)
  })
  api.post('/games', async (req, res) => {
    const { game, value } = parse(gameResult, req.body)
    await db.run('INSERT INTO game_results (user_id, game, value, created_at) VALUES (?, ?, ?, ?)', res.locals.user.id, game, value, new Date().toISOString())
    res.sendStatus(201)
  })

  const missions = async (userId: number): Promise<Save> => ({
    runs: await db.all<Run>('SELECT id, mission, score, time, day, at FROM mission_runs WHERE user_id = ? ORDER BY at', userId),
    solved: await db.all<Solved>('SELECT question, day FROM mission_questions WHERE user_id = ?', userId),
  })
  api.get('/missions', async (_req, res) => void res.json(await missions(res.locals.user.id)))
  api.post('/missions', async (req, res) => {
    const save = parse(missionSave, req.body)
    const userId = res.locals.user.id
    await db.transaction(async () => {
      for (const r of save.runs) await db.run('INSERT INTO mission_runs (user_id, id, mission, score, time, day, at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING', userId, r.id, r.mission, r.score, r.time, r.day, r.at)
      for (const q of save.solved) await db.run('INSERT INTO mission_questions (user_id, question, day) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', userId, q.question, q.day)
    })
    res.json(await missions(userId))
  })

  /* ---------- learning ---------- */
  const unitId = z.string().refine((id) => unitById.has(id), 'That unit is not in the syllabus.')
  const moveBody = z.object({ move: z.array(z.number()).max(LOG_MAX + 1) })
  api.get('/learning', async (_req, res) => void res.json(await learn.learning(res.locals.user.id)))
  api.get('/dashboard', async (req, res) => {
    const { user } = res.locals
    res.json(await learn.dashboard(user, zone(req), await papers.list(user.id, zone(req), 4), await papers.revision(user.id, zone(req))))
  })
  api.get('/units/:id', async (req, res) => void res.json(await learn.unit(res.locals.user.id, req.params.id)))
  api.post('/plays', async (req, res) => {
    const body = parse(z.object({ game: z.string().max(40), level: z.string().max(40) }), req.body)
    res.status(201).json(await learn.start(res.locals.user.id, body.game, body.level))
  })
  api.post('/plays/:id/hint', async (req, res) => void res.json(await learn.hint(res.locals.user.id, numericId(req.params.id))))
  api.post('/plays/:id/moves', async (req, res) => void res.json(await learn.move(res.locals.user.id, numericId(req.params.id), parse(moveBody, req.body).move, zone(req))))
  api.get('/cup', async (_req, res) => void res.json(await learn.cup(res.locals.user.id)))
  api.post('/cup/:round', async (req, res) => void res.json(await learn.cupMove(res.locals.user.id, parse(z.coerce.number().int().min(0).max(4), req.params.round), parse(moveBody, req.body).move, zone(req))))

  /* ---------- practice, tests and revision ---------- */
  const paperRequest = z.discriminatedUnion('kind', [
    z.object({ kind: z.enum(['practice', 'unit', 'pyq']), unit: unitId }), z.object({ kind: z.literal('subject'), subject: z.enum(['physics', 'chemistry', 'mathematics', 'biology']), exam }),
    z.object({ kind: z.literal('mock'), pattern: z.string().max(20) }), z.object({ kind: z.enum(['revision', 'saved']) }),
  ], { error: 'Choose what to practise.' })
  api.get('/papers', async (req, res) => void res.json(await papers.list(res.locals.user.id, zone(req))))
  api.post('/papers', async (req, res) => void res.status(201).json(await papers.create(res.locals.user.id, parse(paperRequest, req.body) as PaperRequest, zone(req))))
  api.get('/papers/:id', async (req, res) => void res.json(await papers.open(res.locals.user.id, numericId(req.params.id), zone(req))))
  const given = { value: z.number().nullable(), marked: z.boolean(), seconds: z.number().min(0).max(86_400).transform(Math.round) }
  api.put('/papers/:id/responses', async (req, res) => {
    const body = parse(z.object({ questionId: z.string().max(80), ...given }), req.body)
    res.json(await papers.respond(res.locals.user.id, numericId(req.params.id), body.questionId, { value: body.value, marked: body.marked, seconds: Math.round(body.seconds) }, zone(req)))
  })
  api.post('/papers/:id/submit', async (req, res) => void res.json(await papers.submit(res.locals.user.id, numericId(req.params.id), zone(req), parse(z.object({ late: z.record(z.string().max(80), z.object(given)).refine((l) => Object.keys(l).length <= 200, 'Too many answers.').default({}) }), req.body).late)))
  api.post('/papers/:id/bookmarks', async (req, res) => {
    const body = parse(z.object({ questionId: z.string().max(80), on: z.boolean() }), req.body)
    await papers.bookmark(res.locals.user.id, numericId(req.params.id), body.questionId, body.on)
    res.sendStatus(204)
  })
  api.get('/revision', async (req, res) => void res.json(await papers.revision(res.locals.user.id, zone(req))))

  /** Per student, because an answer can cost money. */
  const askLimit = rateLimit({ windowMs: 60 * 60_000, limit: 30, skip: () => !rateLimits, keyGenerator: (_req: Request, res: Response) => `doubt-${res.locals.user.id}`, message: { error: 'That is 30 doubts in an hour. Take a short break and come back.' } })
  const askDaily = rateLimit({ windowMs: 24 * 60 * 60_000, limit: 120, skip: () => !rateLimits, keyGenerator: (_req: Request, res: Response) => `doubts-${res.locals.user.id}`, message: { error: 'That is 120 doubts in a day. The helper is back tomorrow, and the notes are always open.' } })
  api.post('/doubts', askLimit, askDaily, async (req, res) => {
    const body = parse(z.object({ question: z.string().trim().min(2, 'Write your doubt in a few words.').max(1000, 'Keep it under 1000 characters.'), unit: unitId.optional(), topic: z.string().refine((id) => topicById.has(id), 'That topic is not in the syllabus.').optional(), help: z.enum(['answer', 'hint', 'steps', 'simple']).default('answer') }), req.body)
    res.json(await doubts.answer(res.locals.user.id, body.question, body.unit, body.help, body.topic))
  })
  const place = z.object({ place: z.string().max(120).optional() })
  api.get('/doubts', async (req, res) => void res.json(await doubts.history(res.locals.user.id, parse(place, req.query).place)))
  api.delete('/doubts', async (req, res) => { await doubts.forget(res.locals.user.id, parse(place, req.query).place); res.sendStatus(204) })
  api.post('/reports', limit(30), async (req, res) => {
    const body = parse(z.object({ ref: z.string().min(1).max(120), message: z.string().trim().min(3, 'Say what is wrong.').max(500) }), req.body)
    await db.run('INSERT INTO reports (user_id, ref, message, created_at) VALUES (?, ?, ?, ?)', res.locals.user.id, body.ref, body.message, now().toISOString())
    res.sendStatus(201)
  })

  api.get('/topics/:id', async (req, res) => void res.json(await learn.topic(res.locals.user.id, req.params.id)))
  api.post('/topics/:id/check', async (req, res) => void res.json(await learn.checkTopic(res.locals.user.id, req.params.id, parse(z.object({ choice: z.int().min(0).max(3) }), req.body).choice, zone(req))))
  api.get('/plays', async (req, res) => void res.json(await people.plays(res.locals.user.id, parse(z.object({ before: z.coerce.number().int().min(1).max(2_147_483_647).default(2_147_483_647) }), req.query).before)))

  /* ---------- classrooms ---------- */
  const className = z.string({ error: 'Give the classroom a name.' }).trim().min(2, 'Give the classroom a name.').max(60, 'That name is too long.')
  api.get('/classrooms', async (_req, res) => void res.json(await classrooms.list(res.locals.user)))
  api.post('/classrooms', limit(40), async (req, res) => { const b = parse(z.object({ name: className, exam }), req.body); res.status(201).json({ id: await classrooms.create(res.locals.user, b.name, b.exam) }) })
  api.post('/classrooms/join', limit(40), async (req, res) => void res.json(await classrooms.join(res.locals.user, parse(z.object({ code: z.string().max(20) }), req.body).code)))
  api.get('/assignments', async (_req, res) => void res.json(await classrooms.due(res.locals.user)))
  api.get('/classrooms/:id', async (req, res) => void res.json(await classrooms.detail(res.locals.user, numericId(req.params.id))))
  api.patch('/classrooms/:id', async (req, res) => { await classrooms.change(res.locals.user, numericId(req.params.id), parse(z.object({ name: className.optional(), archived: z.boolean().optional(), newCode: z.boolean().optional() }), req.body)); res.sendStatus(204) })
  api.post('/classrooms/:id/leave', async (req, res) => { await classrooms.leave(res.locals.user, numericId(req.params.id)); res.sendStatus(204) })
  api.post('/classrooms/:id/mix', async (req, res) => { await classrooms.mix(res.locals.user, numericId(req.params.id)); res.sendStatus(204) })
  api.get('/classrooms/:id/insight', async (req, res) => void res.json(await classrooms.insight(res.locals.user, numericId(req.params.id))))
  api.get('/classrooms/:id/students/:student', async (req, res) => void res.json(await classrooms.report(res.locals.user, numericId(req.params.id), numericId(req.params.student))))
  api.put('/classrooms/:id/students/:student', async (req, res) => { await classrooms.team(res.locals.user, numericId(req.params.id), numericId(req.params.student), parse(z.object({ team: z.union([z.literal(0), z.literal(1)]).nullable() }), req.body).team); res.sendStatus(204) })
  api.delete('/classrooms/:id/students/:student', async (req, res) => { await classrooms.remove(res.locals.user, numericId(req.params.id), numericId(req.params.student)); res.sendStatus(204) })
  api.post('/classrooms/:id/assignments', async (req, res) => {
    const b = parse(z.object({ kind: z.enum(['game', 'topic', 'practice', 'test']), target: z.string().max(120), goal: z.int().min(1).max(100).default(1), note: z.string().trim().max(300).default(''), dueAt: z.iso.datetime().nullable().default(null) }), req.body)
    res.status(201).json({ id: await classrooms.assign(res.locals.user, numericId(req.params.id), b) })
  })
  api.delete('/classrooms/:id/assignments/:assignment', async (req, res) => { await classrooms.unassign(res.locals.user, numericId(req.params.id), numericId(req.params.assignment)); res.sendStatus(204) })

  /* ---------- people ---------- */
  api.get('/friends', async (_req, res) => void res.json(await people.friends(res.locals.user)))
  api.post('/friends', limit(60), async (req, res) => void res.json(await people.addFriend(res.locals.user, parse(z.object({ code: z.string().max(20) }), req.body).code)))
  api.post('/friends/:id/accept', async (req, res) => { await people.accept(res.locals.user, numericId(req.params.id)); res.sendStatus(204) })
  api.delete('/friends/:id', async (req, res) => { await people.removeFriend(res.locals.user, numericId(req.params.id)); res.sendStatus(204) })
  api.get('/matches', async (_req, res) => void res.json(await people.history(res.locals.user.id)))
  api.get('/classes', async (_req, res) => void res.json(await people.classes(res.locals.user.id)))
  api.get('/shop', async (_req, res) => void res.json(await people.shop(res.locals.user)))
  api.put('/me/avatar', async (req, res) => { await people.wear(res.locals.user, parse(z.object({ avatar: z.string().max(40) }), req.body).avatar); res.json(await me(res.locals.user.id, req)) })

  /* ---------- admin ---------- */
  // Every address below /admin goes through one guard, which is closed for what it does not know.
  api.use('/admin', guard, adminRoutes(db, { auth, learn, doubts, signOut, live, now, mail: Boolean(mail), google: Boolean(google), recovery, settingsProblems, owner: owner?.trim().toLowerCase(), site }), contentRoutes(db, { learn, doubts, now }))

  api.use(() => { throw new HttpError(404, 'Not found.') })

  if (clientDir && existsSync(path.join(clientDir, 'index.html'))) {
    app.use('/assets', express.static(path.join(clientDir, 'assets'), { immutable: true, maxAge: '1y' }))
    // A page opened before a new version may ask for a file that is gone. It has to hear 404, not get the start page as a script.
    app.use('/assets', (_req, res) => void res.sendStatus(404))
    // The browser must always ask for the newest service worker, or an old one could keep an old version alive.
    app.get('/sw.js', (_req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(clientDir, 'sw.js')))
    app.use(express.static(clientDir))
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(clientDir, 'index.html')))
  }
  app.use(errorHandler)
  return Object.assign(app, { services: { auth, roles, quizzes, rewards, people, classrooms, recovery } })
}
