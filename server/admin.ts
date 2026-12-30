/** Content management. Everything here needs the admin role. */
import express, { type NextFunction, type Request, type Response } from 'express'
import { z } from 'zod'
import { gameById } from '../shared/games'
import { unitById } from '../shared/syllabus'
import type { AdminActivity, AdminInsight, AdminOverview, AdminUser, CustomQuestion } from '../shared/types'
import { BANK_SIZE } from './content/bank'
import type { Auth } from './auth'
import { TOPIC_LESSONS } from './content/topics'
import { localDay, previousDay } from './days'
import type { Db } from './db'
import type { Doubts } from './doubts'
import { HttpError, numericId, parse, problems } from './http'
import type { Learn } from './learn'

const unit = z.string().refine((id) => unitById.has(id), 'Choose a unit from the syllabus.')
const question = z.object({
  unit, exam: z.enum(['jee', 'neet']).nullable().default(null), difficulty: z.enum(['easy', 'medium', 'hard']),
  prompt: z.string().trim().min(8, 'The question is too short.').max(2000), options: z.array(z.string().trim().min(1, 'No option may be empty.').max(300)).length(4, 'Give four options, or none for a numerical answer.').nullable(),
  answer: z.number({ error: 'Give the answer.' }), explanation: z.string().trim().min(5, 'Explain the answer.').max(3000),
  source: z.string().trim().min(6, 'Name the paper exactly, for example "JEE Main, 24 January 2026, Shift 1".').max(120).nullable().default(null), year: z.int().min(1980).max(2100).nullable().default(null),
}).refine((q) => !q.options || (Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4), 'The answer must be the number of an option.')
  .refine((q) => !q.options || new Set(q.options).size === 4, 'The options must all be different.')
  .refine((q) => (q.source === null) === (q.year === null), 'A previous-year question needs both its paper and its year.')
const videoUrl = z.url({ protocol: /^https$/, error: 'Give a full https address.' }).nullable()

interface Row { id: number; unit: string; exam: 'jee' | 'neet' | null; difficulty: 'easy' | 'medium' | 'hard'; prompt: string; options: string | null; answer: number; explanation: string; source: string | null; year: number | null; live: number }
const show = (r: Row): CustomQuestion => ({ id: r.id, unit: r.unit, exam: r.exam, difficulty: r.difficulty, prompt: r.prompt, options: r.options ? JSON.parse(r.options) : null, answer: r.answer, explanation: r.explanation, source: r.source, year: r.year, live: r.live === 1 })

/** What the admin pages need from the rest of the server. */
export interface AdminDeps { auth: Auth; learn: Learn; doubts: Doubts; signOut: (userId: number) => void; live: () => { online: number; rooms: number }; now: () => Date; mail: boolean; google: boolean; recovery: { callback: string; test: (to: string) => Promise<void>; check: () => Promise<string | null>; checkGoogle: () => Promise<string | null> }; settingsProblems: string[] }

