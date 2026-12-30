/** Accounts, roles, numbers and the log. Who may call what is decided in roles.ts before anything here runs. */
import express, { type Request, type Response } from 'express'
import { z } from 'zod'
import { gameHidden } from '../shared/content'
import { ALL_GAMES } from '../shared/games/catalogue'
import { PERMISSIONS, STANDARD_PERMISSIONS, type AdminActivity, type AdminInsight, type AdminOverview, type AdminTeam, type AdminUser, type AdminUserDetail, type Permission, type Role } from '../shared/types'
import { BANK_SIZE } from './content/bank'
import type { Auth } from './auth'
import { localDay, previousDay } from './days'
import type { Db } from './db'
import type { Doubts } from './doubts'
import { HttpError, numericId, parse, problems } from './http'
import type { Learn } from './learn'
import { INVITE_DAYS, isAdmin, permissionsOf } from './roles'

/** Every change by an admin is written down, with a name or a title but never with a secret or an email. */
export const noteTo = (db: Db, now: () => Date) => (res: Response, action: string, about: string) => db.run('INSERT INTO audit_log (admin_id, action, about, at) VALUES (?, ?, ?, ?)', res.locals.user.id, action, about, now().toISOString())

/** What the admin pages need from the rest of the server. */
export interface AdminDeps { auth: Auth; learn: Learn; doubts: Doubts; signOut: (userId: number) => void; live: () => { online: number; rooms: number }; now: () => Date; mail: boolean; google: boolean; recovery: { callback: string; test: (to: string) => Promise<void>; check: () => Promise<string | null>; checkGoogle: () => Promise<string | null>; mail: (to: string, subject: string, text: string) => Promise<boolean> }; settingsProblems: string[]; owner?: string; site: string }

