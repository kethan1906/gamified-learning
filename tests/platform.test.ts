import request from 'supertest'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createApp } from '../server/app'
import { BANK_SIZE, draw, isRight, PATTERNS, unitsOf, type BankQuestion } from '../server/content/bank'
import { FACTS } from '../server/content/facts'
import { LESSONS } from '../server/content/lessons'
import { TEMPLATES } from '../server/content/templates'
import { Db } from '../server/db'
import { cupLevel, cupOf } from '../server/learn'
import { masteryOf } from '../server/rewards'
import { gameById } from '../shared/games'
import { rng } from '../shared/random'
import { CHAPTER_UNIT, UNITS } from '../shared/syllabus'
import type { Dashboard, Learning, Paper } from '../shared/types'
import { freshDatabase } from './database'

let db: Db, clock: Date, app: ReturnType<typeof createApp>
beforeEach(async () => { db = await Db.open(await freshDatabase()); clock = new Date('2027-01-06T06:00:00Z'); app = createApp(db, { rateLimits: false, now: () => clock, adminToken: 'let-me-in' }) })
afterEach(() => db.close())
const signUp = async (name = 'Asha', extra: object = {}) => {
  const agent = request.agent(app)
  expect((await agent.post('/api/auth/register').send({ name, email: `${name}@example.com`, password: 'password1', ...extra })).status).toBe(201)
  return agent
}
type Agent = Awaited<ReturnType<typeof signUp>>
const stored = async (id: number) => JSON.parse((await db.get<{ questions: string }>('SELECT questions FROM papers WHERE id = ?', id))!.questions) as BankQuestion[]
const wrong = (q: BankQuestion) => (q.options ? (q.answer + 1) % 4 : q.answer + 50)

describe('questions', () => {
  test('every computed question is well formed, whatever the numbers', () => {
    for (const t of TEMPLATES) for (let i = 0; i < 120; i++) {
      const m = t.make(rng(`${t.id}${i}`)), text = JSON.stringify(m)
      expect(text, t.id).not.toMatch(/NaN|undefined|Infinity|null/)
      expect(m.why.length, t.id).toBeGreaterThan(8)
      if (typeof m.answer === 'number') expect(Number.isFinite(m.answer), t.id).toBe(true)
    }
  })
  test('a drawn question has four different options, and exactly one is right', async () => {
    for (let i = 0; i < 25; i++) for (const u of UNITS) for (const q of await draw(db, [u.id], 6, `s${i}`)) {
      if (!q.options) continue
      expect(new Set(q.options).size, `${q.id} ${q.options}`).toBe(4)
      expect(q.answer, q.id).toBeGreaterThanOrEqual(0)
      expect(q.prompt, q.id).not.toMatch(/\{|\}/)
      expect(q.options.filter((_, k) => isRight(q, k))).toHaveLength(1)
    }
  })
  test('every unit has notes and something to practise', async () => {
    for (const u of UNITS) {
      expect(LESSONS[u.id] || Object.values(CHAPTER_UNIT).includes(u.id), u.id).toBeTruthy()
      expect((await draw(db, [u.id], 5, 'x')).length, u.id).toBeGreaterThanOrEqual(4)
    }
    expect(FACTS.every((f) => f.rows.length >= 4)).toBe(true)
    expect(BANK_SIZE.written).toBe(96)
  })
  test('mocks have the structure of the real papers and repeat no question', async () => {
    for (const p of PATTERNS) for (const s of p.sections) {
      const list = await draw(db, unitsOf(p.exam, s.subject), s.count, 'mock', { numeric: s.numeric })
      expect(list, `${p.id} ${s.subject}`).toHaveLength(s.count)
      expect(new Set(list.map((q) => q.prompt)).size, `${p.id} ${s.subject}`).toBe(s.count)
      expect(list.filter((q) => !q.options), `${p.id} ${s.subject}`).toHaveLength(s.numeric)
    }
    expect(PATTERNS[0].sections.reduce((n, s) => n + s.count, 0)).toBe(75)
    expect(PATTERNS[1].sections.reduce((n, s) => n + s.count, 0)).toBe(180)
  })
})