export const adminRoutes = (db: Db, { auth, learn, doubts, signOut, live, now, mail, google, recovery, settingsProblems }: AdminDeps) => {
  const api = express.Router()
  api.use((_req: Request, res: Response, next: NextFunction) => { if (res.locals.user.role !== 'admin') throw new HttpError(403, 'This page is for admins.'); next() })
  const count = async (table: string) => (await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))!.n

  const note = (res: Response, action: string, about: string) => db.run('INSERT INTO audit_log (admin_id, action, about, at) VALUES (?, ?, ?, ?)', res.locals.user.id, action, about, now().toISOString())

  /* accounts */
  api.get('/users', async (req, res) => {
    const { q, role, page } = parse(z.object({ q: z.string().max(80).default(''), role: z.enum(['', 'student', 'teacher', 'admin']).default(''), page: z.coerce.number().int().min(0).max(100_000).default(0) }), req.query)
    // The search text is a value, so % and _ in it are matched as themselves.
    const like = `%${q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`, where = `(LOWER(u.name) LIKE ? ESCAPE '\\' OR LOWER(u.email) LIKE ? ESCAPE '\\') AND (? = '' OR u.role = ?)`
    const rows = await db.all<Omit<AdminUser, 'disabled'> & { disabled: number }>(`SELECT u.id, u.name, u.email, u.role, u.exam, u.disabled, u.created_at AS "createdAt", u.rating, (SELECT COALESCE(SUM(xp), 0) FROM attempts WHERE user_id = u.id AND completed_at IS NOT NULL) + (SELECT COALESCE(SUM(xp), 0) FROM xp_events WHERE user_id = u.id) AS xp, (SELECT MAX(at) FROM evidence WHERE user_id = u.id) AS "lastSeen" FROM users u WHERE ${where} ORDER BY u.id DESC LIMIT 25 OFFSET ${page * 25}`, like, like, role, role)
    res.json({ total: (await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM users u WHERE ${where}`, like, like, role, role))!.n, users: rows.map((r) => ({ ...r, disabled: r.disabled === 1 })) })
  })
  const other = async (req: Request, res: Response) => {
    const u = await db.get<{ id: number; name: string; role: string }>('SELECT id, name, role FROM users WHERE id = ?', numericId(req.params.id))
    if (!u) throw new HttpError(404, 'That account does not exist.')
    // An admin who locks themselves out could not undo it here.
    if (u.id === res.locals.user.id) throw new HttpError(409, 'You cannot change your own account here.')
    return u
  }
  api.patch('/users/:id', async (req, res) => {
    const u = await other(req, res), to = parse(z.object({ role: z.enum(['student', 'teacher', 'admin']).optional(), disabled: z.boolean().optional() }), req.body)
    await db.transaction(async () => {
      if (to.role) { await db.run('UPDATE users SET role = ? WHERE id = ?', to.role, u.id); await note(res, `Changed role from ${u.role} to ${to.role}`, u.name) }
      if (to.disabled !== undefined) { await db.run('UPDATE users SET disabled = ? WHERE id = ?', Number(to.disabled), u.id); if (to.disabled) await db.run('DELETE FROM sessions WHERE user_id = ?', u.id); await note(res, to.disabled ? 'Suspended' : 'Restored', u.name) }
    })
    signOut(u.id)
    res.sendStatus(204)
  })
  /** For somebody who has forgotten a password: a temporary one, shown once to the admin and stored only as a hash. */
  api.post('/users/:id/password', async (req, res) => { const u = await other(req, res), password = await auth.temporaryPassword(u.id); signOut(u.id); await note(res, 'Set a temporary password', u.name); res.json({ password }) })
  api.post('/users/:id/sign-out', async (req, res) => { const u = await other(req, res); await db.run('DELETE FROM sessions WHERE user_id = ?', u.id); signOut(u.id); await note(res, 'Signed out everywhere', u.name); res.sendStatus(204) })

  api.get('/activity', async (_req, res) => {
    const days: string[] = [localDay(now(), 'Asia/Kolkata')]; while (days.length < 14) days.unshift(previousDay(days[0]))
    const seen = await db.all<{ day: string; students: number; plays: number }>("SELECT day, COUNT(DISTINCT user_id) AS students, SUM(CASE WHEN source = 'game' THEN 1 ELSE 0 END) AS plays FROM evidence WHERE day >= ? GROUP BY day", days[0])
    const rooms = await db.all<Omit<AdminActivity['classrooms'][number], 'archived'> & { archived: number }>('SELECT c.id, c.name, c.archived, t.name AS teacher, (SELECT COUNT(*) FROM classroom_members m WHERE m.classroom_id = c.id) AS students, (SELECT COUNT(*) FROM assignments a WHERE a.classroom_id = c.id) AS assignments, (SELECT COUNT(*) FROM matches x WHERE x.classroom_id = c.id) AS matches FROM classrooms c JOIN users t ON t.id = c.teacher_id ORDER BY c.id DESC LIMIT 100')
    res.json({ days: days.map((day) => seen.find((s) => s.day === day) ?? { day, students: 0, plays: 0 }), log: await db.all('SELECT l.id, u.name AS admin, l.action, l.about, l.at FROM audit_log l LEFT JOIN users u ON u.id = l.admin_id ORDER BY l.id DESC LIMIT 40'), classrooms: rooms.map((r) => ({ ...r, archived: r.archived === 1 })), ...live() } satisfies AdminActivity)
  })
  const START = new Date(Date.now() - process.uptime() * 1000).toISOString()
  api.get('/insight', async (_req, res) => {
    const day = (n: number) => { let d = localDay(now(), 'Asia/Kolkata'); for (let i = 0; i < n; i++) d = previousDay(d); return d }, since = new Date(now().getTime() - 30 * 86_400_000).toISOString(), n = async (sql: string, ...p: string[]) => (await db.get<{ n: number }>(sql, ...p))!.n
    const roles = await db.all<{ role: 'student' | 'teacher' | 'admin'; n: number }>('SELECT role, COUNT(*) AS n FROM users GROUP BY role'), of = (r: string) => roles.find((x) => x.role === r)?.n ?? 0
    const joined = await db.all<{ at: string }>('SELECT created_at AS at FROM users WHERE created_at > ?', since), days = Array.from({ length: 30 }, (_, i) => day(29 - i)), on = joined.map((u) => localDay(new Date(u.at), 'Asia/Kolkata'))
    const asked = (await db.get<{ asked: number; answered: number }>('SELECT COUNT(*) AS asked, COUNT(answer) AS answered FROM doubts WHERE at > ?', since))!
    const started = performance.now(), schema = await n('SELECT MAX(version) AS n FROM schema_version'), databaseMs = Math.round(performance.now() - started)
    res.json({
      roles: { student: of('student'), teacher: of('teacher'), admin: of('admin') }, suspended: await n('SELECT COUNT(*) AS n FROM users WHERE disabled = 1'),
      active7: await n('SELECT COUNT(DISTINCT user_id) AS n FROM evidence WHERE day >= ?', day(6)), active30: await n('SELECT COUNT(DISTINCT user_id) AS n FROM evidence WHERE day >= ?', day(29)),
      joined: days.map((d) => ({ day: d, count: on.filter((x) => x === d).length })),
      teachers: { withClass: await n('SELECT COUNT(DISTINCT teacher_id) AS n FROM classrooms WHERE archived = 0'), classrooms: await n('SELECT COUNT(*) AS n FROM classrooms WHERE archived = 0'), assignments: await n('SELECT COUNT(*) AS n FROM assignments'), matches: await n('SELECT COUNT(*) AS n FROM matches WHERE classroom_id IS NOT NULL') },
      units: await db.all("SELECT unit, COUNT(*) AS answers, SUM(CASE WHEN score = 1 THEN 1 ELSE 0 END) AS \"right\" FROM evidence WHERE day >= ? AND source NOT IN ('game', 'game-miss', 'cup') GROUP BY unit ORDER BY COUNT(*) DESC", day(29)),
      papers: (await db.all<{ kind: AdminInsight['papers'][number]['kind']; started: number; finished: number; marks: number | null; most: number | null }>('SELECT kind, COUNT(*) AS started, COUNT(submitted_at) AS finished, SUM(CASE WHEN submitted_at IS NOT NULL THEN marks END) AS marks, SUM(CASE WHEN submitted_at IS NOT NULL THEN max_marks END) AS most FROM papers WHERE started_at > ? GROUP BY kind ORDER BY COUNT(*) DESC', since)).map(({ marks, most, ...p }) => ({ ...p, percent: most ? Math.round(100 * (marks ?? 0) / most) : null })),
      games: await db.all('SELECT game, COUNT(*) AS plays, COUNT(DISTINCT user_id) AS players, SUM(solved) AS solved FROM plays WHERE started_at > ? AND tries > 0 GROUP BY game ORDER BY COUNT(*) DESC, game LIMIT 15', since),
      doubts: asked,
      health: { database: db.kind, databaseMs, schema, upSince: START, memoryMb: Math.round(process.memoryUsage().rss / 1_048_576), version: (process.env.RENDER_GIT_COMMIT ?? 'local').slice(0, 7), errors: problems.count, lastError: problems.last, ai: doubts.enabled, mail, google, googleCallback: recovery.callback, problems: [...settingsProblems, ...(await Promise.all([recovery.check(), recovery.checkGoogle()])).filter((p) => p !== null)] },
    } satisfies AdminInsight)
  })
  /** To the admin's own address and to nobody else. */
  api.post('/test-email', async (_req, res) => { await recovery.test(res.locals.user.email); await note(res, 'Sent a test email', 'to themselves'); res.sendStatus(204) })
  const lines = (max: number) => z.array(z.string().trim().min(1).max(1500)).min(1, 'Write at least one line.').max(max)
  api.put('/topics/:id', async (req, res) => { const id = String(req.params.id); await learn.editTopic(id, parse(z.object({ goals: lines(6), text: lines(8) }), req.body)); doubts.refresh(); await note(res, 'Edited a topic', id); res.sendStatus(204) })
  api.delete('/topics/:id', async (req, res) => { const id = String(req.params.id); await learn.editTopic(id, null); doubts.refresh(); await note(res, 'Restored a topic', id); res.sendStatus(204) })
  api.get('/topics/:id', async (req, res) => { const id = String(req.params.id); if (!TOPIC_LESSONS.has(id)) throw new HttpError(404, 'That topic is not in the syllabus.'); res.json(await learn.topicText(id)) })

  /* content */
  api.get('/overview', async (_req, res) => {
    const reports = await db.all<AdminOverview['reports'][number]>('SELECT r.id, u.name, r.ref, r.message, r.created_at AS "createdAt" FROM reports r JOIN users u ON u.id = r.user_id WHERE r.resolved = 0 ORDER BY r.id DESC LIMIT 50')
    res.json({ users: await count('users'), plays: await count('plays'), papers: await count('papers'), matches: await count('matches'), questions: { ...BANK_SIZE, custom: await count('custom_questions') }, reports, hidden: await learn.hidden(), database: db.kind, ai: doubts.enabled } satisfies AdminOverview)
  })
  api.post('/reports/:id/resolve', async (req, res) => { await db.run('UPDATE reports SET resolved = 1 WHERE id = ?', numericId(req.params.id)); await note(res, 'Closed a report', `Report ${String(req.params.id)}`); res.sendStatus(204) })

  api.get('/questions', async (req, res) => {
    const id = parse(z.object({ unit }), req.query).unit
    res.json((await db.all<Row>('SELECT * FROM custom_questions WHERE unit = ? ORDER BY id DESC LIMIT 200', id)).map(show))
  })
  const add = (q: z.infer<typeof question>) => db.insert('INSERT INTO custom_questions (unit, exam, difficulty, prompt, options, answer, explanation, source, year, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', q.unit, q.exam, q.difficulty, q.prompt, q.options ? JSON.stringify(q.options) : null, q.answer, q.explanation, q.source, q.year, new Date().toISOString())
  api.post('/questions', async (req, res) => { const q = parse(question, req.body), id = await add(q); await note(res, 'Added a question', `${unitById.get(q.unit)!.name}, question ${id}`); res.status(201).json({ id }) })
  /** Many at once, as JSON. All of them are checked before any is saved. */
  api.post('/questions/import', async (req, res) => {
    const list = z.array(z.unknown()).min(1).max(500).safeParse(req.body?.questions)
    if (!list.success) throw new HttpError(400, 'Send between 1 and 500 questions.')
    const ready = list.data.map((q, i) => { const r = question.safeParse(q); if (!r.success) throw new HttpError(400, `Question ${i + 1}: ${r.error.issues[0].message}`); return r.data })
    await db.transaction(async () => { for (const q of ready) await add(q) })
    await note(res, 'Added many questions', `${ready.length} questions`)
    res.status(201).json({ added: ready.length })
  })
  api.put('/questions/:id', async (req, res) => {
    const q = parse(question, req.body)
    if (!(await db.run('UPDATE custom_questions SET unit = ?, exam = ?, difficulty = ?, prompt = ?, options = ?, answer = ?, explanation = ?, source = ?, year = ? WHERE id = ?', q.unit, q.exam, q.difficulty, q.prompt, q.options ? JSON.stringify(q.options) : null, q.answer, q.explanation, q.source, q.year, numericId(req.params.id)))) throw new HttpError(404, 'That question is gone.')
    await note(res, 'Edited a question', `${unitById.get(q.unit)!.name}, question ${String(req.params.id)}`)
    res.sendStatus(204)
  })
  api.patch('/questions/:id', async (req, res) => { const { live } = parse(z.object({ live: z.boolean() }), req.body); if (!(await db.run('UPDATE custom_questions SET live = ? WHERE id = ?', Number(live), numericId(req.params.id)))) throw new HttpError(404, 'That question is gone.'); await note(res, live ? 'Showed a question' : 'Hid a question', `Question ${String(req.params.id)}`); res.sendStatus(204) })

  api.put('/lessons/:unit', async (req, res) => {
    const id = parse(unit, req.params.unit), body = parse(z.object({ notes: z.array(z.string().trim().min(1).max(1000)).min(1, 'Write at least one key idea.').max(30), formulas: z.array(z.string().trim().min(1).max(300)).max(30), video: videoUrl }), req.body)
    await db.run('INSERT INTO lesson_edits (unit, notes, formulas, video, edited_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (unit) DO UPDATE SET notes = excluded.notes, formulas = excluded.formulas, video = excluded.video, edited_at = excluded.edited_at', id, JSON.stringify(body.notes), JSON.stringify(body.formulas), body.video, new Date().toISOString())
    doubts.refresh(); await note(res, 'Edited a lesson', unitById.get(id)!.name)
    res.sendStatus(204)
  })
  api.delete('/lessons/:unit', async (req, res) => { await db.run('DELETE FROM lesson_edits WHERE unit = ?', String(req.params.unit)); doubts.refresh(); await note(res, 'Restored a lesson', unitById.get(String(req.params.unit))?.name ?? String(req.params.unit)); res.sendStatus(204) })

  api.put('/games/:id', async (req, res) => {
    const { live } = parse(z.object({ live: z.boolean() }), req.body)
    if (!gameById.has(String(req.params.id))) throw new HttpError(404, 'That game does not exist.')
    await db.run('INSERT INTO game_settings (game, live) VALUES (?, ?) ON CONFLICT (game) DO UPDATE SET live = excluded.live', String(req.params.id), Number(live))
    await note(res, live ? 'Showed a game' : 'Hid a game', gameById.get(String(req.params.id))!.name)
    res.sendStatus(204)
  })
  return api
}
