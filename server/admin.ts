/** Content management. Everything here needs the admin role. */
import express, { type NextFunction, type Request, type Response } from 'express'
import { z } from 'zod'
import { gameById } from '../shared/games'
import { unitById } from '../shared/syllabus'
import type { AdminActivity, AdminOverview, AdminUser, CustomQuestion } from '../shared/types'
import { BANK_SIZE } from './content/bank'
import type { Auth } from './auth'
import { TOPIC_LESSONS } from './content/topics'
import { localDay, previousDay } from './days'
import type { Db } from './db'
import type { Doubts } from './doubts'
import { HttpError, numericId, parse } from './http'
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
export interface AdminDeps { auth: Auth; learn: Learn; doubts: Doubts; signOut: (userId: number) => void; live: () => { online: number; rooms: number }; now: () => Date }

export const adminRoutes = (db: Db, { auth, learn, doubts, signOut, live, now }: AdminDeps) => {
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
  const lines = (max: number) => z.array(z.string().trim().min(1).max(1500)).min(1, 'Write at least one line.').max(max)
  api.put('/topics/:id', async (req, res) => { const id = String(req.params.id); await learn.editTopic(id, parse(z.object({ goals: lines(6), text: lines(8) }), req.body)); doubts.refresh(); await note(res, 'Edited a topic', id); res.sendStatus(204) })
  api.delete('/topics/:id', async (req, res) => { const id = String(req.params.id); await learn.editTopic(id, null); doubts.refresh(); await note(res, 'Restored a topic', id); res.sendStatus(204) })
  api.get('/topics/:id', async (req, res) => { const id = String(req.params.id); if (!TOPIC_LESSONS.has(id)) throw new HttpError(404, 'That topic is not in the syllabus.'); res.json(await learn.topicText(id)) })

  /* content */
  api.get('/overview', async (_req, res) => {
    const reports = await db.all<AdminOverview['reports'][number]>('SELECT r.id, u.name, r.ref, r.message, r.created_at AS "createdAt" FROM reports r JOIN users u ON u.id = r.user_id WHERE r.resolved = 0 ORDER BY r.id DESC LIMIT 50')
    res.json({ users: await count('users'), plays: await count('plays'), papers: await count('papers'), matches: await count('matches'), questions: { ...BANK_SIZE, custom: await count('custom_questions') }, reports, hidden: await learn.hidden(), database: db.kind, ai: doubts.enabled } satisfies AdminOverview)
  })
  api.post('/reports/:id/resolve', async (req, res) => { await db.run('UPDATE reports SET resolved = 1 WHERE id = ?', numericId(req.params.id)); res.sendStatus(204) })

  api.get('/questions', async (req, res) => {
    const id = parse(z.object({ unit }), req.query).unit
    res.json((await db.all<Row>('SELECT * FROM custom_questions WHERE unit = ? ORDER BY id DESC LIMIT 200', id)).map(show))
  })
  const add = (q: z.infer<typeof question>) => db.insert('INSERT INTO custom_questions (unit, exam, difficulty, prompt, options, answer, explanation, source, year, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', q.unit, q.exam, q.difficulty, q.prompt, q.options ? JSON.stringify(q.options) : null, q.answer, q.explanation, q.source, q.year, new Date().toISOString())
  api.post('/questions', async (req, res) => void res.status(201).json({ id: await add(parse(question, req.body)) }))
  /** Many at once, as JSON. All of them are checked before any is saved. */
  api.post('/questions/import', async (req, res) => {
    const list = z.array(z.unknown()).min(1).max(500).safeParse(req.body?.questions)
    if (!list.success) throw new HttpError(400, 'Send between 1 and 500 questions.')
    const ready = list.data.map((q, i) => { const r = question.safeParse(q); if (!r.success) throw new HttpError(400, `Question ${i + 1}: ${r.error.issues[0].message}`); return r.data })
    await db.transaction(async () => { for (const q of ready) await add(q) })
    res.status(201).json({ added: ready.length })
  })
  api.put('/questions/:id', async (req, res) => {
    const q = parse(question, req.body)
    if (!(await db.run('UPDATE custom_questions SET unit = ?, exam = ?, difficulty = ?, prompt = ?, options = ?, answer = ?, explanation = ?, source = ?, year = ? WHERE id = ?', q.unit, q.exam, q.difficulty, q.prompt, q.options ? JSON.stringify(q.options) : null, q.answer, q.explanation, q.source, q.year, numericId(req.params.id)))) throw new HttpError(404, 'That question is gone.')
    res.sendStatus(204)
  })
  api.patch('/questions/:id', async (req, res) => { await db.run('UPDATE custom_questions SET live = ? WHERE id = ?', Number(parse(z.object({ live: z.boolean() }), req.body).live), numericId(req.params.id)); res.sendStatus(204) })

  api.put('/lessons/:unit', async (req, res) => {
    const id = parse(unit, req.params.unit), body = parse(z.object({ notes: z.array(z.string().trim().min(1).max(1000)).min(1, 'Write at least one key idea.').max(30), formulas: z.array(z.string().trim().min(1).max(300)).max(30), video: videoUrl }), req.body)
    await db.run('INSERT INTO lesson_edits (unit, notes, formulas, video, edited_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (unit) DO UPDATE SET notes = excluded.notes, formulas = excluded.formulas, video = excluded.video, edited_at = excluded.edited_at', id, JSON.stringify(body.notes), JSON.stringify(body.formulas), body.video, new Date().toISOString())
    doubts.refresh()
    res.sendStatus(204)
  })
  api.delete('/lessons/:unit', async (req, res) => { await db.run('DELETE FROM lesson_edits WHERE unit = ?', String(req.params.unit)); doubts.refresh(); res.sendStatus(204) })

  api.put('/games/:id', async (req, res) => {
    const { live } = parse(z.object({ live: z.boolean() }), req.body)
    if (!gameById.has(String(req.params.id))) throw new HttpError(404, 'That game does not exist.')
    await db.run('INSERT INTO game_settings (game, live) VALUES (?, ?) ON CONFLICT (game) DO UPDATE SET live = excluded.live', String(req.params.id), Number(live))
    await note(res, live ? 'Showed a game' : 'Hid a game', gameById.get(String(req.params.id))!.name)
    res.sendStatus(204)
  })
  return api
}
