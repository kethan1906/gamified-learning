/** Stage 1: tests that keep answers, exam patterns, class insight, saved doubts, admin numbers and request safety. */
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { catalogueOf } from '../scripts/catalogueOf'
import { createApp } from '../server/app'
import { draw, isRight, PATTERNS, unitsOf } from '../server/content/bank'
import { Db } from '../server/db'
import { readFileSync } from 'node:fs'
import { UNITS } from '../shared/syllabus'
import { testOf } from '../shared/tests'
import type { AdminInsight, ClassDetail, ClassInsight, Dashboard, Paper, PaperSummary } from '../shared/types'
import { search } from '../src/components/layout/FindAnything'
import { freshDatabase } from './database'
import { promote } from './roles'

let db: Db, app: ReturnType<typeof createApp>, clock: Date, sent: { messages: { role: string; content: string }[] }[], reply: () => Response
beforeEach(async () => {
  clock = new Date('2026-12-29T06:00:00.000Z'); sent = []; reply = () => new Response(JSON.stringify({ choices: [{ message: { content: 'Because the path difference changes.' } }] }))
  db = await Db.open(await freshDatabase())
  app = createApp(db, { rateLimits: false, now: () => clock, ai: { key: 'k', url: 'http://ai', model: 'm' }, fetcher: (async (_u: string, o: RequestInit) => { sent.push(JSON.parse(String(o.body))); return reply() }) as typeof fetch })
})
afterEach(() => db.close())
const later = (minutes: number) => { clock = new Date(clock.getTime() + minutes * 60_000) }
const signUp = async (name: string, role = 'student') => { const agent = request.agent(app), res = await agent.post('/api/auth/register').send({ name, email: `${name}@example.com`, password: 'password1', role }); expect(res.status).toBe(201); if (role !== 'student') await db.run('UPDATE users SET role = ? WHERE id = ?', role, res.body.user.id); return Object.assign(agent, { id: res.body.user.id as number }) }
type Agent = Awaited<ReturnType<typeof signUp>>
const start = async (who: Agent, body: object) => (await who.post('/api/papers').send(body)).body as Paper
const stored = async (id: number) => JSON.parse((await db.get<{ questions: string }>('SELECT questions FROM papers WHERE id = ?', id))!.questions) as { id: string; answer: number; options: string[] | null }[]
const custom = (unit: string, exam: string | null, prompt: string, options: string[] | null, answer: number) => db.run('INSERT INTO custom_questions (unit, exam, difficulty, prompt, options, answer, explanation, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', unit, exam, 'easy', prompt, options && JSON.stringify(options), answer, 'Because.', clock.toISOString())

describe('exam patterns', () => {
  test.each(PATTERNS.map((p) => [p.id, p] as const))('%s has its sections, and whole numbers where a number is typed', async (_id, p) => {
    for (let k = 0; k < 12; k++) for (const s of p.sections) {
      const q = await draw(db, unitsOf(p.exam, s.subject), s.count, `seed-${k}`, { numeric: s.numeric, exam: p.exam })
      expect(q).toHaveLength(s.count); expect(new Set(q.map((x) => x.prompt)).size).toBe(s.count)
      const typed = q.filter((x) => !x.options); expect(typed).toHaveLength(s.numeric)
      for (const x of typed) expect(Number.isInteger(x.answer)).toBe(true)
    }
  })
  test('a question for one exam stays out of the other, and typed answers stay out of NEET', async () => {
    for (let i = 0; i < 40; i++) { await custom('laws', 'neet', `Only NEET ${i}`, ['a', 'b', 'c', 'd'], 0); await custom('laws', null, `Typed ${i}`, null, i) }
    for (let k = 0; k < 6; k++) {
      expect((await draw(db, ['laws'], 25, `j${k}`, { numeric: 5, exam: 'jee' })).filter((q) => q.prompt.startsWith('Only NEET'))).toEqual([])
      const neet = await draw(db, ['laws'], 25, `n${k}`, { numeric: 0, exam: 'neet' }); expect(neet.every((q) => q.options)).toBe(true); expect(neet.some((q) => q.prompt.startsWith('Only NEET'))).toBe(true)
    }
  })
  test('a whole number has to round to the answer, another may be off by one per cent', () => {
    const q = (answer: number) => ({ id: 'x', unit: 'laws', difficulty: 'easy' as const, prompt: '', options: null, answer, explanation: '' })
    expect(isRight(q(500), 500)).toBe(true); expect(isRight(q(500), 500.4)).toBe(true); expect(isRight(q(500), 504)).toBe(false); expect(isRight(q(0), 1)).toBe(false)
    expect(isRight(q(3.33), 3.34)).toBe(true); expect(isRight(q(3.33), 3.5)).toBe(false)
  })
})