export const adminRoutes = (db: Db, { auth, learn, doubts, signOut, live, now, mail, google, recovery, settingsProblems, owner, site }: AdminDeps) => {
  const api = express.Router()
  const count = async (table: string) => (await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))!.n

  const note = noteTo(db, now), superOnly = (res: Response) => res.locals.user.role === 'super_admin'

  /* accounts */
  api.get('/users', async (req, res) => {
    const { q, role, page } = parse(z.object({ q: z.string().max(80).default(''), role: z.enum(['', 'student', 'teacher', 'admin', 'super_admin']).default(''), page: z.coerce.number().int().min(0).max(100_000).default(0) }), req.query)
    // The search text is a value, so % and _ in it are matched as themselves.
    const like = `%${q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`, where = `(LOWER(u.name) LIKE ? ESCAPE '\\' OR LOWER(u.email) LIKE ? ESCAPE '\\') AND (? = '' OR u.role = ?)`
    const rows = await db.all<Omit<AdminUser, 'disabled'> & { disabled: number }>(`SELECT u.id, u.name, u.email, u.role, u.exam, u.disabled, u.created_at AS "createdAt", u.rating, (SELECT COALESCE(SUM(xp), 0) FROM attempts WHERE user_id = u.id AND completed_at IS NOT NULL) + (SELECT COALESCE(SUM(xp), 0) FROM xp_events WHERE user_id = u.id) AS xp, (SELECT MAX(at) FROM evidence WHERE user_id = u.id) AS "lastSeen" FROM users u WHERE ${where} ORDER BY u.id DESC LIMIT 25 OFFSET ${page * 25}`, like, like, role, role)
    res.json({ total: (await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM users u WHERE ${where}`, like, like, role, role))!.n, users: rows.map((r) => ({ ...r, disabled: r.disabled === 1 })) })
  })
  /**
   * The account an admin wants to change. Nobody changes their own account or the super admin's here, and only the super
   * admin touches other admins. Otherwise one admin could take over the account of another.
   */
  const other = async (req: Request, res: Response) => {
    const u = await db.get<{ id: number; name: string; role: Role }>('SELECT id, name, role FROM users WHERE id = ?', numericId(req.params.id))
    if (!u) throw new HttpError(404, 'That account does not exist.')
    if (u.id === res.locals.user.id) throw new HttpError(409, 'You cannot change your own account here.')
    if (u.role === 'super_admin') throw new HttpError(403, 'Nobody can change the super admin account here.')
    if (u.role === 'admin' && !superOnly(res)) throw new HttpError(403, 'Only the super admin can change an admin account.')
    return u
  }
  api.get('/users/:id', async (req, res) => {
    const id = numericId(req.params.id), n = async (sql: string) => (await db.get<{ n: number }>(sql, id))!.n
    const u = await db.get<{ id: number; name: string; email: string; role: Role; permissions: string; exam: AdminUserDetail['exam']; disabled: number; created_at: string; rating: number; class_level: 11 | 12 | null; email_verified: number; google_sub: string | null; password_hash: string }>('SELECT * FROM users WHERE id = ?', id)
    if (!u) throw new HttpError(404, 'That account does not exist.')
    res.json({
      id: u.id, name: u.name, email: u.email, role: u.role, exam: u.exam, disabled: u.disabled === 1, createdAt: u.created_at, rating: u.rating, classLevel: u.class_level,
      permissions: permissionsOf(u), emailProven: u.email_verified === 1, google: u.google_sub !== null, hasPassword: u.password_hash !== '',
      xp: await n('SELECT COALESCE(SUM(xp), 0) AS n FROM attempts WHERE user_id = ? AND completed_at IS NOT NULL') + await n('SELECT COALESCE(SUM(xp), 0) AS n FROM xp_events WHERE user_id = ?'),
      lastSeen: (await db.get<{ at: string | null }>('SELECT MAX(at) AS at FROM evidence WHERE user_id = ?', id))!.at, sessions: await n("SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?"),
      plays: await n('SELECT COUNT(*) AS n FROM plays WHERE user_id = ? AND tries > 0'), solved: await n('SELECT COUNT(DISTINCT level) AS n FROM plays WHERE user_id = ? AND solved = 1'),
      papers: await n('SELECT COUNT(*) AS n FROM papers WHERE user_id = ? AND submitted_at IS NOT NULL'), topics: await n('SELECT COUNT(*) AS n FROM topic_progress WHERE user_id = ? AND right_at IS NOT NULL'),
      matches: await n('SELECT COUNT(*) AS n FROM match_players WHERE user_id = ?'), classrooms: await n('SELECT COUNT(*) AS n FROM classroom_members WHERE user_id = ?'), teaches: await n('SELECT COUNT(*) AS n FROM classrooms WHERE teacher_id = ?'),
    } satisfies AdminUserDetail)
  })
  api.patch('/users/:id', async (req, res) => {
    const u = await other(req, res), to = parse(z.object({ role: z.enum(['student', 'teacher'], { error: 'Admins are made on the Team page.' }).optional(), disabled: z.boolean().optional() }), req.body)
    if (to.role && isAdmin(u.role)) throw new HttpError(409, 'Take the admin role away on the Team page first.')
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

  /* The team. All of this is for the super admin only: none of these addresses is listed in roles.ts. */
  const permissions = z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length).default(STANDARD_PERMISSIONS).transform((list) => PERMISSIONS.filter((p) => list.includes(p)))
  const address = z.string({ error: 'Enter an email address.' }).trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address.'))
  const promote = async (res: Response, id: number, allowed: Permission[], name: string, was: Role) => {
    await db.run("UPDATE users SET role = 'admin', permissions = ? WHERE id = ? AND role <> 'super_admin'", JSON.stringify(allowed), id)
    await note(res, was === 'admin' ? 'Changed what an admin may do' : 'Made an admin', `${name}: ${allowed.join(', ') || 'nothing'}`); signOut(id)
  }
  api.get('/team', async (_req, res) => {
    const rows = await db.all<{ id: number; name: string; email: string; role: Role; permissions: string }>("SELECT id, name, email, role, permissions FROM users WHERE role IN ('admin', 'super_admin') ORDER BY role DESC, id")
    const since = new Date(now().getTime() - INVITE_DAYS * 86_400_000).toISOString()
    res.json({ admins: rows.map((r) => ({ ...r, permissions: permissionsOf(r) })), invites: (await db.all<{ email: string; permissions: string; at: string }>('SELECT email, permissions, created_at AS at FROM admin_invites WHERE created_at > ? ORDER BY created_at DESC', since)).map((i) => ({ ...i, permissions: JSON.parse(i.permissions) as Permission[] })), days: INVITE_DAYS } satisfies AdminTeam)
  })
  /** By email. Somebody whose address is proven becomes an admin at once, anybody else as soon as it is. */
  api.post('/team', async (req, res) => {
    const { email, permissions: allowed } = parse(z.object({ email: address, permissions }), req.body)
    if (email === owner || email === res.locals.user.email) throw new HttpError(409, 'That is the address of the super admin.')
    const u = await db.get<{ id: number; name: string; role: Role; email_verified: number; disabled: number }>('SELECT id, name, role, email_verified, disabled FROM users WHERE email = ?', email)
    if (u?.disabled) throw new HttpError(409, 'That account is suspended. Restore it first.')
    if (u?.email_verified) { await promote(res, u.id, allowed, u.name, u.role); return void res.json({ state: 'admin', mailed: false }) }
    await db.run('INSERT INTO admin_invites (email, permissions, invited_by, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO UPDATE SET permissions = excluded.permissions, invited_by = excluded.invited_by, created_at = excluded.created_at', email, JSON.stringify(allowed), res.locals.user.id, now().toISOString())
    await note(res, 'Invited an admin', u?.name ?? 'somebody without an account')
    const mailed = await recovery.mail(email, 'You are invited to help run JEEVERSE', `Hello,\n\n${res.locals.user.name} invites you to become an admin of JEEVERSE.\n\nOpen ${site}/login and sign in with Google, using this email address. The role is there at once.\n\nWithout Google: create an account with this address, then use "Forgot password?" once. The link in that email proves that the address is yours. Then sign in.\n\nThe invitation is valid for ${INVITE_DAYS} days. If you do not know what this is about, ignore this email.\n\nJEEVERSE`)
    res.json({ state: 'invited', mailed })
  })
  api.put('/team/:id', async (req, res) => {
    const u = await other(req, res), allowed = parse(z.object({ permissions }), req.body).permissions
    if (u.role !== 'admin') throw new HttpError(409, 'That account is not an admin.')
    await promote(res, u.id, allowed, u.name, u.role); res.sendStatus(204)
  })
  /** The account stays, with everything in it. Whoever has classrooms keeps them as a teacher. */
  api.delete('/team/:id', async (req, res) => {
    const u = await other(req, res), back = await db.get('SELECT 1 AS n FROM classrooms WHERE teacher_id = ?', u.id) ? 'teacher' : 'student'
    if (u.role !== 'admin') throw new HttpError(409, 'That account is not an admin.')
    await db.run("UPDATE users SET role = ?, permissions = '[]' WHERE id = ? AND role = 'admin'", back, u.id)
    await note(res, 'Took the admin role away', u.name); signOut(u.id); res.sendStatus(204)
  })
  api.post('/team/uninvite', async (req, res) => { const { email } = parse(z.object({ email: address }), req.body); await db.run('DELETE FROM admin_invites WHERE email = ?', email); await note(res, 'Took an invitation back', 'an admin invitation'); res.sendStatus(204) })

  api.get('/activity', async (_req, res) => {
    // Who changed what is for the super admin.
    const days: string[] = [localDay(now(), 'Asia/Kolkata')]; while (days.length < 14) days.unshift(previousDay(days[0]))
    const seen = await db.all<{ day: string; students: number; plays: number }>("SELECT day, COUNT(DISTINCT user_id) AS students, SUM(CASE WHEN source = 'game' THEN 1 ELSE 0 END) AS plays FROM evidence WHERE day >= ? GROUP BY day", days[0])
    const rooms = await db.all<Omit<AdminActivity['classrooms'][number], 'archived'> & { archived: number }>('SELECT c.id, c.name, c.archived, t.name AS teacher, (SELECT COUNT(*) FROM classroom_members m WHERE m.classroom_id = c.id) AS students, (SELECT COUNT(*) FROM assignments a WHERE a.classroom_id = c.id) AS assignments, (SELECT COUNT(*) FROM matches x WHERE x.classroom_id = c.id) AS matches FROM classrooms c JOIN users t ON t.id = c.teacher_id ORDER BY c.id DESC LIMIT 100')
    res.json({ days: days.map((day) => seen.find((s) => s.day === day) ?? { day, students: 0, plays: 0 }), log: superOnly(res) ? await db.all('SELECT l.id, u.name AS admin, l.action, l.about, l.at FROM audit_log l LEFT JOIN users u ON u.id = l.admin_id ORDER BY l.id DESC LIMIT 100') : null, classrooms: rooms.map((r) => ({ ...r, archived: r.archived === 1 })), ...live() } satisfies AdminActivity)
  })
  const START = new Date(Date.now() - process.uptime() * 1000).toISOString()
  api.get('/insight', async (_req, res) => {
    const day = (n: number) => { let d = localDay(now(), 'Asia/Kolkata'); for (let i = 0; i < n; i++) d = previousDay(d); return d }, since = new Date(now().getTime() - 30 * 86_400_000).toISOString(), n = async (sql: string, ...p: string[]) => (await db.get<{ n: number }>(sql, ...p))!.n
    const roles = await db.all<{ role: Role; n: number }>('SELECT role, COUNT(*) AS n FROM users GROUP BY role'), of = (r: string) => roles.find((x) => x.role === r)?.n ?? 0
    const joined = await db.all<{ at: string }>('SELECT created_at AS at FROM users WHERE created_at > ?', since), days = Array.from({ length: 30 }, (_, i) => day(29 - i)), on = joined.map((u) => localDay(new Date(u.at), 'Asia/Kolkata'))
    const asked = (await db.get<{ asked: number; answered: number }>('SELECT COUNT(*) AS asked, COUNT(answer) AS answered FROM doubts WHERE at > ?', since))!
    const started = performance.now(), schema = await n('SELECT MAX(version) AS n FROM schema_version'), databaseMs = Math.round(performance.now() - started)
    res.json({
      roles: { student: of('student'), teacher: of('teacher'), admin: of('admin') + of('super_admin') }, suspended: await n('SELECT COUNT(*) AS n FROM users WHERE disabled = 1'),
      active7: await n('SELECT COUNT(DISTINCT user_id) AS n FROM evidence WHERE day >= ?', day(6)), active30: await n('SELECT COUNT(DISTINCT user_id) AS n FROM evidence WHERE day >= ?', day(29)),
      joined: days.map((d) => ({ day: d, count: on.filter((x) => x === d).length })),
      teachers: { withClass: await n('SELECT COUNT(DISTINCT teacher_id) AS n FROM classrooms WHERE archived = 0'), classrooms: await n('SELECT COUNT(*) AS n FROM classrooms WHERE archived = 0'), assignments: await n('SELECT COUNT(*) AS n FROM assignments'), matches: await n('SELECT COUNT(*) AS n FROM matches WHERE classroom_id IS NOT NULL') },
      units: await db.all("SELECT unit, COUNT(*) AS answers, SUM(CASE WHEN score = 1 THEN 1 ELSE 0 END) AS \"right\" FROM evidence WHERE day >= ? AND source NOT IN ('game', 'game-miss', 'cup') GROUP BY unit ORDER BY COUNT(*) DESC", day(29)),
      papers: (await db.all<{ kind: AdminInsight['papers'][number]['kind']; started: number; finished: number; marks: number | null; most: number | null }>('SELECT kind, COUNT(*) AS started, COUNT(submitted_at) AS finished, SUM(CASE WHEN submitted_at IS NOT NULL THEN marks END) AS marks, SUM(CASE WHEN submitted_at IS NOT NULL THEN max_marks END) AS most FROM papers WHERE started_at > ? GROUP BY kind ORDER BY COUNT(*) DESC', since)).map(({ marks, most, ...p }) => ({ ...p, percent: most ? Math.round(100 * (marks ?? 0) / most) : null })),
      games: await db.all('SELECT game, COUNT(*) AS plays, COUNT(DISTINCT user_id) AS players, SUM(solved) AS solved FROM plays WHERE started_at > ? AND tries > 0 GROUP BY game ORDER BY COUNT(*) DESC, game LIMIT 15', since),
      doubts: asked, gamesTotal: ALL_GAMES.length, gamesHidden: ALL_GAMES.filter((g) => gameHidden(g.id)).length,
      health: !superOnly(res) ? null : { database: db.kind, databaseMs, schema, upSince: START, memoryMb: Math.round(process.memoryUsage().rss / 1_048_576), version: (process.env.RENDER_GIT_COMMIT ?? 'local').slice(0, 7), errors: problems.count, lastError: problems.last, ai: doubts.enabled, mail, google, googleCallback: recovery.callback, problems: [...settingsProblems, ...(await Promise.all([recovery.check(), recovery.checkGoogle()])).filter((p) => p !== null)] },
    } satisfies AdminInsight)
  })
  /** To the admin's own address and to nobody else. */
  api.post('/test-email', async (_req, res) => { await recovery.test(res.locals.user.email); await note(res, 'Sent a test email', 'to themselves'); res.sendStatus(204) })

  /* content */
  api.get('/overview', async (_req, res) => {
    const { user } = res.locals, reports = permissionsOf(user).includes('questions') ? await db.all<AdminOverview['reports'][number]>('SELECT r.id, u.name, r.ref, r.message, r.created_at AS "createdAt" FROM reports r JOIN users u ON u.id = r.user_id WHERE r.resolved = 0 ORDER BY r.id DESC LIMIT 50') : []
    res.json({ users: await count('users'), plays: await count('plays'), papers: await count('papers'), matches: await count('matches'), questions: { ...BANK_SIZE, custom: await count('custom_questions WHERE deleted_at IS NULL') }, reports, hidden: await learn.hidden(), database: db.kind, ai: doubts.enabled } satisfies AdminOverview)
  })
  api.post('/reports/:id/resolve', async (req, res) => { await db.run('UPDATE reports SET resolved = 1 WHERE id = ?', numericId(req.params.id)); await note(res, 'Closed a report', `Report ${String(req.params.id)}`); res.sendStatus(204) })

  return api
}