describe('topic games on the server', () => {
  const start = async (a: Agent, level: string) => (await a.post('/api/plays').send({ game: level.split('-')[0], level })).body.id as number
  test('the server judges the move, pays once, and tops up a better score', async () => {
    const a = await signUp(), level = gameById.get('arc')!.levels[0]
    const first = await start(a, 'arc-1')
    expect((await a.post(`/api/plays/${first}/moves`).send({ move: [21, 10], score: 100 })).body).toMatchObject({ verdict: { solved: false }, xp: 0, play: { tries: 1 } })
    const solved = (await a.post(`/api/plays/${first}/moves`).send({ move: level.solution })).body
    expect(solved).toMatchObject({ verdict: { solved: true, score: 100 }, play: { score: 85, tries: 2 }, xp: 26, newBadges: ['player-one'] })
    expect((await a.post(`/api/plays/${first}/moves`).send({ move: level.solution })).status).toBe(409)
    const again = await start(a, 'arc-1')
    expect((await a.post(`/api/plays/${again}/moves`).send({ move: level.solution })).body.xp).toBe(4)
    const third = await start(a, 'arc-1')
    expect((await a.post(`/api/plays/${third}/moves`).send({ move: level.solution })).body.xp).toBe(0)
    expect((await a.get('/api/session')).body.stats).toMatchObject({ xp: 30, streak: 1 })
    const { units, games } = (await a.get('/api/learning')).body as Learning
    expect(units.find((u) => u.id === 'kinematics')!.mastery).toBeGreaterThan(0)
    expect(games[0].levels['arc-1']).toMatchObject({ best: 100, solved: true, plays: 3 })
  })
  test('a hint costs points, and forged or foreign moves are refused', async () => {
    const a = await signUp(), b = await signUp('Ben'), id = await start(a, 'orbit-1'), move = gameById.get('orbit')!.levels[0].solution
    expect((await a.post(`/api/plays/${id}/hint`)).body.hints).toBe(1)
    expect((await b.post(`/api/plays/${id}/moves`).send({ move })).status).toBe(404)
    for (const bad of [[10, 99], [12, 6.31], ['10', 6], []]) expect((await a.post(`/api/plays/${id}/moves`).send({ move: bad })).status).toBe(400)
    expect((await a.post(`/api/plays/${id}/moves`).send({ move })).body.play.score).toBe(90)
    expect((await a.post('/api/plays').send({ game: 'arc', level: 'arc-99' })).status).toBe(404)
  })
  test('the weekly cup: three tries a round, one table, no solution while tries are left', async () => {
    const a = await signUp(), cup = cupOf(clock), level = cupLevel(cup, 0), controls = cup.game.controls(level.data)
    const miss = controls.map((c, i) => (c.kind === 'pick' ? (level.solution[i] + 1) % c.options.length : level.solution[i] === c.min ? c.max : c.min))
    expect((await a.post('/api/cup/0').send({ move: miss })).body.verdict.lines).toEqual([])
    const r = (await a.post('/api/cup/0').send({ move: level.solution })).body
    expect(r).toMatchObject({ verdict: { solved: true }, tries: 3, score: 85 })
    expect(r.xp).toBeGreaterThan(0)
    expect((await a.post('/api/cup/0').send({ move: level.solution })).status).toBe(409)
    expect((await a.post('/api/cup/7').send({ move: level.solution })).status).toBe(400)
    expect((await a.get('/api/cup')).body.table).toEqual([{ rank: 1, name: 'Asha', avatar: 'sun:none', score: 85, isYou: true }])
    clock = new Date(clock.getTime() + 7 * 86_400_000)
    expect((await a.get('/api/cup')).body.table).toEqual([])
  })
  test('the cup week turns at midnight on Monday in India', () => {
    expect(cupOf(new Date('2027-01-03T18:29:00Z')).id).toBe('2026-12-28')
    expect(cupOf(new Date('2027-01-03T18:31:00Z')).id).toBe('2027-01-04')
    expect(cupOf(new Date('2027-01-03T18:29:00Z')).endsAt).toBe('2027-01-03T18:30:00.000Z')
  })
})