describe('answers are not lost', () => {
  test('answers that wait on the device count when the paper is handed in, and only in time', async () => {
    const asha = await signUp('Asha'), p = await start(asha, { kind: 'subject', subject: 'physics', exam: 'neet' }), qs = await stored(p.id), given = (i: number, value: number) => ({ [qs[i].id]: { value, marked: false, seconds: 9 } })
    const late = { ...given(0, qs[0].answer), ...given(1, (qs[1].answer + 1) % 4), 'no-such-question': { value: 1, marked: false, seconds: 1 }, ...given(2, 9) }
    const done = (await asha.post(`/api/papers/${p.id}/submit`).send({ late })).body as Paper
    expect(done.marks).toBe(3); expect(Object.keys(done.responses).sort()).toEqual([qs[0].id, qs[1].id].sort())
    // Handing in again changes nothing and pays nothing.
    const again = (await asha.post(`/api/papers/${p.id}/submit`).send({ late: given(3, qs[3].answer) })).body as Paper
    expect(again.marks).toBe(3); expect(again.xp).toBeUndefined()
    later(1); const second = await start(asha, { kind: 'subject', subject: 'physics', exam: 'neet' }), q2 = await stored(second.id)
    later(41); expect(((await asha.post(`/api/papers/${second.id}/submit`).send({ late: { [q2[0].id]: { value: q2[0].answer, marked: false, seconds: 1 } } })).body as Paper).marks).toBe(0)
  })
  test('a double click opens one paper', async () => {
    const asha = await signUp('Asha'), [a, b] = await Promise.all([start(asha, { kind: 'practice', unit: 'laws' }), start(asha, { kind: 'practice', unit: 'laws' })])
    expect(a.id).toBe(b.id); later(1); expect((await start(asha, { kind: 'practice', unit: 'laws' })).id).not.toBe(a.id)
  })
  test('a test left open is marked with its answers, even days later', async () => {
    const asha = await signUp('Asha'), p = await start(asha, { kind: 'unit', unit: 'laws' }), q = (await stored(p.id))[0]
    expect((await asha.put(`/api/papers/${p.id}/responses`).send({ questionId: q.id, value: q.answer, marked: true, seconds: 5 })).status).toBe(200)
    later(3 * 1440); const list = (await asha.get('/api/papers')).body as PaperSummary[]
    expect(list).toHaveLength(1); expect(list[0]).toMatchObject({ marks: 4 }); expect(list[0].submittedAt).toBeTruthy()
  })
})

describe('dashboard', () => {
  test('leads back to the last topic, then to the next, and shows what was tried', async () => {
    const asha = await signUp('Asha'), home = async () => (await asha.get('/api/dashboard')).body as Dashboard, [a, b] = UNITS.find((u) => u.id === 'laws')!.topics
    expect(await home()).toMatchObject({ recentTopics: [], saved: 0, week: { answers: 0 }, tried: { topic: false, game: false, practice: false, test: false } })
    const t = await asha.get(`/api/topics/${a.id}`); expect(t.status).toBe(200)
    expect((await home()).next[0]).toMatchObject({ kind: 'read', to: `/topic/${a.id}` })
    for (let i = 0; i < 4; i++) if ((await asha.post(`/api/topics/${a.id}/check`).send({ choice: i })).body.right) break
    const now = await home(); expect(now.next[0]).toMatchObject({ kind: 'read', to: `/topic/${b.id}` }); expect(now.recentTopics[0]).toMatchObject({ topic: a.id, done: true }); expect(now.tried.topic).toBe(true)
    later(8 * 1440); const next = await home(); expect(next.week.answers).toBe(0); expect(next.lastWeek.answers).toBeGreaterThan(0)
  })
})

