/** Practice sets, tests and full mocks. One engine: a paper is a list of questions with a marking scheme and maybe a clock. */
import { randomUUID } from 'node:crypto'
import { ANSWER_XP, REVISION_GAPS, REVISION_XP } from '../shared/progression'
import { SUBJECT_NAMES, unitById, unitsFor, type Exam, type SubjectId } from '../shared/syllabus'
import type { Paper, PaperKind, PaperSummary, Response, RevisionState, Solution } from '../shared/types'
import { draw, isRight, PATTERNS, previousYear, unitsOf, type BankQuestion } from './content/bank'
import { localDay } from './days'
import type { Db } from './db'
import { HttpError } from './http'
import type { QuizService } from './quizService'
import type { Rewards } from './rewards'

const GRACE = 5000      // an answer sent in the last second may arrive a little late
const RESUME = 24 * 3_600_000
interface Scheme { right: number; wrong: number }
interface Row { id: number; kind: PaperKind; title: string; timed: number; scheme: string; questions: string; responses: string; started_at: string; ends_at: string | null; submitted_at: string | null; marks: number | null; max_marks: number }
export type PaperRequest = { kind: 'practice' | 'unit' | 'pyq'; unit: string } | { kind: 'subject'; subject: SubjectId; exam: Exam } | { kind: 'mock'; pattern: string } | { kind: 'revision' | 'saved' }

/** Could this value have been entered for this question? */
const fits = (q: BankQuestion, value: number | null) => value === null || !q.options || (Number.isInteger(value) && value >= 0 && value < q.options.length)
const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10)