describe('papers', () => {
  const create = async (a: Agent, body: object) => (await a.post('/api/papers').send(body)).body as Paper
  test('practice explains each answer at once, and pays only for right ones', async () => {
    const a = await signUp(), p = await create(a, { kind: 'practice', unit: 'optics' }), full = await stored(p.id)
    expect(p.questions).toHaveLength(10)
    expect(p.timed).toBe(false)
    expect(p.solutions).toEqual({})
    expect(JSON.stringify(p.questions)).not.toMatch(/explanation|"answer"/)
    const say = (q: BankQuestion, value: number) => a.put(`/api/papers/${p.id}/responses`).send({ questionId: q.id, value, marked: false, seconds: 5 })
    const good = (await say(full[0], full[0].answer)).body
    expect(good.solution.correct).toBe(true); expect(good.xp).toBeGreaterThan(0)
    expect((await say(full[1], wrong(full[1]))).body).toMatchObject({ solution: { correct: false }, xp: 0 })
    expect((await say(full[1], full[1].answer)).status).toBe(409)
    expect((await a.post(`/api/papers/${p.id}/submit`)).body).toMatchObject({ marks: 1, maxMarks: 10 })
  })
  test('a mistake comes back for revision on a growing schedule', async () => {
    const a = await signUp(), p = await create(a, { kind: 'practice', unit: 'cell' }), q = (await stored(p.id))[0], day = 86_400_000
    await a.put(`/api/papers/${p.id}/responses`).send({ questionId: q.id, value: wrong(q), marked: false, seconds: 1 })
    expect((await a.get('/api/revision')).body).toMatchObject({ due: 0, waiting: 1, upcoming: [{ day: '2027-01-07', count: 1 }] })
    expect((await a.post('/api/papers').send({ kind: 'revision' })).status).toBe(404)
    clock = new Date(clock.getTime() + day)
    const rev = await create(a, { kind: 'revision' })
    expect(rev.questions.map((x) => x.id)).toEqual([q.id])
    await a.put(`/api/papers/${rev.id}/responses`).send({ questionId: q.id, value: q.answer, marked: false, seconds: 1 })
    expect((await a.get('/api/revision')).body).toMatchObject({ due: 0, waiting: 1, upcoming: [{ day: '2027-01-10', count: 1 }] })
  })
  test('a mock reveals nothing before the end, then marks +4 and −1', async () => {
    const a = await signUp(), p = await create(a, { kind: 'mock', pattern: 'jee-short' }), full = await stored(p.id)
    expect(p).toMatchObject({ timed: true, right: 4, wrong: -1, maxMarks: 60 })
    const say = (q: BankQuestion, value: number | null) => a.put(`/api/papers/${p.id}/responses`).send({ questionId: q.id, value, marked: false, seconds: 9 })
    for (const q of full.slice(0, 8)) expect((await say(q, q.answer)).body).toEqual({ solution: null, xp: 0 })
    for (const q of full.slice(8, 12)) await say(q, wrong(q))
    await say(full[0], null); await say(full[0], full[0].answer)      // changed twice, still one answer
    expect((await create(a, { kind: 'mock', pattern: 'jee-short' })).id).toBe(p.id)
    expect((await a.get(`/api/papers/${p.id}`)).body.solutions).toEqual({})
    const done = (await a.post(`/api/papers/${p.id}/submit`)).body as Paper
    expect(done.marks).toBe(8 * 4 - 4)
    expect(Object.keys(done.solutions)).toHaveLength(15)
    expect(done.xp).toBeGreaterThan(0)
    expect((await say(full[0], 1)).status).toBe(409)
    expect((await a.post(`/api/papers/${p.id}/submit`)).body.marks).toBe(28)
    const b = await signUp('Ben')
    expect((await b.get(`/api/papers/${p.id}`)).status).toBe(404)
  })
  test('the clock is on the server', async () => {
    const a = await signUp(), p = await create(a, { kind: 'unit', unit: 'laws' }), q = (await stored(p.id))[0]
    await a.put(`/api/papers/${p.id}/responses`).send({ questionId: q.id, value: q.answer, marked: false, seconds: 1 })
    clock = new Date(clock.getTime() + 16 * 60_000)
    expect((await a.put(`/api/papers/${p.id}/responses`).send({ questionId: q.id, value: 0, marked: false, seconds: 1 })).status).toBe(409)
    expect((await a.get(`/api/papers/${p.id}`)).body).toMatchObject({ marks: 4, submittedAt: clock.toISOString() })
  })
  test('previous-year sets hold only what an admin has entered with its source', async () => {
    const a = await signUp()
    expect((await a.post('/api/papers').send({ kind: 'pyq', unit: 'laws' })).status).toBe(404)
    await a.post('/api/admin/claim').send({ token: 'let-me-in' })
    const q = { unit: 'laws', exam: 'jee', difficulty: 'medium', prompt: 'A test question for the import', options: ['1', '2', '3', '4'], answer: 2, explanation: 'Because it is three.' }
    expect((await a.post('/api/admin/questions').send({ ...q, year: 2024 })).body.error).toMatch(/both its paper and its year/)
    expect((await a.post('/api/admin/questions').send({ ...q, source: 'Sample paper, for this test', year: 2024 })).status).toBe(201)
    const p = await create(a, { kind: 'pyq', unit: 'laws' })
    expect(p.questions).toHaveLength(1)
    expect(p.questions[0]).toMatchObject({ source: 'Sample paper, for this test', year: 2024 })
  })
  test('bookmarks are kept and can be practised', async () => {
    const a = await signUp(), p = await create(a, { kind: 'practice', unit: 'vectors' }), id = p.questions[2].id
    await a.post(`/api/papers/${p.id}/bookmarks`).send({ questionId: id, on: true })
    expect((await a.get(`/api/papers/${p.id}`)).body.saved).toEqual([id])
    expect((await create(a, { kind: 'saved' })).questions.map((q) => q.id)).toEqual([id])
    await a.post(`/api/papers/${p.id}/bookmarks`).send({ questionId: id, on: false })
    expect((await a.post('/api/papers').send({ kind: 'saved' })).status).toBe(404)
  })
})

