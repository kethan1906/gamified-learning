/** Managing games, questions and the syllabus. Who may call what is decided in roles.ts before anything here runs. */
import express, { type Response } from 'express'
import { z } from 'zod'
import { content } from '../shared/content'
import { builtInText, gameById } from '../shared/games'
import { ALL_GAMES } from '../shared/games/catalogue'
import { classOf, slug, SUBJECT_NAMES, topicById, topicOpen, unitById, unitOpen, unitsFor, type Exam, type SubjectId } from '../shared/syllabus'
import type { AdminGames, AdminSyllabus, BuiltInQuestion, CustomQuestion, TopicText } from '../shared/types'
import { noteTo } from './admin'
import { builtIn, builtInKind } from './content/bank'
import { loadContent } from './content/edits'
import { TOPIC_LESSONS } from './content/topics'
import type { Db } from './db'
import type { Doubts } from './doubts'
import { HttpError, numericId, parse } from './http'
import type { Learn } from './learn'

const SUBJECT_IDS = ['physics', 'chemistry', 'mathematics', 'biology'] as const
const line = (max: number, what: string) => z.string({ error: `${what} is missing.` }).trim().min(2, `${what} is too short.`).max(max, `${what} is too long.`)
const lines = (max: number) => z.array(z.string().trim().min(1).max(1500)).min(1, 'Write at least one line.').max(max)
const unit = z.string().refine((id) => unitById.has(id), 'Choose a chapter from the syllabus.')
const four = z.array(z.string().trim().min(1, 'No option may be empty.').max(300)).length(4, 'Give four options.').refine((o) => new Set(o).size === 4, 'The options must all be different.')
const difficulty = z.enum(['easy', 'medium', 'hard'])
const question = z.object({
  unit, topic: z.string().refine((id) => topicById.has(id), 'Choose a topic from the syllabus.').nullable().default(null), exam: z.enum(['jee', 'neet']).nullable().default(null), difficulty,
  prompt: z.string().trim().min(8, 'The question is too short.').max(2000), options: z.array(z.string().trim().min(1, 'No option may be empty.').max(300)).length(4, 'Give four options, or none for a numerical answer.').nullable(),
  answer: z.number({ error: 'Give the answer.' }), explanation: z.string().trim().min(5, 'Explain the answer.').max(3000),
  source: z.string().trim().min(6, 'Name the paper exactly, for example "JEE Main, 24 January 2026, Shift 1".').max(120).nullable().default(null), year: z.int().min(1980).max(2100).nullable().default(null),
}).refine((q) => !q.options || (Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4), 'The answer must be the number of an option.')
  .refine((q) => !q.options || new Set(q.options).size === 4, 'The options must all be different.')
  .refine((q) => !q.topic || topicById.get(q.topic)!.unit.id === q.unit, 'That topic belongs to another chapter.')
  .refine((q) => (q.source === null) === (q.year === null), 'A previous-year question needs both its paper and its year.')
const videoUrl = z.url({ protocol: /^https$/, error: 'Give a full https address.' }).nullable()
const topicText = z.object({ goals: lines(6), text: lines(8), question: line(600, 'The check question'), options: four, answer: z.int().min(0).max(3), why: line(1000, 'The reason') })
const classLevel = z.union([z.literal(11), z.literal(12)], { error: 'Choose class 11 or 12.' })

interface Row { id: number; unit: string; topic: string | null; exam: Exam | null; difficulty: 'easy' | 'medium' | 'hard'; prompt: string; options: string | null; answer: number; explanation: string; source: string | null; year: number | null; live: number; deleted_at: string | null }
const show = (r: Row): CustomQuestion => ({ id: r.id, unit: r.unit, topic: r.topic, exam: r.exam, difficulty: r.difficulty, prompt: r.prompt, options: r.options ? JSON.parse(r.options) : null, answer: r.answer, explanation: r.explanation, source: r.source, year: r.year, live: r.live === 1, deleted: r.deleted_at !== null })

