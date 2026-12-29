/**
 * Lasting classrooms. A teacher sees the work of the students who joined, and nobody else's. Progress on an assignment
 * is worked out from what the student has really done, so it can neither be typed in nor drift away from the truth.
 */
import { gameById, levelOf } from '../shared/games'
import { topicById, unitById, unitsFor, type Exam } from '../shared/syllabus'
import { testOf } from '../shared/tests'
import type { Assignment, AssignmentKind, ClassDetail, ClassInsight, ClassReport, ClassSummary, MyAssignment } from '../shared/types'
import { friendCode, type UserRow } from './auth'
import { localDay, previousDay } from './days'
import type { Db } from './db'
import { HttpError } from './http'
import type { QuizService } from './quizService'
import { masteryOf } from './rewards'

const MAX_CLASSES = 30
export const MAX_STUDENTS = 200
/** Chapters below this mastery are pointed out, once there are at least four results. */
const WEAK = 70
interface ClassRow { id: number; teacher_id: number; name: string; exam: Exam; code: string; archived: number; created_at: string }
interface AssignmentRow { id: number; classroom_id: number; kind: AssignmentKind; target: string; goal: number; note: string; due_at: string | null; created_at: string }

const titleOf = (a: { kind: AssignmentKind; target: string; goal: number }) => (a.kind === 'game' ? `${gameById.get(a.target)?.name ?? 'Game'}: solve ${a.goal} level${a.goal === 1 ? '' : 's'}` : a.kind === 'test' ? testOf(a.target)?.name ?? 'Test' : a.kind === 'topic' ? `Study ${topicById.get(a.target)?.topic.name ?? 'a topic'}` : `${unitById.get(a.target)?.name ?? 'Unit'}: ${a.goal} right answers`)
const linkOf = (a: { kind: AssignmentKind; target: string }) => (a.kind === 'game' ? `/play/${a.target}` : a.kind === 'test' ? `/tests?take=${encodeURIComponent(a.target)}` : a.kind === 'topic' ? `/topic/${a.target}` : `/learn/${a.target}`)