describe('mastery and the dashboard', () => {
  test('mastery needs a body of evidence and follows recent results', () => {
    const r = (n: number, score: number) => Array.from({ length: n }, () => ({ score, weight: 1 }))
    expect(masteryOf([])).toBeNull()
    expect(masteryOf(r(1, 1))).toBeLessThan(20)
    expect(masteryOf(r(8, 1))).toBe(100)
    expect(masteryOf([...r(20, 0), ...r(20, 1)])).toBe(100)
  })
  test('a new student sees zeros and no invented numbers; work shows up', async () => {
    const a = await signUp('Nia', { exam: 'neet' }), empty = (await a.get('/api/dashboard')).body as Dashboard
    expect(empty).toMatchObject({ today: 0, goal: 60, coins: 0, weak: [], recentGames: [], recentPapers: [], revisionDue: 0 })
    expect(empty.subjects.map((s) => [s.id, s.mastery, s.touched])).toEqual([['physics', 0, 0], ['chemistry', 0, 0], ['biology', 0, 0]])
    expect(empty.next.length).toBeGreaterThan(0)
    empty.next.forEach((n) => expect(UNITS.find((u) => u.id === n.unit)!.exams).toContain('neet'))
    const p = (await a.post('/api/papers').send({ kind: 'practice', unit: 'human' })).body as Paper
    for (const q of await stored(p.id)) await a.put(`/api/papers/${p.id}/responses`).send({ questionId: q.id, value: wrong(q), marked: false, seconds: 2 })
    const after = (await a.get('/api/dashboard')).body as Dashboard
    expect(after.weak).toEqual([{ unit: 'human', mastery: 0 }])
    expect(after.next[0]).toMatchObject({ unit: 'human', kind: 'practice' })
  })
})