export const contentRoutes = (db: Db, { learn, doubts, now }: { learn: Learn; doubts: Doubts; now: () => Date }) => {
  const api = express.Router(), note = noteTo(db, now), at = () => now().toISOString()
  /** After every change: students see it with their next page, and the search for doubts reads the new text. */
  const done = async (res: Response, action: string, about: string) => { await loadContent(db); doubts.refresh(); await note(res, action, about) }

  /* ---------- questions that were added ---------- */
  api.get('/questions', async (req, res) => {
    const f = parse(z.object({ unit, topic: z.string().max(120).default(''), difficulty: z.enum(['', 'easy', 'medium', 'hard']).default(''), state: z.enum(['current', 'deleted']).default('current'), q: z.string().max(80).default('') }), req.query)
    const like = `%${f.q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`
    res.json((await db.all<Row>(`SELECT * FROM custom_questions WHERE unit = ? AND (? = '' OR topic = ?) AND (? = '' OR difficulty = ?) AND LOWER(prompt) LIKE ? ESCAPE '\\' AND deleted_at IS ${f.state === 'deleted' ? 'NOT NULL' : 'NULL'} ORDER BY id DESC LIMIT 200`, f.unit, f.topic, f.topic, f.difficulty, f.difficulty, like)).map(show))
  })
  const add = (q: z.infer<typeof question>) => db.insert('INSERT INTO custom_questions (unit, topic, exam, difficulty, prompt, options, answer, explanation, source, year, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', q.unit, q.topic, q.exam, q.difficulty, q.prompt, q.options ? JSON.stringify(q.options) : null, q.answer, q.explanation, q.source, q.year, at())
  api.post('/questions', async (req, res) => { const q = parse(question, req.body), id = await add(q); await note(res, 'Added a question', `${unitById.get(q.unit)!.name}, question ${id}`); res.status(201).json({ id }) })
  /** Many at once, as JSON. All of them are checked before any is saved. */
  api.post('/questions/import', async (req, res) => {
    const list = z.array(z.unknown()).min(1).max(500).safeParse((req.body as { questions?: unknown } | undefined)?.questions)
    if (!list.success) throw new HttpError(400, 'Send between 1 and 500 questions.')
    const ready = list.data.map((q, i) => { const r = question.safeParse(q); if (!r.success) throw new HttpError(400, `Question ${i + 1}: ${r.error.issues[0].message}`); return r.data })
    await db.transaction(async () => { for (const q of ready) await add(q) })
    await note(res, 'Added many questions', `${ready.length} questions`)
    res.status(201).json({ added: ready.length })
  })
  const gone = () => new HttpError(404, 'That question is gone.')
  api.put('/questions/:id', async (req, res) => {
    const q = parse(question, req.body)
    if (!(await db.run('UPDATE custom_questions SET unit = ?, topic = ?, exam = ?, difficulty = ?, prompt = ?, options = ?, answer = ?, explanation = ?, source = ?, year = ? WHERE id = ? AND deleted_at IS NULL', q.unit, q.topic, q.exam, q.difficulty, q.prompt, q.options ? JSON.stringify(q.options) : null, q.answer, q.explanation, q.source, q.year, numericId(req.params.id)))) throw gone()
    await note(res, 'Edited a question', `${unitById.get(q.unit)!.name}, question ${String(req.params.id)}`)
    res.sendStatus(204)
  })
  api.patch('/questions/:id', async (req, res) => { const { live } = parse(z.object({ live: z.boolean() }), req.body); if (!(await db.run('UPDATE custom_questions SET live = ? WHERE id = ? AND deleted_at IS NULL', Number(live), numericId(req.params.id)))) throw gone(); await note(res, live ? 'Showed a question' : 'Hid a question', `Question ${String(req.params.id)}`); res.sendStatus(204) })
  /** The row stays, so a question deleted by mistake can come back. Sets that students have taken hold their own copy. */
  api.delete('/questions/:id', async (req, res) => { if (!(await db.run('UPDATE custom_questions SET live = 0, deleted_at = ? WHERE id = ? AND deleted_at IS NULL', at(), numericId(req.params.id)))) throw gone(); await note(res, 'Deleted a question', `Question ${String(req.params.id)}`); res.sendStatus(204) })
  api.post('/questions/:id/restore', async (req, res) => { if (!(await db.run('UPDATE custom_questions SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL', numericId(req.params.id)))) throw gone(); await note(res, 'Brought a question back, hidden', `Question ${String(req.params.id)}`); res.sendStatus(204) })

  /* ---------- questions from the code ---------- */
  api.get('/builtin', async (req, res) => {
    const id = parse(z.object({ unit }), req.query).unit, own = new Map((await db.all<{ key: string; live: number; prompt: string | null }>('SELECT key, live, prompt FROM builtin_questions')).map((q) => [q.key, q]))
    res.json(builtIn(id).map(({ key, kind, example: e }) => ({ key, kind, live: own.get(key)?.live !== 0, edited: Boolean(own.get(key)?.prompt), difficulty: e.difficulty, prompt: e.prompt, options: e.options, answer: e.answer, explanation: e.explanation })) satisfies BuiltInQuestion[])
  })
  const known = (key: string) => { const kind = builtInKind(key); if (!kind) throw gone(); return kind }
  api.patch('/builtin/:key', async (req, res) => {
    const key = String(req.params.key), { live } = parse(z.object({ live: z.boolean() }), req.body); known(key)
    await db.run('INSERT INTO builtin_questions (key, live, edited_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET live = excluded.live, edited_at = excluded.edited_at', key, Number(live), at())
    await done(res, live ? 'Showed a built-in question' : 'Hid a built-in question', key); res.sendStatus(204)
  })
  api.put('/builtin/:key', async (req, res) => {
    const key = String(req.params.key), q = parse(z.object({ difficulty, prompt: z.string().trim().min(8, 'The question is too short.').max(2000), options: four, answer: z.int().min(0).max(3), explanation: z.string().trim().min(5, 'Explain the answer.').max(3000) }), req.body)
    if (known(key) !== 'written') throw new HttpError(409, 'This question is worked out from a rule or a table, so it can only be hidden. Hide it and add your own.')
    await db.run('INSERT INTO builtin_questions (key, difficulty, prompt, options, answer, explanation, edited_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET difficulty = excluded.difficulty, prompt = excluded.prompt, options = excluded.options, answer = excluded.answer, explanation = excluded.explanation, edited_at = excluded.edited_at', key, q.difficulty, q.prompt, JSON.stringify(q.options), q.answer, q.explanation, at())
    await done(res, 'Edited a built-in question', key); res.sendStatus(204)
  })
  api.delete('/builtin/:key', async (req, res) => { const key = String(req.params.key); known(key); await db.run('DELETE FROM builtin_questions WHERE key = ?', key); await done(res, 'Restored a built-in question', key); res.sendStatus(204) })
  api.post('/reports/:id/resolve', async (req, res) => { await db.run('UPDATE reports SET resolved = 1 WHERE id = ?', numericId(req.params.id)); await note(res, 'Closed a report', `Report ${String(req.params.id)}`); res.sendStatus(204) })

  /* ---------- games ---------- */
  api.get('/games', async (_req, res) => {
    const edits = new Map(content().games.map((g) => [g.id, g]))
    res.json({
      games: ALL_GAMES.map((g) => { const e = edits.get(g.id), full = gameById.get(g.id), where = topicById.get(g.topic)!; return { id: g.id, name: g.name, tagline: g.tagline, how: full?.how ?? [], topic: g.topic, topicName: where.topic.name, subject: where.unit.subject, live: !e?.hidden, category: e?.category ?? null, levels: (full?.levels ?? []).map((l) => ({ id: l.id, title: l.title, on: !e?.levelsOff.includes(l.id) })), edited: Boolean(e && (e.name || e.tagline || e.how)), fixed: !full } }),
      categories: content().categories.map((c) => ({ ...c, games: content().games.filter((g) => g.category === c.id).length })),
    } satisfies AdminGames)
  })
  api.put('/games/:id', async (req, res) => {
    const id = String(req.params.id), game = ALL_GAMES.find((g) => g.id === id), full = gameById.get(id)
    if (!game) throw new HttpError(404, 'That game does not exist.')
    const to = parse(z.object({ live: z.boolean().optional(), name: line(40, 'The name').optional(), tagline: line(160, 'The description').optional(), how: lines(8).optional(), category: z.int().nullable().optional(), levelsOff: z.array(z.string().max(40)).optional() }), req.body)
    if (!full && (to.how || to.levelsOff?.length)) throw new HttpError(409, 'The steps and levels of this game are part of its own screens and cannot be changed here.')
    if (to.category && !content().categories.some((c) => c.id === to.category)) throw new HttpError(400, 'That category does not exist.')
    if (to.levelsOff && full) { if (to.levelsOff.some((l) => !full.levels.some((x) => x.id === l))) throw new HttpError(400, 'That level does not exist.'); if (full.levels.every((l) => to.levelsOff!.includes(l.id))) throw new HttpError(400, 'Leave at least one level on, or hide the whole game.') }
    // What is the same as in the code is not stored, so a later improvement there is not covered up.
    const was = builtInText(id), own = <T>(value: T | undefined, base: T | undefined) => (value === undefined ? undefined : JSON.stringify(value) === JSON.stringify(base) ? null : value)
    const now2 = content().games.find((g) => g.id === id), pick = <T>(value: T | null | undefined, old: T | null | undefined) => (value === undefined ? old ?? null : value)
    const how = pick(own(to.how, was?.how), now2?.how), off = to.levelsOff ?? now2?.levelsOff ?? []
    await db.run('INSERT INTO game_settings (game, live, name, tagline, how, category, levels_off) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (game) DO UPDATE SET live = excluded.live, name = excluded.name, tagline = excluded.tagline, how = excluded.how, category = excluded.category, levels_off = excluded.levels_off',
      id, Number(to.live ?? !now2?.hidden), pick(own(to.name, was?.name), now2?.name), pick(own(to.tagline, was?.tagline), now2?.tagline), how ? JSON.stringify(how) : null, pick(to.category, now2?.category), off.length ? JSON.stringify(off) : null)
    await done(res, to.live === undefined ? 'Edited a game' : to.live ? 'Showed a game' : 'Hid a game', game.name); res.sendStatus(204)
  })
  /** The texts from the code again. Visibility, category and levels stay as they are. */
  api.delete('/games/:id', async (req, res) => { const id = String(req.params.id); if (!ALL_GAMES.some((g) => g.id === id)) throw new HttpError(404, 'That game does not exist.'); await db.run('UPDATE game_settings SET name = NULL, tagline = NULL, how = NULL WHERE game = ?', id); await done(res, 'Restored the texts of a game', ALL_GAMES.find((g) => g.id === id)!.name); res.sendStatus(204) })
  const category = z.object({ name: line(40, 'The name') }), free = async (name: string, id = 0) => { if (await db.get('SELECT 1 AS n FROM game_categories WHERE LOWER(name) = ? AND id <> ?', name.toLowerCase(), id)) throw new HttpError(409, 'There is a category with that name already.') }
  api.post('/categories', async (req, res) => { const { name } = parse(category, req.body); await free(name); const id = await db.insert('INSERT INTO game_categories (name) VALUES (?)', name); await done(res, 'Added a game category', name); res.status(201).json({ id }) })
  api.put('/categories/:id', async (req, res) => { const { name } = parse(category, req.body), id = numericId(req.params.id); await free(name, id); if (!(await db.run('UPDATE game_categories SET name = ? WHERE id = ?', name, id))) throw new HttpError(404, 'That category is gone.'); await done(res, 'Renamed a game category', name); res.sendStatus(204) })
  api.delete('/categories/:id', async (req, res) => { const id = numericId(req.params.id); await db.transaction(async () => { await db.run('UPDATE game_settings SET category = NULL WHERE category = ?', id); await db.run('DELETE FROM game_categories WHERE id = ?', id) }); await done(res, 'Removed a game category', `Category ${id}`); res.sendStatus(204) })

  /* ---------- the syllabus ---------- */
  api.get('/syllabus', (_req, res) => {
    const c = content(), addedUnit = new Set(c.units.filter((u) => u.added).map((u) => u.id)), addedTopic = new Set(c.topics.filter((t) => t.added).map((t) => t.id)), hiddenTopic = new Set(c.topics.filter((t) => t.hidden).map((t) => t.id))
    const topics = [...topicById].map(([id, { unit: u, topic }]) => ({ unit: u.id, id, name: topic.name, live: !hiddenTopic.has(id), added: addedTopic.has(id), classLevel: classOf(id) }))
    res.json({ subjects: SUBJECT_IDS.map((id) => ({ id, name: SUBJECT_NAMES[id], builtIn: id[0].toUpperCase() + id.slice(1) })), chapters: [...unitById.values()].map((u) => ({ id: u.id, subject: u.subject, name: u.name, exams: u.exams, live: unitOpen(u.id), added: addedUnit.has(u.id), topics: topics.filter((t) => t.unit === u.id).map((t) => ({ id: t.id, name: t.name, live: t.live, added: t.added, classLevel: t.classLevel })) })) } satisfies AdminSyllabus)
  })
  api.put('/subjects/:id', async (req, res) => {
    const id = parse(z.enum(SUBJECT_IDS, { error: 'That subject does not exist.' }), req.params.id), { name } = parse(z.object({ name: line(30, 'The name') }), req.body)
    await db.run('INSERT INTO subject_edits (subject, name) VALUES (?, ?) ON CONFLICT (subject) DO UPDATE SET name = excluded.name', id, name); await done(res, 'Renamed a subject', name); res.sendStatus(204)
  })
  const exams = z.array(z.enum(['jee', 'neet'])).min(1, 'Choose at least one exam.').transform((e) => [...new Set(e)])
  /** Biology is not in JEE and mathematics is not in NEET, so nobody would ever see such a chapter. */
  const fitting = (subject: SubjectId, list: Exam[]) => { if ((subject === 'biology' && list.includes('jee')) || (subject === 'mathematics' && list.includes('neet'))) throw new HttpError(400, subject === 'biology' ? 'Biology is not part of JEE.' : 'Mathematics is not part of NEET.') }
  const saveLesson = (id: string, t: TopicText) => db.run('INSERT INTO topic_edits (topic, goals, body, question, options, answer, why, edited_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (topic) DO UPDATE SET goals = excluded.goals, body = excluded.body, question = excluded.question, options = excluded.options, answer = excluded.answer, why = excluded.why, edited_at = excluded.edited_at', id, JSON.stringify(t.goals), JSON.stringify(t.text), t.question, JSON.stringify(t.options), t.answer, t.why, at())
  /** An address made from the name. It never changes afterwards, because results are stored under it. */
  const freeId = (base: string, taken: (id: string) => boolean) => { const clean = base.slice(0, 60); let id = clean; for (let i = 2; !clean || taken(id); i++) { if (!clean) throw new HttpError(400, 'Use letters or numbers in the name.'); id = `${clean}-${i}` } return id }
  const newTopic = z.object({ name: line(80, 'The name of the topic'), classLevel }).and(topicText)
  const addTopic = async (unitId: string, t: z.infer<typeof newTopic>) => {
    const name = slug(t.name), id = `${unitId}.${freeId(name, (x) => topicById.has(`${unitId}.${x}`))}`
    await db.run('INSERT INTO topic_names (id, unit, name, added, class_level, edited_at) VALUES (?, ?, ?, 1, ?, ?)', id, unitId, t.name, t.classLevel, at()); await saveLesson(id, t); return id
  }
  api.post('/chapters', async (req, res) => {
    const c = parse(z.object({ subject: z.enum(SUBJECT_IDS), name: line(80, 'The name of the chapter'), exams, topic: newTopic }), req.body); fitting(c.subject, c.exams)
    // Dots separate chapter and topic in an address, and slug() never makes one.
    const id = freeId(slug(c.name), (x) => unitById.has(x) || ['jee', 'neet', ...SUBJECT_IDS].includes(x))
    const topic = await db.transaction(async () => { await db.run('INSERT INTO unit_edits (id, subject, name, exams, added, edited_at) VALUES (?, ?, ?, ?, 1, ?)', id, c.subject, c.name, JSON.stringify(c.exams), at()); return addTopic(id, c.topic) })
    await done(res, 'Added a chapter', c.name); res.status(201).json({ id, topic })
  })
  api.patch('/chapters/:id', async (req, res) => {
    const id = parse(unit, req.params.id), u = unitById.get(id)!, to = parse(z.object({ name: line(80, 'The name of the chapter').optional(), exams: exams.optional(), live: z.boolean().optional() }), req.body), e = content().units.find((x) => x.id === id), next = { name: to.name ?? u.name, exams: to.exams ?? u.exams, live: to.live ?? !e?.hidden }
    fitting(u.subject, next.exams)
    // The dashboard and the tests need at least one chapter for each subject of an exam.
    for (const exam of ['jee', 'neet'] as const) if (unitsFor(exam, u.subject).some((x) => x.id === id) && unitsFor(exam, u.subject).length === 1 && (!next.live || !next.exams.includes(exam))) throw new HttpError(409, 'This is the last open chapter of the subject.')
    await db.run('INSERT INTO unit_edits (id, subject, name, exams, live, edited_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, exams = excluded.exams, live = excluded.live, edited_at = excluded.edited_at', id, u.subject, next.name, JSON.stringify(next.exams), Number(next.live), at())
    await done(res, to.live === undefined ? 'Edited a chapter' : to.live ? 'Showed a chapter' : 'Hid a chapter', next.name); res.sendStatus(204)
  })
  api.post('/chapters/:id/topics', async (req, res) => { const id = parse(unit, req.params.id), t = parse(newTopic, req.body), made = await db.transaction(() => addTopic(id, t)); await done(res, 'Added a topic', t.name); res.status(201).json({ id: made }) })
  const topicId = (value: unknown) => { const id = String(value); if (!topicById.has(id) || !TOPIC_LESSONS.has(id)) throw new HttpError(404, 'That topic is not in the syllabus.'); return id }
  api.get('/topics/:id', async (req, res) => void res.json(await learn.topicText(topicId(req.params.id)) satisfies TopicText))
  api.put('/topics/:id', async (req, res) => { const id = topicId(req.params.id); await saveLesson(id, parse(topicText, req.body)); await done(res, 'Edited a topic', topicById.get(id)!.topic.name); res.sendStatus(204) })
  api.patch('/topics/:id', async (req, res) => {
    const id = topicId(req.params.id), { unit: u, topic: t } = topicById.get(id)!, to = parse(z.object({ name: line(80, 'The name of the topic').optional(), live: z.boolean().optional() }), req.body), e = content().topics.find((x) => x.id === id), live = to.live ?? !e?.hidden
    if (!live && topicOpen(id) && u.topics.length === 1) throw new HttpError(409, 'This is the last open topic of the chapter. Hide the chapter instead.')
    await db.run('INSERT INTO topic_names (id, unit, name, live, edited_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, live = excluded.live, edited_at = excluded.edited_at', id, u.id, to.name ?? t.name, Number(live), at())
    await done(res, to.live === undefined ? 'Renamed a topic' : to.live ? 'Showed a topic' : 'Hid a topic', to.name ?? t.name); res.sendStatus(204)
  })
  api.delete('/topics/:id', async (req, res) => {
    const id = topicId(req.params.id)
    if (content().topics.some((t) => t.id === id && t.added)) throw new HttpError(409, 'This topic was added here, so there is no built-in text. Hide it instead.')
    await db.run('DELETE FROM topic_edits WHERE topic = ?', id); await done(res, 'Restored the text of a topic', topicById.get(id)!.topic.name); res.sendStatus(204)
  })
  api.put('/lessons/:unit', async (req, res) => {
    const id = parse(unit, req.params.unit), body = parse(z.object({ notes: z.array(z.string().trim().min(1).max(1000)).min(1, 'Write at least one key idea.').max(30), formulas: z.array(z.string().trim().min(1).max(300)).max(30), video: videoUrl }), req.body)
    await db.run('INSERT INTO lesson_edits (unit, notes, formulas, video, edited_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (unit) DO UPDATE SET notes = excluded.notes, formulas = excluded.formulas, video = excluded.video, edited_at = excluded.edited_at', id, JSON.stringify(body.notes), JSON.stringify(body.formulas), body.video, at())
    await done(res, 'Edited a lesson', unitById.get(id)!.name); res.sendStatus(204)
  })
  api.delete('/lessons/:unit', async (req, res) => { const id = parse(unit, req.params.unit); await db.run('DELETE FROM lesson_edits WHERE unit = ?', id); await done(res, 'Restored a lesson', unitById.get(id)!.name); res.sendStatus(204) })
  return api
}