export const createPapers = (db: Db, quizzes: QuizService, rewards: Rewards, now: () => Date) => {
  const find = async (userId: number, id: number) => {
    const row = await db.get<Row>('SELECT * FROM papers WHERE id = ? AND user_id = ?', id, userId)
    if (!row) throw new HttpError(404, 'That paper does not exist.')
    return row
  }
  const over = (row: Row) => row.submitted_at !== null || (row.ends_at !== null && now().getTime() > Date.parse(row.ends_at) + GRACE)

  const view = async (userId: number, row: Row): Promise<Paper> => {
    const questions = JSON.parse(row.questions) as BankQuestion[], responses = JSON.parse(row.responses) as Record<string, Response>, scheme = JSON.parse(row.scheme) as Scheme
    const solutions: Record<string, Solution> = {}
    // In a timed paper nothing is revealed before the end. In practice each answer is explained as soon as it is given.
    for (const q of questions) { const given = responses[q.id]?.value ?? null; if (row.submitted_at || (!row.timed && given !== null)) solutions[q.id] = { answer: q.answer, explanation: q.explanation, correct: given === null ? null : isRight(q, given) } }
    const saved = await db.all<{ question_id: string }>('SELECT question_id FROM saved_questions WHERE user_id = ? AND bookmarked = 1', userId)
    return {
      id: row.id, kind: row.kind, title: row.title, timed: row.timed === 1, ...scheme, startedAt: row.started_at, endsAt: row.ends_at, submittedAt: row.submitted_at, responses, solutions, marks: row.marks, maxMarks: row.max_marks, now: now().toISOString(),
      saved: saved.map((s) => s.question_id).filter((id) => questions.some((q) => q.id === id)),
      questions: questions.map(({ id, unit, difficulty, prompt, options, unitLabel, source, year }) => ({ id, unit, subject: unitById.get(unit)!.subject, difficulty, prompt, options, unitLabel, source, year })),
    }
  }

  /** A mistake joins the revision list for tomorrow. In revision, a right answer moves it further away and a wrong one brings it back. */
  const schedule = async (userId: number, q: BankQuestion, correct: boolean, revising: boolean, day: string) => {
    const row = await db.get<{ box: number }>('SELECT box FROM saved_questions WHERE user_id = ? AND question_id = ?', userId, q.id)
    if (!correct) {
      await db.run('INSERT INTO saved_questions (user_id, question_id, question, unit, box, due) VALUES (?, ?, ?, ?, 1, ?) ON CONFLICT (user_id, question_id) DO UPDATE SET box = 1, due = excluded.due', userId, q.id, JSON.stringify(q), q.unit, addDays(day, REVISION_GAPS[0]))
    } else if (revising && row && row.box > 0) {
      const box = row.box + 1
      if (box > REVISION_GAPS.length) await db.run('UPDATE saved_questions SET box = 0, due = NULL WHERE user_id = ? AND question_id = ?', userId, q.id)
      else await db.run('UPDATE saved_questions SET box = ?, due = ? WHERE user_id = ? AND question_id = ?', box, addDays(day, REVISION_GAPS[box - 1]), userId, q.id)
    }
  }
  /** Records one judged answer and returns the XP it earned. Each question id pays once. */
  const credit = async (userId: number, row: Row, q: BankQuestion, value: number, day: string) => {
    const correct = isRight(q, value), revising = row.kind === 'revision'
    await rewards.evidence(userId, q.unit, revising ? 'revision' : row.timed ? 'test' : 'practice', q.id, correct ? 1 : 0, 1, day)
    await schedule(userId, q, correct, revising, day)
    // Computed questions come back with new numbers, so a rule pays at most once a day however often it is drawn.
    const rule = q.id.split(':')[0]
    return correct ? rewards.pay(userId, revising ? `rev:${q.id}:${day}` : `q:${rule}:${q.id.includes(':') ? day : 'once'}`, revising ? 'revision' : 'paper', revising ? REVISION_XP : ANSWER_XP[q.difficulty], day) : 0
  }

  const finish = async (userId: number, row: Row, zone: string): Promise<Paper> => {
    const questions = JSON.parse(row.questions) as BankQuestion[], responses = JSON.parse(row.responses) as Record<string, Response>, scheme = JSON.parse(row.scheme) as Scheme, day = localDay(now(), zone)
    let marks = 0, xp = 0
    for (const q of questions) {
      const value = responses[q.id]?.value ?? null
      if (value === null) continue
      marks += isRight(q, value) ? scheme.right : scheme.wrong
      if (row.timed) xp += await credit(userId, row, q, value, day)
    }
    await db.run('UPDATE papers SET submitted_at = ?, marks = ? WHERE id = ?', now().toISOString(), marks, row.id)
    const newBadges = await quizzes.awardBadges(userId, await quizzes.streakOf(userId, day))
    return { ...(await view(userId, await find(userId, row.id))), xp, newBadges }
  }

  const summary = (r: Row): PaperSummary => ({ id: r.id, kind: r.kind, title: r.title, timed: r.timed === 1, marks: r.marks, maxMarks: r.max_marks, startedAt: r.started_at, submittedAt: r.submitted_at })

  /** Timed papers that were left open are marked with the answers they have, however long ago they ran out. */
  const settle = async (userId: number, zone: string) => {
    const left = await db.all<{ id: number }>('SELECT id FROM papers WHERE user_id = ? AND submitted_at IS NULL AND ends_at < ? ORDER BY id LIMIT 20', userId, new Date(now().getTime() - GRACE).toISOString())
    for (const { id } of left) await db.transaction(async () => { await db.lock(userId); const row = await find(userId, id); if (!row.submitted_at) await finish(userId, row, zone) })
  }

  const make = async (userId: number, request: PaperRequest, zone: string): Promise<Paper> => {
    const day = localDay(now(), zone), seed = randomUUID().slice(0, 8)
    let questions: BankQuestion[], title: string, minutes: number | null = null, scheme: Scheme = { right: 1, wrong: 0 }
    const unit = 'unit' in request ? unitById.get(request.unit) : undefined
    if ('unit' in request && !unit) throw new HttpError(404, 'That unit is not in the syllabus.')
    switch (request.kind) {
      case 'practice': questions = await draw(db, [unit!.id], 10, seed); title = `Practice: ${unit!.name}`; break
      case 'unit': questions = await draw(db, [unit!.id], 10, seed); title = `Test: ${unit!.name}`; minutes = 15; scheme = { right: 4, wrong: -1 }; break
      case 'pyq': questions = await previousYear(db, unit!.id); title = `Previous years: ${unit!.name}`; break
      case 'subject': {
        if (!unitsFor(request.exam, request.subject).length) throw new HttpError(400, 'That subject is not part of this exam.')
        questions = await draw(db, unitsOf(request.exam, request.subject), 20, seed, { numeric: request.exam === 'jee' ? 4 : 0, exam: request.exam }); title = `Subject test: ${SUBJECT_NAMES[request.subject]}`; minutes = 40; scheme = { right: 4, wrong: -1 }; break
      }
      case 'mock': {
        const pattern = PATTERNS.find((p) => p.id === request.pattern)
        if (!pattern) throw new HttpError(404, 'That mock does not exist.')
        const open = await db.get<Row>("SELECT * FROM papers WHERE user_id = ? AND kind = 'mock' AND title = ? AND submitted_at IS NULL AND ends_at > ? ORDER BY id DESC", userId, pattern.title, now().toISOString())
        if (open) return view(userId, open)
        questions = (await Promise.all(pattern.sections.map((s) => draw(db, unitsOf(pattern.exam, s.subject), s.count, `${seed}${s.subject}`, { numeric: s.numeric, exam: pattern.exam })))).flat()
        title = pattern.title; minutes = pattern.minutes; scheme = { right: pattern.right, wrong: pattern.wrong }; break
      }
      case 'revision': case 'saved': {
        const rows = await db.all<{ question: string }>(request.kind === 'revision' ? 'SELECT question FROM saved_questions WHERE user_id = ? AND box > 0 AND due <= ? ORDER BY due, question_id LIMIT 15' : 'SELECT question FROM saved_questions WHERE user_id = ? AND bookmarked = 1 AND ? <> \'\' ORDER BY question_id LIMIT 30', userId, day)
        questions = rows.map((r) => JSON.parse(r.question)); title = request.kind === 'revision' ? 'Revision' : 'Saved questions'
      }
    }
    if (!questions.length) throw new HttpError(404, request.kind === 'pyq' ? 'No previous-year questions have been added for this unit yet.' : request.kind === 'revision' ? 'Nothing is due for revision today.' : 'There are no questions here yet.')
    const start = now(), twin = await db.get<Row>('SELECT * FROM papers WHERE user_id = ? AND kind = ? AND title = ? AND submitted_at IS NULL AND responses = ? AND started_at > ? ORDER BY id DESC', userId, request.kind, title, '{}', new Date(start.getTime() - 5000).toISOString())
    if (twin) return view(userId, twin)
    const id = await db.insert(
      'INSERT INTO papers (user_id, kind, title, timed, scheme, questions, responses, started_at, ends_at, max_marks) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      userId, request.kind, title, Number(minutes !== null), JSON.stringify(scheme), JSON.stringify(questions), '{}', start.toISOString(), minutes ? new Date(start.getTime() + minutes * 60_000).toISOString() : null, questions.length * scheme.right,
    )
    return view(userId, await find(userId, id))
  }

  return {
    /** Two clicks, or a request the browser sent twice, open one paper and not two. */
    create(userId: number, request: PaperRequest, zone: string): Promise<Paper> { return db.transaction(async () => { await db.lock(userId); return make(userId, request, zone) }) },

    /** A paper whose time has run out is marked the next time anyone looks at it. */
    open(userId: number, id: number, zone: string): Promise<Paper> {
      return db.transaction(async () => { await db.lock(userId); const row = await find(userId, id); return !row.submitted_at && over(row) ? finish(userId, row, zone) : view(userId, row) })
    },

    respond(userId: number, id: number, questionId: string, response: Response, zone: string): Promise<{ solution: Solution | null; xp: number }> {
      return db.transaction(async () => {
        await db.lock(userId)
        const row = await find(userId, id)
        if (over(row)) throw new HttpError(409, 'Time is up. This paper is closed.')
        const q = (JSON.parse(row.questions) as BankQuestion[]).find((x) => x.id === questionId)
        if (!q || !fits(q, response.value)) throw new HttpError(400, 'That is not an answer to this question.')
        const responses = JSON.parse(row.responses) as Record<string, Response>
        if (!row.timed && responses[questionId]?.value != null) throw new HttpError(409, 'You have already answered this question.')
        responses[questionId] = response
        await db.run('UPDATE papers SET responses = ? WHERE id = ?', JSON.stringify(responses), id)
        if (row.timed || response.value === null) return { solution: null, xp: 0 }
        const xp = await credit(userId, row, q, response.value, localDay(now(), zone))
        return { solution: { answer: q.answer, explanation: q.explanation, correct: isRight(q, response.value) }, xp }
      })
    },

    /** `late` holds answers of a timed paper that a broken connection kept from arriving. They count only while the clock runs. */
    submit(userId: number, id: number, zone: string, late: Record<string, Response> = {}): Promise<Paper> {
      return db.transaction(async () => {
        await db.lock(userId)
        const row = await find(userId, id)
        if (row.submitted_at) return view(userId, row)
        if (row.timed && !over(row) && Object.keys(late).length) {
          const questions = JSON.parse(row.questions) as BankQuestion[], responses = JSON.parse(row.responses) as Record<string, Response>
          for (const [q, r] of Object.entries(late)) { const known = questions.find((x) => x.id === q); if (known && fits(known, r.value)) responses[q] = r }
          await db.run('UPDATE papers SET responses = ? WHERE id = ?', JSON.stringify(responses), id)
          row.responses = JSON.stringify(responses)
        }
        return finish(userId, row, zone)
      })
    },

    async list(userId: number, zone: string, limit = 30): Promise<PaperSummary[]> {
      await settle(userId, zone)
      const rows = await db.all<Row>('SELECT id, kind, title, timed, marks, max_marks, started_at, ends_at, submitted_at FROM papers WHERE user_id = ? AND (submitted_at IS NOT NULL OR started_at > ?) ORDER BY id DESC LIMIT ?', userId, new Date(now().getTime() - RESUME).toISOString(), limit)
      return rows.map(summary)
    },

    async bookmark(userId: number, paperId: number, questionId: string, on: boolean) {
      const q = (JSON.parse((await find(userId, paperId)).questions) as BankQuestion[]).find((x) => x.id === questionId)
      if (!q) throw new HttpError(404, 'That question is not in this paper.')
      await db.run('INSERT INTO saved_questions (user_id, question_id, question, unit, bookmarked) VALUES (?, ?, ?, ?, ?) ON CONFLICT (user_id, question_id) DO UPDATE SET bookmarked = excluded.bookmarked', userId, q.id, JSON.stringify(q), q.unit, Number(on))
    },

    async revision(userId: number, zone: string): Promise<RevisionState> {
      const day = localDay(now(), zone), rows = await db.all<{ due: string; count: number }>('SELECT due, COUNT(*) AS count FROM saved_questions WHERE user_id = ? AND box > 0 GROUP BY due ORDER BY due', userId)
      const saved = (await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM saved_questions WHERE user_id = ? AND bookmarked = 1', userId))!.n
      const due = rows.filter((r) => r.due <= day).reduce((s, r) => s + r.count, 0)
      return { due, waiting: rows.reduce((s, r) => s + r.count, 0), saved, upcoming: rows.filter((r) => r.due > day).slice(0, 14).map((r) => ({ day: r.due, count: r.count })) }
    },
  }
}
export type Papers = ReturnType<typeof createPapers>