describe('people, content and safety', () => {
  test('friends need both sides, by code only', async () => {
    const [a, b] = [await signUp(), await signUp('Ben')], code = (await b.get('/api/friends')).body.code
    expect((await a.post('/api/friends').send({ code: 'NOPE' })).status).toBe(404)
    expect((await a.post('/api/friends').send({ code: code.toLowerCase() })).body).toEqual({ name: 'Ben', friends: false })
    expect((await a.get('/api/friends')).body).toMatchObject({ friends: [], outgoing: [{ name: 'Ben' }] })
    const { incoming } = (await b.get('/api/friends')).body
    expect((await b.post(`/api/friends/${incoming[0].id}/accept`)).status).toBe(204)
    expect((await a.get('/api/friends')).body.friends).toMatchObject([{ name: 'Ben', rating: 1000, online: false }])
    expect((await a.get('/api/leaderboard?among=friends')).status).toBe(200)
  })
  test('avatars cost coins, and coins come from XP', async () => {
    const a = await signUp()
    expect((await a.put('/api/me/avatar').send({ avatar: 'sky:none' })).body.user.avatar).toBe('sky:none')
    expect((await a.put('/api/me/avatar').send({ avatar: 'sky:crown' })).status).toBe(409)
    const { id } = (await a.get('/api/session')).body.user
    await db.run('INSERT INTO xp_events (user_id, reward, source, xp, day, at) VALUES (?, ?, ?, ?, ?, ?)', id, 'gift', 'game', 1600, '2027-01-06', clock.toISOString())
    expect((await a.put('/api/me/avatar').send({ avatar: 'sky:crown' })).status).toBe(200)
    expect((await a.get('/api/shop')).body).toEqual({ coins: 10, owned: ['hat:crown'] })
    expect((await a.put('/api/me/avatar').send({ avatar: 'sky:crown' })).status).toBe(200)
  })
  test('admin pages are closed to students, and the token is checked', async () => {
    const a = await signUp()
    expect((await a.get('/api/admin/overview')).status).toBe(403)
    expect((await a.post('/api/admin/claim').send({ token: 'guess' })).status).toBe(403)
    expect((await a.post('/api/auth/register').send({ name: 'Eve', email: 'eve@example.com', password: 'password1', role: 'admin' })).status).toBe(400)
    await a.post('/api/admin/claim').send({ token: 'let-me-in' })
    expect((await a.get('/api/admin/overview')).body).toMatchObject({ users: 1, questions: { written: 96, custom: 0 }, ai: false })
  })
  test('edited lessons and hidden games reach students', async () => {
    const a = await signUp()
    await a.post('/api/admin/claim').send({ token: 'let-me-in' })
    expect((await a.put('/api/admin/lessons/laws').send({ notes: ['Zebra crossings are safe.'], formulas: [], video: 'http://x.com' })).status).toBe(400)
    await a.put('/api/admin/lessons/laws').send({ notes: ['Zebra crossings are safe.'], formulas: [], video: null })
    expect((await a.get('/api/units/laws')).body.notes).toEqual(['Zebra crossings are safe.'])
    expect((await a.post('/api/doubts').send({ question: 'where is the zebra?' })).body.sources[0].unit).toBe('laws')
    await a.put('/api/admin/games/arc').send({ live: false })
    expect((await a.post('/api/plays').send({ game: 'arc', level: 'arc-1' })).status).toBe(404)
    expect((await a.post('/api/admin/questions/import').send({ questions: [{ unit: 'laws' }] })).body.error).toMatch(/^Question 1:/)
  })
  test('doubts: notes without a key, an answer with one, and notes again when the service fails', async () => {
    const a = await signUp()
    expect((await a.post('/api/doubts').send({ question: 'Why does a skater spin faster with arms pulled in?' })).body).toMatchObject({ ai: false, answer: null, sources: expect.arrayContaining([expect.objectContaining({ unit: 'rotation' })]) })
    let sent = '', ok = true
    const fetcher = (async (_url: string, init: { body: string }) => { sent = init.body; return ok ? new Response(JSON.stringify({ choices: [{ message: { content: 'Because Iω is constant.' } }] })) : new Response('', { status: 500 }) }) as unknown as typeof fetch
    app = createApp(db, { rateLimits: false, ai: { key: 'k', url: 'http://ai', model: 'm' }, fetcher })
    const b = await signUp('Ben')
    expect((await b.post('/api/doubts').send({ question: 'Why does a skater spin faster?' })).body).toMatchObject({ ai: true, answer: 'Because Iω is constant.' })
    expect(sent).toContain('skater')
    expect(sent).not.toContain('ben@example.com')
    ok = false
    expect((await b.post('/api/doubts').send({ question: 'Why does a skater spin faster?' })).body).toMatchObject({ ai: false, answer: null })
  })
  test('everything needs a signed-in student', async () => {
    for (const path of ['/dashboard', '/learning', '/papers', '/cup', '/friends', '/shop', '/revision', '/admin/overview', '/classes']) expect((await request(app).get(`/api${path}`)).status, path).toBe(401)
  })
})