describe('tests set by a teacher', () => {
  test('are finished by taking them, with the best marks shown to the teacher', async () => {
    const rao = await signUp('Rao', 'teacher'), asha = await signUp('Asha'), id = (await rao.post('/api/classrooms').send({ name: 'Class 12', exam: 'jee' })).body.id as number, see = async (who: Agent) => (await who.get(`/api/classrooms/${id}`)).body as ClassDetail
    await asha.post('/api/classrooms/join').send({ code: (await see(rao)).code })
    expect((await rao.post(`/api/classrooms/${id}/assignments`).send({ kind: 'test', target: 'mock:gate' })).status).toBe(400)
    const early = await start(asha, { kind: 'unit', unit: 'laws' }); await asha.post(`/api/papers/${early.id}/submit`).send({})
    later(1); await rao.post(`/api/classrooms/${id}/assignments`).send({ kind: 'test', target: 'laws', dueAt: '2026-12-29T20:00:00.000Z' })
    const due = (await asha.get('/api/assignments')).body; expect(due).toHaveLength(1); expect(due[0]).toMatchObject({ kind: 'test', to: '/tests?take=laws', have: 0 })
    // A quiet, late student is pointed out.
    later(9 * 1440); let i = (await rao.get(`/api/classrooms/${id}/insight`)).body as ClassInsight; expect(i.students[0]).toMatchObject({ name: 'Asha', set: 1, done: 0, overdue: 1, flags: ['quiet', 'overdue'] })
    const p = await start(asha, testOf('laws')!.request), q = await stored(p.id); await asha.put(`/api/papers/${p.id}/responses`).send({ questionId: q[0].id, value: q[0].answer, marked: false, seconds: 1 }); await asha.post(`/api/papers/${p.id}/submit`).send({})
    expect((await see(rao)).assignments[0]).toMatchObject({ finished: 1, progress: [{ name: 'Asha', have: 1, marks: '4/40' }] }); expect((await see(asha)).assignments[0].marks).toBe('4/40')
    i = (await rao.get(`/api/classrooms/${id}/insight`)).body; expect(i.students[0]).toMatchObject({ done: 1, overdue: 0, flags: [] }); expect(i.days.at(-1)!.students).toBe(1)
    const other = await signUp('Mitra', 'teacher'); for (const who of [asha, other]) expect((await who.get(`/api/classrooms/${id}/insight`)).status).toBeGreaterThanOrEqual(403)
  })
  test('know every kind and nothing else', () => {
    expect(testOf('mock:neet-short')?.title).toBe('NEET short mock'); expect(testOf('subject:neet:biology')?.title).toBe('Subject test: Biology')
    for (const bad of ['', 'mock:', 'mock:toString', 'subject:jee:biology', 'subject:constructor:x', 'nothing']) expect(testOf(bad)).toBeNull()
  })
})