export const createClassrooms = (db: Db, quizzes: QuizService, now: () => Date) => {
  const marks = (n: number) => Array.from({ length: n }, () => '?').join()
  const isTeacher = (user: UserRow) => { if (user.role === 'student') throw new HttpError(403, 'Only teacher accounts can manage classrooms.') }
  /** The classroom, if this teacher owns it. Others are told that it does not exist. */
  const owned = async (user: UserRow, id: number) => {
    const c = await db.get<ClassRow>('SELECT * FROM classrooms WHERE id = ? AND teacher_id = ?', id, user.id)
    if (!c) throw new HttpError(404, 'That classroom does not exist.')
    return c
  }
  const members = (id: number) => db.all<{ id: number; name: string; avatar: string; team: 0 | 1 | null; joinedAt: string }>('SELECT u.id, u.name, u.avatar, m.team, m.joined_at AS "joinedAt" FROM classroom_members m JOIN users u ON u.id = m.user_id WHERE m.classroom_id = ? ORDER BY u.name, u.id', id)
  const code = async () => { for (;;) { const c = friendCode(6); if (!(await db.get('SELECT 1 AS n FROM classrooms WHERE code = ?', c))) return c } }
  const xpSince = async (ids: number[], since: string) => {
    if (!ids.length) return new Map<number, number>()
    const rows = await db.all<{ id: number; xp: number }>(`SELECT id, SUM(xp) AS xp FROM (SELECT user_id AS id, xp FROM attempts WHERE completed_at > ? AND user_id IN (${marks(ids.length)}) UNION ALL SELECT user_id AS id, xp FROM xp_events WHERE at > ? AND user_id IN (${marks(ids.length)})) AS earned GROUP BY id`, since, ...ids, since, ...ids)
    return new Map(rows.map((r) => [r.id, r.xp]))
  }
  const week = () => new Date(now().getTime() - 7 * 86_400_000).toISOString()

  /** Best marks in a test since it was set. */
  const best = async (a: AssignmentRow, ids: number[]): Promise<Map<number, string>> => {
    const test = a.kind === 'test' ? testOf(a.target) : null
    if (!test || !ids.length) return new Map()
    const rows = await db.all<{ id: number; marks: number; most: number }>(`SELECT user_id AS id, MAX(marks) AS marks, MAX(max_marks) AS most FROM papers WHERE kind = ? AND title = ? AND submitted_at > ? AND user_id IN (${marks(ids.length)}) GROUP BY user_id`, test.request.kind, test.title, a.created_at, ...ids)
    return new Map(rows.map((r) => [r.id, `${r.marks}/${r.most}`]))
  }
  /** How far each student has come with one assignment. */
  const done = async (a: AssignmentRow, ids: number[]): Promise<Map<number, number>> => {
    if (!ids.length) return new Map()
    if (a.kind === 'test') return new Map([...(await best(a, ids)).keys()].map((id) => [id, 1]))
    const list = marks(ids.length)
    const rows = a.kind === 'game' ? await db.all<{ id: number; n: number }>(`SELECT user_id AS id, COUNT(DISTINCT level) AS n FROM plays WHERE game = ? AND solved = 1 AND user_id IN (${list}) GROUP BY user_id`, a.target, ...ids)
      : a.kind === 'topic' ? await db.all<{ id: number; n: number }>(`SELECT user_id AS id, 1 AS n FROM topic_progress WHERE topic = ? AND right_at IS NOT NULL AND user_id IN (${list})`, a.target, ...ids)
        : await db.all<{ id: number; n: number }>(`SELECT user_id AS id, COUNT(*) AS n FROM evidence WHERE unit = ? AND score = 1 AND source NOT IN ('game', 'game-miss', 'cup') AND at > ? AND user_id IN (${list}) GROUP BY user_id`, a.target, a.created_at, ...ids)
    return new Map(rows.map((r) => [r.id, Math.min(r.n, a.goal)]))
  }
  const assignments = async (classroom: number) => db.all<AssignmentRow>('SELECT * FROM assignments WHERE classroom_id = ? ORDER BY id DESC LIMIT 60', classroom)
  const show = (a: AssignmentRow): Assignment => ({ id: a.id, kind: a.kind, target: a.target, goal: a.goal, note: a.note, dueAt: a.due_at, createdAt: a.created_at, title: titleOf(a), to: linkOf(a) })

  const board = async (id: number, you: number) => {
    const list = await members(id), xp = await xpSince(list.map((m) => m.id), week())
    const rows = list.map((m) => ({ id: m.id, name: m.name, avatar: m.avatar, team: m.team, xpWeek: xp.get(m.id) ?? 0, isYou: m.id === you })).sort((a, b) => b.xpWeek - a.xpWeek || a.name.localeCompare(b.name))
    return rows.map((r) => ({ ...r, rank: 1 + rows.filter((o) => o.xpWeek > r.xpWeek).length }))
  }
  const results = async (id: number) => {
    const matches = await db.all<{ id: number; mode: string; subject: string; at: string }>('SELECT id, mode, subject, finished_at AS at FROM matches WHERE classroom_id = ? ORDER BY id DESC LIMIT 20', id)
    if (!matches.length) return []
    const all = await db.all<{ match: number; name: string; score: number; place: number; team: 0 | 1 | null }>(`SELECT p.match_id AS match, u.name, p.score, p.place, p.team FROM match_players p JOIN users u ON u.id = p.user_id WHERE p.match_id IN (${marks(matches.length)}) ORDER BY p.place, p.score DESC`, ...matches.map((m) => m.id))
    return matches.map((m) => ({ ...m, players: all.filter((p) => p.match === m.id).map(({ name, score, place, team }) => ({ name, score, place, team })) }))
  }
  const tell = async (id: number, title: string, message: string, link: string) => { for (const m of await members(id)) await quizzes.notify(m.id, title, message, link) }

  return {
    async list(user: UserRow): Promise<{ teaching: ClassSummary[]; joined: ClassSummary[] }> {
      const fields = 'c.id, c.name, c.exam, c.archived, t.name AS teacher, (SELECT COUNT(*) FROM classroom_members m WHERE m.classroom_id = c.id) AS students, (SELECT COUNT(*) FROM assignments a WHERE a.classroom_id = c.id) AS assignments'
      const tidy = (rows: (Omit<ClassSummary, 'archived'> & { archived: number })[]) => rows.map((r) => ({ ...r, archived: r.archived === 1 }))
      return {
        teaching: tidy(await db.all(`SELECT ${fields} FROM classrooms c JOIN users t ON t.id = c.teacher_id WHERE c.teacher_id = ? ORDER BY c.archived, c.id DESC`, user.id)),
        joined: tidy(await db.all(`SELECT ${fields} FROM classroom_members me JOIN classrooms c ON c.id = me.classroom_id JOIN users t ON t.id = c.teacher_id WHERE me.user_id = ? AND c.archived = 0 ORDER BY c.id DESC`, user.id)),
      }
    },
    async create(user: UserRow, name: string, exam: Exam) {
      isTeacher(user)
      if ((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM classrooms WHERE teacher_id = ? AND archived = 0', user.id))!.n >= MAX_CLASSES) throw new HttpError(409, `You can have ${MAX_CLASSES} classrooms at once. Archive one first.`)
      return db.insert('INSERT INTO classrooms (teacher_id, name, exam, code, created_at) VALUES (?, ?, ?, ?, ?)', user.id, name, exam, await code(), now().toISOString())
    },
    async change(user: UserRow, id: number, to: { name?: string; archived?: boolean; newCode?: boolean }) {
      const c = await owned(user, id)
      await db.run('UPDATE classrooms SET name = ?, archived = ?, code = ? WHERE id = ?', to.name ?? c.name, Number(to.archived ?? c.archived === 1), to.newCode ? await code() : c.code, id)
    },
    /** What a teacher and a student may see differs: students get no code, and no work of others beyond this week's XP. */
    async detail(user: UserRow, id: number): Promise<ClassDetail> {
      const c = await db.get<ClassRow & { teacher: string }>('SELECT c.*, t.name AS teacher FROM classrooms c JOIN users t ON t.id = c.teacher_id WHERE c.id = ?', id)
      const mine = c?.teacher_id === user.id, list = c ? await members(id) : []
      if (!c || (!mine && !list.some((m) => m.id === user.id))) throw new HttpError(404, 'That classroom does not exist.')
      const ids = mine ? list.map((m) => m.id) : [user.id], rows = await assignments(id)
      return {
        id, name: c.name, exam: c.exam, teacher: c.teacher, archived: c.archived === 1, teaching: mine, code: mine ? c.code : null, board: await board(id, user.id), matches: await results(id),
        assignments: await Promise.all(rows.map(async (a) => { const n = await done(a, ids), m = await best(a, ids); return { ...show(a), have: mine ? 0 : n.get(user.id) ?? 0, marks: mine ? undefined : m.get(user.id), finished: mine ? [...n.values()].filter((x) => x >= a.goal).length : 0, progress: mine ? list.map((s) => ({ id: s.id, name: s.name, have: n.get(s.id) ?? 0, marks: m.get(s.id) })) : [] } })),
      }
    },
    async join(user: UserRow, given: string) {
      const c = await db.get<ClassRow>('SELECT * FROM classrooms WHERE code = ? AND archived = 0', given.trim().toUpperCase())
      if (!c) throw new HttpError(404, 'No classroom has that code. Check it with your teacher.')
      if (c.teacher_id === user.id) throw new HttpError(400, 'This is your own classroom.')
      await db.transaction(async () => {
        await db.lock(8_000_000 + c.id)
        if ((await members(c.id)).length >= MAX_STUDENTS) throw new HttpError(409, 'That classroom is full.')
        if (await db.run('INSERT INTO classroom_members (classroom_id, user_id, joined_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', c.id, user.id, now().toISOString())) await quizzes.notify(c.teacher_id, 'New student', `${user.name} joined ${c.name}.`, `/classrooms/${c.id}`)
      })
      return { id: c.id, name: c.name }
    },
    leave: (user: UserRow, id: number) => db.run('DELETE FROM classroom_members WHERE classroom_id = ? AND user_id = ?', id, user.id),
    async remove(user: UserRow, id: number, student: number) { await owned(user, id); if (!(await db.run('DELETE FROM classroom_members WHERE classroom_id = ? AND user_id = ?', id, student))) throw new HttpError(404, 'That student is not in this classroom.') },
    async team(user: UserRow, id: number, student: number, team: 0 | 1 | null) { await owned(user, id); if (!(await db.run('UPDATE classroom_members SET team = ? WHERE classroom_id = ? AND user_id = ?', team, id, student))) throw new HttpError(404, 'That student is not in this classroom.') },
    /** Two teams as even as they can be, by this week's XP: strongest to A, the next two to B, the next two to A, and so on. */
    async mix(user: UserRow, id: number) { await owned(user, id); await db.transaction(async () => { for (const [i, r] of (await board(id, 0)).entries()) await db.run('UPDATE classroom_members SET team = ? WHERE classroom_id = ? AND user_id = ?', (i + 1) % 4 < 2 ? 0 : 1, id, r.id) }) },

    async assign(user: UserRow, id: number, a: { kind: AssignmentKind; target: string; goal: number; note: string; dueAt: string | null }) {
      const c = await owned(user, id), known = a.kind === 'game' ? gameById.has(a.target) : a.kind === 'topic' ? topicById.has(a.target) : a.kind === 'test' ? testOf(a.target) !== null : unitById.has(a.target)
      if (!known) throw new HttpError(400, 'Choose something from the syllabus.')
      const goal = a.kind === 'topic' || a.kind === 'test' ? 1 : a.kind === 'game' ? Math.min(a.goal, gameById.get(a.target)!.levels.length) : a.goal
      const made = await db.insert('INSERT INTO assignments (classroom_id, kind, target, goal, note, due_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', id, a.kind, a.target, goal, a.note, a.dueAt, now().toISOString())
      await tell(id, `New work in ${c.name}`, `${titleOf({ ...a, goal })}.`, `/classrooms/${id}`)
      return made
    },
    async unassign(user: UserRow, id: number, assignment: number) { await owned(user, id); if (!(await db.run('DELETE FROM assignments WHERE id = ? AND classroom_id = ?', assignment, id))) throw new HttpError(404, 'That assignment is gone.') },
    /** Open work of a student, soonest first. */
    async due(user: UserRow): Promise<MyAssignment[]> {
      const rows = await db.all<AssignmentRow & { classroom: string }>('SELECT a.*, c.name AS classroom FROM assignments a JOIN classroom_members m ON m.classroom_id = a.classroom_id JOIN classrooms c ON c.id = a.classroom_id WHERE m.user_id = ? AND c.archived = 0 ORDER BY a.id DESC LIMIT 40', user.id)
      const all = await Promise.all(rows.map(async (a) => ({ ...show(a), classroom: a.classroom, classId: a.classroom_id, have: (await done(a, [user.id])).get(user.id) ?? 0 })))
      return all.filter((a) => a.have < a.goal).sort((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'))
    },

    /** The class as a whole: which chapters are weak, and who may need a word. The last 90 days count. */
    async insight(user: UserRow, id: number): Promise<ClassInsight> {
      const c = await owned(user, id), list = await members(id), ids = list.map((m) => m.id), at = now(), days: string[] = [localDay(at, 'Asia/Kolkata')]
      while (days.length < 14) days.unshift(previousDay(days[0]))
      if (!ids.length) return { days: days.map((day) => ({ day, students: 0 })), units: [], students: [] }
      const evidence = await db.all<{ id: number; unit: string; score: number; weight: number; day: string; at: string }>(`SELECT user_id AS id, unit, score, weight, day, at FROM evidence WHERE at > ? AND user_id IN (${marks(ids.length)}) ORDER BY evidence.id`, new Date(at.getTime() - 90 * 86_400_000).toISOString(), ...ids)
      const last = new Map((await db.all<{ id: number; at: string }>(`SELECT user_id AS id, MAX(at) AS at FROM evidence WHERE user_id IN (${marks(ids.length)}) GROUP BY user_id`, ...ids)).map((r) => [r.id, r.at])), xp = await xpSince(ids, week())
      const by = new Map<string, typeof evidence>(), inExam = new Set(unitsFor(c.exam).map((u) => u.id)), seen = new Map(days.map((d) => [d, new Set<number>()]))
      for (const e of evidence) { seen.get(e.day)?.add(e.id); if (inExam.has(e.unit)) { const k = `${e.id}|${e.unit}`; const rows = by.get(k); if (rows) rows.push(e); else by.set(k, [e]) } }
      const cells = [...by].map(([k, rows]) => ({ id: Number(k.split('|')[0]), unit: k.split('|')[1], mastery: masteryOf(rows) ?? 0, answers: rows.length }))
      const mean = (n: number[]) => (n.length ? Math.round(n.reduce((s, x) => s + x, 0) / n.length) : null)
      const work = await Promise.all((await assignments(id)).map(async (a) => ({ a, have: await done(a, ids) })))
      return {
        days: days.map((day) => ({ day, students: seen.get(day)!.size })),
        units: [...new Set(cells.map((x) => x.unit))].map((unit) => { const of = cells.filter((x) => x.unit === unit); return { id: unit, mastery: mean(of.map((x) => x.mastery))!, students: of.length, answers: of.reduce((s, x) => s + x.answers, 0) } }).filter((u) => u.answers >= 4 && u.mastery < WEAK).map(({ id, mastery, students }) => ({ id, mastery, students })).sort((a, b) => a.mastery - b.mastery),
        students: list.map((m) => {
          const mine = cells.filter((x) => x.id === m.id), sure = mine.filter((x) => x.answers >= 4), mastery = mean(sure.map((x) => x.mastery)), seenAt = last.get(m.id) ?? null, since = Date.parse(seenAt ?? m.joinedAt)
          const finished = work.filter((w) => (w.have.get(m.id) ?? 0) >= w.a.goal).length, overdue = work.filter((w) => w.a.due_at && Date.parse(w.a.due_at) < at.getTime() && (w.have.get(m.id) ?? 0) < w.a.goal).length
          const flags: ClassInsight['students'][number]['flags'] = [...(at.getTime() - since > 7 * 86_400_000 ? ['quiet' as const] : []), ...(overdue ? ['overdue' as const] : []), ...(mastery !== null && mastery < 40 ? ['low' as const] : [])]
          return { id: m.id, name: m.name, mastery, weakest: sure.filter((x) => x.mastery < WEAK).sort((a, b) => a.mastery - b.mastery)[0]?.unit ?? null, lastSeen: seenAt, xpWeek: xp.get(m.id) ?? 0, done: finished, set: work.length, overdue, flags }
        }),
      }
    },

    /** Everything a teacher may see about one student of the class. */
    async report(user: UserRow, id: number, student: number): Promise<ClassReport> {
      const c = await owned(user, id), who = (await members(id)).find((m) => m.id === student)
      if (!who) throw new HttpError(404, 'That student is not in this classroom.')
      const evidence = await db.all<{ unit: string; score: number; weight: number; at: string }>('SELECT unit, score, weight, at FROM evidence WHERE user_id = ? ORDER BY id', student), topics = await db.all<{ topic: string }>('SELECT topic FROM topic_progress WHERE user_id = ? AND right_at IS NOT NULL', student)
      const days: string[] = [localDay(now(), 'Asia/Kolkata')]; while (days.length < 14) days.unshift(previousDay(days[0]))
      const xp = await db.all<{ day: string; xp: number }>('SELECT day, SUM(xp) AS xp FROM (SELECT day, xp FROM attempts WHERE user_id = ? AND day >= ? AND xp IS NOT NULL UNION ALL SELECT day, xp FROM xp_events WHERE user_id = ? AND day >= ?) AS earned GROUP BY day', student, days[0], student, days[0])
      const games = await db.all<{ game: string; level: string; score: number; solved: number; at: string }>('SELECT game, level, score, solved, played_at AS at FROM plays WHERE user_id = ? AND tries > 0 ORDER BY played_at DESC LIMIT 12', student)
      return {
        id: who.id, name: who.name, avatar: who.avatar, joinedAt: who.joinedAt, lastSeen: evidence.at(-1)?.at ?? null, xp: days.map((day) => ({ day, xp: xp.find((x) => x.day === day)?.xp ?? 0 })),
        units: unitsFor(c.exam).flatMap((u) => { const rows = evidence.filter((e) => e.unit === u.id); return rows.length ? [{ id: u.id, mastery: masteryOf(rows) ?? 0, answers: rows.length, topics: topics.filter((t) => t.topic.startsWith(`${u.id}.`)).length, of: u.topics.length }] : [] }),
        topics: topics.length, games: games.map((g) => ({ game: g.game, title: levelOf(g.game, g.level)?.title ?? g.level, score: g.score, solved: g.solved === 1, at: g.at })),
      }
    },

    /* ---------- for the match server ---------- */
    /** The teams of a class, if this teacher may run a match in it. */
    async forMatch(teacher: number, id: number) { const c = await db.get<ClassRow>('SELECT * FROM classrooms WHERE id = ? AND teacher_id = ? AND archived = 0', id, teacher); return c ? { id, name: c.name } : null },
    async place(id: number, student: number) { return db.get<{ team: 0 | 1 | null }>('SELECT team FROM classroom_members WHERE classroom_id = ? AND user_id = ?', id, student) },
    async callToMatch(id: number, name: string, title: string, room: string) { await tell(id, `Live now in ${name}`, `${title} is about to start. Room ${room}.`, `/multiplayer?room=${room}`) },
    memberIds: async (id: number) => (await members(id)).map((m) => m.id),
  }
}
export type Classrooms = ReturnType<typeof createClassrooms>