describe('doubts', () => {
  test('are kept for their owner, and a follow-up carries what came before', async () => {
    const asha = await signUp('Asha'), eve = await signUp('Eve'), topic = 'optics.interference-and-diffraction'
    await asha.post('/api/doubts').send({ question: 'Why do fringes appear?', topic }); await asha.post('/api/doubts').send({ question: 'why?', topic })
    expect(sent[1].messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user']); expect(sent[1].messages[1].content).toBe('Why do fringes appear?')
    expect((await asha.get(`/api/doubts?place=${topic}`)).body.map((d: { question: string }) => d.question)).toEqual(['Why do fringes appear?', 'why?'])
    expect((await asha.get('/api/doubts?place=')).body).toEqual([]); expect((await eve.get('/api/doubts')).body).toEqual([])
    later(120); await asha.post('/api/doubts').send({ question: 'What is a node?', topic }); expect(sent[2].messages).toHaveLength(2)
    await asha.delete(`/api/doubts?place=${topic}`); expect((await asha.get('/api/doubts')).body).toEqual([])
  })
  test('try once more when the service stumbles, and say so honestly when it is down', async () => {
    const asha = await signUp('Asha'); let n = 0
    const good = reply; reply = () => (n++ ? good() : new Response('', { status: 503 })); expect((await asha.post('/api/doubts').send({ question: 'What is a lens?' })).body.ai).toBe(true)
    reply = () => new Response('', { status: 503 }); const d = (await asha.post('/api/doubts').send({ question: 'What is a lens?' })).body; expect(d).toMatchObject({ ai: false, answer: null }); expect(d.sources.length).toBeGreaterThan(0)
  })
})

describe('admin', () => {
  test('numbers are for admins, name nobody, and every content change is logged', async () => {
    const boss = await signUp('Boss'), asha = await signUp('Asha'); expect((await asha.get('/api/admin/insight')).status).toBe(403)
    await promote(db, boss); await asha.post('/api/doubts').send({ question: 'A private question' })
    const res = await boss.get('/api/admin/insight'), i = res.body as AdminInsight; expect(i.roles).toEqual({ student: 1, teacher: 0, admin: 1 }); expect(i.doubts).toEqual({ asked: 1, answered: 1 }); expect(i.joined).toHaveLength(30); expect(res.text).not.toMatch(/Asha|private question|example\.com/)
    const q = { unit: 'laws', difficulty: 'easy', prompt: 'Is this a question?', options: ['a', 'b', 'c', 'd'], answer: 0, explanation: 'It is one.' }, { id } = (await boss.post('/api/admin/questions').send(q)).body
    await boss.patch(`/api/admin/questions/${id}`).send({ live: false }); await boss.put('/api/admin/lessons/laws').send({ notes: ['One idea'], formulas: [], video: null }); await boss.delete('/api/admin/lessons/laws')
    expect((await boss.get('/api/admin/activity')).body.log.map((l: { action: string }) => l.action)).toEqual(['Restored a lesson', 'Edited a lesson', 'Hid a question', 'Added a question'])
  })
})

describe('request safety', () => {
  test('writes from another site are refused, and answers are never cached', async () => {
    const asha = await signUp('Asha'), rename = (h: Record<string, string>) => asha.patch('/api/me').set(h).send({ name: 'Changed' })
    expect((await rename({ Origin: 'https://evil.example' })).status).toBe(403); expect((await rename({ Origin: 'null' })).status).toBe(403); expect((await rename({ 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403)
    expect((await rename({ Host: 'jee.example', Origin: 'https://jee.example', 'Sec-Fetch-Site': 'same-origin' })).status).toBe(200)
    expect((await asha.get('/api/session')).headers['cache-control']).toBe('no-store')
  })
  test('a class behind one address can sign in, and guessing one account is stopped', async () => {
    const limited = createApp(db, { now: () => clock }); await signUp('Asha'); await signUp('Ben')
    const login = async (email: string, password: string) => (await request(limited).post('/api/auth/login').send({ email, password })).status
    for (let i = 0; i < 40; i++) expect(await login('ben@example.com', 'password1')).toBe(200)
    for (let i = 0; i < 10; i++) expect(await login('asha@example.com', 'wrong')).toBe(401)
    expect(await login('Asha@example.com', 'password1')).toBe(429); expect(await login('ben@example.com', 'password1')).toBe(200)
  }, 30_000)
})

describe('catalogue and search', () => {
  test('the catalogue matches the games (npm run catalogue)', () => expect(readFileSync('shared/games/catalogue.json', 'utf8')).toBe(catalogueOf()))
  test('names that start with the word come first', () => {
    const hit = (name: string, rank = 1) => ({ to: `/${name}`, name, about: '', words: name.toLowerCase(), rank }) as never, all = [hit('Two lenses'), hit('Lens Bench', 2), hit('Lenses and images'), hit('Page', 0)]
    expect(search(all, 'lens').map((h) => h.name)).toEqual(['Lenses and images', 'Lens Bench', 'Two lenses']); expect(search(all, '').map((h) => h.name)).toEqual(['Page']); expect(search(all, 'zzz')).toEqual([])
  })
})
