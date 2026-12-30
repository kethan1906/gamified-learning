/** Roles, what each of them may do, and content that is managed in the admin pages. */
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { content } from '../shared/content'
import { gameById } from '../shared/games'
import { infoById } from '../shared/games/catalogue'
import { UNITS, unitById } from '../shared/syllabus'
import type { AdminGames, AdminSyllabus, AdminTeam, BuiltInQuestion, Paper } from '../shared/types'
import { createApp } from '../server/app'
import { QUESTIONS } from '../server/content'
import { forgetContent, loadContent } from '../server/content/edits'
import { Db } from '../server/db'
import { freshDatabase } from './database'

const OWNER = 'owner@example.com', SECRET = 's'.repeat(24)
let db: Db, app: ReturnType<typeof createApp>, mails: { to: string; text: string }[], clock: Date, person: object
const fetcher = (async (url: string, init: RequestInit) => {
  if (url === 'https://mail.test/exec') { const m = JSON.parse(String(init.body)); if (!m.check) mails.push(m); return Response.json({ ok: true }) }
  return Response.json({ id_token: `x.${Buffer.from(JSON.stringify(person)).toString('base64url')}.y` })
}) as typeof fetch
const make = (owner: string | undefined = OWNER) => createApp(db, { rateLimits: false, owner, now: () => clock, site: 'https://jeeverse.test', mail: { url: 'https://mail.test/exec', secret: SECRET }, google: { id: 'client', secret: 'shh' }, fetcher })
beforeEach(async () => { db = await Db.open(await freshDatabase()); mails = []; clock = new Date(); app = make() })
afterEach(async () => { forgetContent(); await db.close() })

const signUp = async (name: string) => { const a = request.agent(app), r = await a.post('/api/auth/register').send({ name, email: `${name.toLowerCase()}@example.com`, password: 'password1' }).expect(201); return Object.assign(a, { id: r.body.user.id as number, email: r.body.user.email as string }) }
type Agent = Awaited<ReturnType<typeof signUp>>
const role = async (a: Agent) => (await a.get('/api/session')).body?.user.role as string
/** Proves an address the way a person does: with the link from the email. */
const prove = async (a: Agent) => {
  await request(app).post('/api/auth/forgot').send({ email: a.email }).expect(200)
  for (let i = 0; i < 60 && !mails.some((m) => m.to === a.email && m.text.includes('#')); i++) await new Promise((f) => setTimeout(f, 20))
  const token = mails.findLast((m) => m.to === a.email && m.text.includes('#'))!.text.match(/#(\S+)/)![1]
  await request(app).post('/api/auth/reset').send({ token, password: 'password2' }).expect(204)
  await a.post('/api/auth/login').send({ email: a.email, password: 'password2' }).expect(200)
}
const google = async (a: request.Agent, email: string, path = '/api/auth/google') => {
  const q = new URL((await a.get(path)).headers.location).searchParams; person = { iss: 'https://accounts.google.com', aud: 'client', sub: `g-${email}`, exp: Date.now() / 1000 + 600, nonce: q.get('nonce'), email, email_verified: true, name: 'From Google' }
  return (await a.get(`/api/auth/google/callback?code=c&state=${q.get('state')}`)).headers.location as string
}
const owner = async () => { const a = await signUp('Owner'); await prove(a); expect(await role(a)).toBe('super_admin'); return a }
const admin = async (boss: Agent, name: string, permissions?: string[]) => { const a = await signUp(name); await prove(a); expect((await boss.post('/api/admin/team').send({ email: a.email, permissions })).body).toEqual({ state: 'admin', mailed: false }); return a }

describe('the super admin', () => {
  test('is the owner of the address in the settings, and only after it is proven', async () => {
    const a = await signUp('Owner'); expect(await role(a)).toBe('student'); await a.get('/api/admin/team').expect(403)
    expect(await app.services.roles.settleOwner()).toContain('has not proven')
    await prove(a); expect(await role(a)).toBe('super_admin'); expect(await app.services.roles.settleOwner()).toBeNull()
    expect((await a.get('/api/session')).body.user.permissions).toHaveLength(6)
  })
  test('gets the role at the start of the server when the address was proven before', async () => {
    app = make(''); const a = await signUp('Owner'); await prove(a); expect(await role(a)).toBe('student')
    app = createApp(db, { rateLimits: false }); expect(await app.services.roles.settleOwner()).toContain('SUPER_ADMIN_EMAIL is not set')
    app = make(' OWNER@example.com '); expect(await app.services.roles.settleOwner()).toBeNull(); expect((await db.get<{ role: string }>('SELECT role FROM users WHERE id = ?', a.id))!.role).toBe('super_admin')
  })
  test('can come through Google, and nobody else can take the address', async () => {
    const thief = await signUp('Owner')          // somebody signs up with the address first
    expect(await google(request.agent(app), OWNER)).toBe('/login?google=exists'); expect(await role(thief)).toBe('student')
    // Connecting another Google account proves nothing about the address.
    expect(await google(thief, 'thief@example.com', '/api/auth/google?connect=1')).toBe('/settings?google=connected'); expect(await role(thief)).toBe('student')
    await db.run('DELETE FROM users'); const real = request.agent(app); expect(await google(real, OWNER)).toBe('/home'); expect((await real.get('/api/session')).body.user.role).toBe('super_admin')
  })
  test('cannot be changed, suspended, deleted or signed out by anybody, not even by themselves', async () => {
    const boss = await owner(), helper = await admin(boss, 'Helper', ['users', 'passwords'])
    for (const who of [boss, helper]) {
      for (const [method, path, body] of [['patch', '', { role: 'student' }], ['patch', '', { disabled: true }], ['post', '/password', {}], ['post', '/sign-out', {}]] as const) expect((await who[method](`/api/admin/users/${boss.id}${path}`).send(body)).status, path).toBeGreaterThanOrEqual(403)
      expect((await who.delete(`/api/admin/team/${boss.id}`)).status).toBeGreaterThanOrEqual(403); expect((await who.put(`/api/admin/team/${boss.id}`).send({ permissions: [] })).status).toBeGreaterThanOrEqual(403)
    }
    await boss.delete('/api/me').send({ password: 'password2' }).expect(409); await boss.post('/api/admin/team').send({ email: OWNER }).expect(409)
    expect(await role(boss)).toBe('super_admin')
  })
  test('changes with the setting, and there is always one', async () => {
    const boss = await owner(), next = await signUp('Next'); await prove(next); expect(await role(next)).toBe('student')
    app = make('nobody@example.com'); expect(await app.services.roles.settleOwner()).toContain('no account'); expect((await db.get<{ role: string }>('SELECT role FROM users WHERE id = ?', boss.id))!.role).toBe('super_admin')
    app = make('next@example.com'); await app.services.roles.settleOwner()
    expect(await db.all('SELECT id, role FROM users ORDER BY id')).toEqual([{ id: boss.id, role: 'admin' }, { id: next.id, role: 'super_admin' }])
  })
})

describe('admins', () => {
  test('nobody becomes one by asking', async () => {
    const boss = await owner(), asha = await signUp('Asha'), ben = await signUp('Ben')
    for (const body of [{ role: 'admin' }, { role: 'super_admin' }, { permissions: ['users'] }, { email_verified: 1 }]) { await asha.patch('/api/me').send(body); await request(app).post('/api/auth/register').send({ name: 'Eve', email: `eve${Math.random()}@example.com`, password: 'password1', ...body }).expect(201) }
    await asha.post('/api/admin/team').send({ email: asha.email }).expect(403); await asha.patch(`/api/admin/users/${ben.id}`).send({ role: 'teacher' }).expect(403)
    expect(await db.all("SELECT id FROM users WHERE role NOT IN ('student')")).toEqual([{ id: boss.id }])
    // Not through the page for people either: that one knows only students and teachers.
    for (const to of ['admin', 'super_admin']) expect((await boss.patch(`/api/admin/users/${asha.id}`).send({ role: to })).status).toBe(400)
  })
  test('an invitation waits until the address is proven, and only then gives what was chosen', async () => {
    const boss = await owner(); expect((await boss.post('/api/admin/team').send({ email: ' Partner@Example.com ', permissions: ['games'] })).body).toEqual({ state: 'invited', mailed: true })
    expect(mails.at(-1)!.to).toBe('partner@example.com'); expect(mails.at(-1)!.text).toContain('https://jeeverse.test/login'); expect(((await boss.get('/api/admin/team')).body as AdminTeam).invites).toMatchObject([{ email: 'partner@example.com', permissions: ['games'] }])
    const partner = await signUp('Partner'); expect(await role(partner)).toBe('student'); await partner.get('/api/admin/games').expect(403)
    await prove(partner); expect(await role(partner)).toBe('admin'); await partner.get('/api/admin/games').expect(200); await partner.get('/api/admin/users').expect(403); expect(((await boss.get('/api/admin/team')).body as AdminTeam).invites).toEqual([])
  })
  test('an invitation through Google works at once, runs out after 30 days, and can be taken back', async () => {
    const boss = await owner(); await boss.post('/api/admin/team').send({ email: 'a@example.com' }); const a = request.agent(app); await google(a, 'a@example.com'); expect((await a.get('/api/session')).body.user).toMatchObject({ role: 'admin', permissions: ['users', 'games', 'questions', 'content', 'analytics'] })
    await boss.post('/api/admin/team').send({ email: 'b@example.com' }); clock = new Date(clock.getTime() + 31 * 86_400_000); const b = request.agent(app); await google(b, 'b@example.com'); expect((await b.get('/api/session')).body.user.role).toBe('student')
    await boss.post('/api/admin/team').send({ email: 'c@example.com' }); await boss.post('/api/admin/team/uninvite').send({ email: 'c@example.com' }).expect(204); const c = request.agent(app); await google(c, 'c@example.com'); expect((await c.get('/api/session')).body.user.role).toBe('student')
  })
  test('may do only what is ticked, and everything that is not listed is closed', async () => {
    const boss = await owner(), helper = await admin(boss, 'Helper', []), q = { unit: 'laws', difficulty: 'easy', prompt: 'Is this a question?', options: ['a', 'b', 'c', 'd'], answer: 0, explanation: 'It is one.' }
    const calls: Record<string, () => Promise<{ status: number }>> = { users: () => helper.get('/api/admin/users'), passwords: () => helper.post('/api/admin/users/99999/password'), games: () => helper.get('/api/admin/games'), questions: () => helper.post('/api/admin/questions').send(q), content: () => helper.get('/api/admin/syllabus'), analytics: () => helper.get('/api/admin/insight') }
    for (const p of Object.keys(calls)) {
      await boss.put(`/api/admin/team/${helper.id}`).send({ permissions: [p] }).expect(204)
      for (const [name, call] of Object.entries(calls)) { const { status } = await call(); if (name === p) expect(status, `${p} allows ${name}`).not.toBe(403); else expect(status, `${p} does not allow ${name}`).toBe(403) }
    }
    await boss.put(`/api/admin/team/${helper.id}`).send({ permissions: Object.keys(calls) })
    for (const path of ['/team', '/anything', '/users/1/role', '/USERS', '/users/']) expect((await helper.get(`/api/admin${path}`)).status, path).toBe(403)
    await helper.post('/api/admin/test-email').expect(403); await helper.post('/api/admin/team').send({ email: 'x@example.com' }).expect(403); await helper.delete(`/api/admin/team/${helper.id}`).expect(403)
    // Server details and the log are not for them.
    expect((await helper.get('/api/admin/insight')).body.health).toBeNull(); expect((await helper.get('/api/admin/activity')).body.log).toBeNull(); expect((await boss.get('/api/admin/insight')).body.health).toMatchObject({ mail: true })
  })
  test('cannot touch each other, but can help students', async () => {
    const boss = await owner(), a = await admin(boss, 'Anna', ['users', 'passwords']), b = await admin(boss, 'Bela', ['users', 'passwords']), asha = await signUp('Asha')
    for (const [path, body] of [['', { disabled: true }], ['', { role: 'student' }]] as const) await a.patch(`/api/admin/users/${b.id}${path}`).send(body).expect(403)
    await a.post(`/api/admin/users/${b.id}/password`).expect(403); await a.post(`/api/admin/users/${b.id}/sign-out`).expect(403); expect(await role(b)).toBe('admin')
    await a.patch(`/api/admin/users/${asha.id}`).send({ role: 'teacher' }).expect(204); expect(await role(asha)).toBe('teacher')
    const d = (await a.get(`/api/admin/users/${asha.id}`)).body; expect(d).toMatchObject({ name: 'Asha', role: 'teacher', emailProven: false, hasPassword: true, google: false, plays: 0 }); expect(JSON.stringify(d)).not.toMatch(/hash|scrypt|google_sub/); await a.get('/api/admin/users/99999').expect(404)
    await a.patch(`/api/admin/users/${asha.id}`).send({ disabled: true }).expect(204); expect((await asha.get('/api/session')).body).toBeNull()
  })
  test('lose everything at once when the role is taken away, and keep their account', async () => {
    const boss = await owner(), helper = await admin(boss, 'Helper'); await helper.post('/api/classrooms').send({ name: 'Class 12', exam: 'jee' }).expect(201); await helper.delete('/api/me').send({ password: 'password2' }).expect(409)
    await boss.delete(`/api/admin/team/${helper.id}`).expect(204); await helper.get('/api/admin/users').expect(403); expect(await role(helper)).toBe('teacher'); expect((await helper.get('/api/classrooms')).body.teaching).toHaveLength(1)
    const plain = await admin(boss, 'Plain'); await boss.patch(`/api/admin/users/${plain.id}`).send({ disabled: true }).expect(204); await plain.get('/api/admin/users').expect(401); await boss.post('/api/admin/team').send({ email: plain.email }).expect(409)
    expect((await boss.get('/api/admin/activity')).body.log.map((l: { action: string }) => l.action)).toEqual(['Suspended', 'Made an admin', 'Took the admin role away', 'Made an admin', 'Became super admin'])
  })
  test('a temporary password never proves an address, so it cannot be used to climb', async () => {
    const boss = await owner(), helper = await admin(boss, 'Helper', ['users', 'passwords']); await boss.post('/api/admin/team').send({ email: 'asha@example.com', permissions: ['users'] }); const asha = await signUp('Asha')
    const { password } = (await helper.post(`/api/admin/users/${asha.id}/password`)).body, a = request.agent(app); await a.post('/api/auth/login').send({ email: asha.email, password }).expect(200); expect((await a.get('/api/session')).body.user.role).toBe('student')
  })
})

describe('games', () => {
  test('texts, levels, categories and visibility reach everybody, and the code comes back', async () => {
    const boss = await owner(), asha = await signUp('Asha'), guest = request(app), was = { name: gameById.get('arc')!.name, how: [...gameById.get('arc')!.how], n: infoById.get('arc')!.levels.length }
    const { id: category } = (await boss.post('/api/admin/categories').send({ name: 'First games' })).body; await boss.post('/api/admin/categories').send({ name: 'first GAMES' }).expect(409)
    await boss.put('/api/admin/games/arc').send({ name: 'Arc of Glory', tagline: 'A new line.', how: ['Aim.', 'Fire.'], category, levelsOff: ['arc-5'] }).expect(204)
    expect((await guest.get('/api/content')).body.games).toEqual([{ id: 'arc', name: 'Arc of Glory', tagline: 'A new line.', how: ['Aim.', 'Fire.'], hidden: false, category, levelsOff: ['arc-5'] }])
    expect(gameById.get('arc')!.how).toEqual(['Aim.', 'Fire.']); expect(infoById.get('arc')!.levels).toHaveLength(was.n - 1); await asha.post('/api/plays').send({ game: 'arc', level: 'arc-5' }).expect(404); await asha.post('/api/plays').send({ game: 'arc', level: 'arc-1' }).expect(201)
    await boss.put('/api/admin/games/arc').send({ live: false }).expect(204); await asha.post('/api/plays').send({ game: 'arc', level: 'arc-1' }).expect(404); expect((await asha.get('/api/learning')).body.hidden).toEqual(['arc'])
    expect(((await boss.get('/api/admin/games')).body as AdminGames).games.find((g) => g.id === 'arc')).toMatchObject({ name: 'Arc of Glory', live: false, category, edited: true })
    await boss.delete('/api/admin/games/arc').expect(204); expect(gameById.get('arc')).toMatchObject({ name: was.name, how: was.how }); expect(content().games[0]).toMatchObject({ name: null, hidden: true, category })
    await boss.delete(`/api/admin/categories/${category}`).expect(204); expect(content().games[0].category).toBeNull()
    for (const bad of [{ levelsOff: ['arc-1', 'arc-2', 'arc-3', 'arc-4', 'arc-5'] }, { levelsOff: ['none'] }, { name: '' }, { category: 77 }]) await boss.put('/api/admin/games/arc').send(bad).expect(400)
    await boss.put('/api/admin/games/none').send({ live: true }).expect(404); await boss.put('/api/admin/games/river').send({ live: false, tagline: 'Another line.' }).expect(204); await boss.put('/api/admin/games/river').send({ how: ['x'] }).expect(409)
  })
  test('a level that was begun before it was switched off can still be finished', async () => {
    const boss = await owner(), asha = await signUp('Asha'), { id } = (await asha.post('/api/plays').send({ game: 'arc', level: 'arc-1' })).body; await boss.put('/api/admin/games/arc').send({ levelsOff: ['arc-1'] })
    expect((await asha.post(`/api/plays/${id}/moves`).send({ move: gameById.get('arc')!.levels[0].solution })).body.verdict.solved).toBe(true)
  })
  test('changes survive a restart', async () => {
    const boss = await owner(); await boss.put('/api/admin/games/arc').send({ name: 'Arc of Glory' }); forgetContent(); expect(gameById.get('arc')!.name).not.toBe('Arc of Glory'); await loadContent(db); expect(gameById.get('arc')!.name).toBe('Arc of Glory')
  })
})

describe('questions', () => {
  const q = { unit: 'laws', topic: 'laws.friction', difficulty: 'hard', prompt: 'A block rests on a rough slope. Why?', options: ['Friction', 'Magic', 'Luck', 'Wind'], answer: 0, explanation: 'Friction balances the pull.' }
  test('are organised by topic and difficulty, and a deleted one can come back', async () => {
    const boss = await owner(), { id } = (await boss.post('/api/admin/questions').send(q)).body, list = async (more = '') => (await boss.get(`/api/admin/questions?unit=laws${more}`)).body as { id: number; live: boolean }[]
    expect(await list('&topic=laws.friction&difficulty=hard&q=ROUGH')).toMatchObject([{ id, topic: 'laws.friction' }]); expect(await list('&difficulty=easy')).toEqual([]); expect(await list('&q=100%25')).toEqual([])
    await boss.post('/api/admin/questions').send({ ...q, topic: 'optics.reflection-and-mirrors' }).expect(400)
    await boss.delete(`/api/admin/questions/${id}`).expect(204); await boss.delete(`/api/admin/questions/${id}`).expect(404); await boss.put(`/api/admin/questions/${id}`).send(q).expect(404); await boss.patch(`/api/admin/questions/${id}`).send({ live: true }).expect(404)
    expect(await list()).toEqual([]); expect(await list('&state=deleted')).toHaveLength(1); expect((await db.get<{ live: number }>('SELECT live FROM custom_questions'))!.live).toBe(0)
    await boss.post(`/api/admin/questions/${id}/restore`).expect(204); expect(await list()).toMatchObject([{ id, live: false }])
  })
  test('built-in ones can be hidden or corrected without touching the code', async () => {
    const boss = await owner(), asha = await signUp('Asha'), all = (await boss.get('/api/admin/builtin?unit=laws')).body as BuiltInQuestion[], one = all.find((x) => x.kind === 'written')!, rule = all.find((x) => x.kind === 'rule')!, before = { ...QUESTIONS.find((x) => x.id === one.key)! }
    await boss.put(`/api/admin/builtin/${one.key}`).send({ difficulty: 'hard', prompt: 'A corrected question?', options: ['w', 'x', 'y', 'z'], answer: 3, explanation: 'It is z now.' }).expect(204); expect(QUESTIONS.find((x) => x.id === one.key)).toMatchObject({ prompt: 'A corrected question?', correctIndex: 3 })
    const quiz = (await asha.post('/api/quizzes/laws-of-motion/attempts')).body; expect(quiz.questions.map((x: { prompt: string }) => x.prompt)).toContain('A corrected question?'); expect((await asha.post(`/api/attempts/${quiz.id}/answers`).send({ questionId: one.key, choice: 3 })).body.answer).toMatchObject({ correct: true, explanation: 'It is z now.' })
    await boss.put(`/api/admin/builtin/${rule.key}`).send({ difficulty: 'hard', prompt: 'A corrected question?', options: ['w', 'x', 'y', 'z'], answer: 3, explanation: 'It is z now.' }).expect(409); await boss.patch('/api/admin/builtin/none').send({ live: false }).expect(404)
    // With all but one hidden, a practice set can only be made of that one.
    for (const x of all) if (x.key !== rule.key) await boss.patch(`/api/admin/builtin/${x.key}`).send({ live: false }).expect(204)
    const paper = (await asha.post('/api/papers').send({ kind: 'practice', unit: 'laws' })).body as Paper; expect(paper.questions.length).toBeGreaterThan(0); expect(paper.questions.every((x) => x.id.startsWith(`${rule.key}:`))).toBe(true)
    await boss.delete(`/api/admin/builtin/${one.key}`).expect(204); expect(QUESTIONS.find((x) => x.id === one.key)).toEqual(before)
  }, 30_000)
})

describe('the syllabus', () => {
  const lesson = { goals: ['use it'], text: ['An idea.'], question: 'What is it?', options: ['This', 'That', 'Those', 'These'], answer: 1, why: 'Because it is that.' }
  test('a new chapter with a topic works like a built-in one, from reading to practice', async () => {
    const boss = await owner(), asha = await signUp('Asha'), made = (await boss.post('/api/admin/chapters').send({ subject: 'physics', name: 'Fluids in space!', exams: ['jee'], topic: { name: 'Floating drops', classLevel: 12, ...lesson } }).expect(201)).body
    expect(made).toEqual({ id: 'fluids-in-space', topic: 'fluids-in-space.floating-drops' }); expect((await request(app).get('/api/content')).body.units).toMatchObject([{ id: made.id, added: true, hidden: false }])
    expect((await asha.get(`/api/topics/${made.topic}`)).body).toMatchObject({ text: ['An idea.'], question: 'What is it?', answer: null }); expect((await asha.post(`/api/topics/${made.topic}/check`).send({ choice: 1 })).body).toMatchObject({ right: true, xp: 10 })
    expect((await asha.get(`/api/units/${made.id}`)).body).toMatchObject({ notes: [], questions: 0, progress: { answers: 1 } }); expect((await asha.get('/api/dashboard')).status).toBe(200)
    await boss.post('/api/admin/questions').send({ unit: made.id, topic: made.topic, difficulty: 'easy', prompt: 'What shape is a drop?', options: ['Ball', 'Cube', 'Cone', 'Ring'], answer: 0, explanation: 'Surface tension.' }).expect(201)
    expect((await asha.post('/api/papers').send({ kind: 'practice', unit: made.id })).body.questions).toMatchObject([{ prompt: 'What shape is a drop?' }]); expect((await asha.post('/api/papers').send({ kind: 'mock', pattern: 'jee-short' })).body.questions).toHaveLength(15)
    const twin = (await boss.post(`/api/admin/chapters/${made.id}/topics`).send({ name: 'Floating drops', classLevel: 11, ...lesson })).body; expect(twin.id).toBe(`${made.topic}-2`)
    expect((await asha.post('/api/doubts').send({ question: 'floating drops' })).body.sources[0].unit).toBe(made.id)
    forgetContent(); expect(unitById.has(made.id)).toBe(false); await loadContent(db); expect((await asha.get(`/api/topics/${made.topic}`)).status).toBe(200)
  })
  test('names, exams and visibility change, and results stay', async () => {
    const boss = await owner(), asha = await signUp('Asha'), id = 'laws.friction', n = UNITS.length; await asha.post(`/api/topics/${id}/check`).send({ choice: 0 })
    await boss.patch('/api/admin/chapters/laws').send({ name: 'Forces' }).expect(204); await boss.patch(`/api/admin/topics/${id}`).send({ name: 'Rubbing' }).expect(204); await boss.put('/api/admin/subjects/physics').send({ name: 'Physics and more' }).expect(204)
    const s = (await boss.get('/api/admin/syllabus')).body as AdminSyllabus; expect(s.chapters.find((c) => c.id === 'laws')).toMatchObject({ name: 'Forces', live: true }); expect(s.chapters.find((c) => c.id === 'laws')!.topics.find((t) => t.id === id)!.name).toBe('Rubbing'); expect(s.subjects[0].name).toBe('Physics and more')
    await boss.patch(`/api/admin/topics/${id}`).send({ live: false }).expect(204); await asha.get(`/api/topics/${id}`).expect(404); await asha.post(`/api/topics/${id}/check`).send({ choice: 0 }).expect(404); expect(((await boss.get('/api/admin/syllabus')).body as AdminSyllabus).chapters.find((c) => c.id === 'laws')!.topics.find((t) => t.id === id)!.live).toBe(false)
    await boss.patch('/api/admin/chapters/laws').send({ live: false }).expect(204); expect(UNITS).toHaveLength(n - 1); await asha.get('/api/units/laws').expect(404); expect((await asha.get('/api/learning')).body.units).toHaveLength(n - 1); await asha.get('/api/dashboard').expect(200)
    await boss.patch('/api/admin/chapters/laws').send({ live: true }).expect(204); await boss.patch(`/api/admin/topics/${id}`).send({ live: true }).expect(204); expect((await asha.get(`/api/topics/${id}`)).body.tries).toBe(1); expect(UNITS).toHaveLength(n)
    await boss.patch('/api/admin/chapters/laws').send({ exams: [] }).expect(400); await boss.post('/api/admin/chapters').send({ subject: 'biology', name: 'Odd one', exams: ['jee'], topic: { name: 'Topic', classLevel: 11, ...lesson } }).expect(400)
    const last = unitById.get('laws')!.topics; for (const t of last.slice(1)) await boss.patch(`/api/admin/topics/${t.id}`).send({ live: false }).expect(204); await boss.patch(`/api/admin/topics/${last[0].id}`).send({ live: false }).expect(409)
  })
  test('the check question can be corrected, and an added topic has no built-in text to go back to', async () => {
    const boss = await owner(), asha = await signUp('Asha'); await boss.put('/api/admin/topics/laws.friction').send(lesson).expect(204); expect((await asha.post('/api/topics/laws.friction/check').send({ choice: 1 })).body).toMatchObject({ right: true, why: 'Because it is that.' })
    await boss.put('/api/admin/topics/laws.friction').send({ ...lesson, options: ['a', 'a', 'b', 'c'] }).expect(400); const { id } = (await boss.post('/api/admin/chapters/laws/topics').send({ name: 'New one', classLevel: 11, ...lesson })).body; await boss.delete(`/api/admin/topics/${id}`).expect(409)
  })
})

describe('sessions', () => {
  test('end after 30 days and with a sign-out', async () => {
    const asha = await signUp('Asha'); await db.run('UPDATE sessions SET expires_at = ?', new Date(Date.now() - 1000).toISOString()); expect((await asha.get('/api/session')).body).toBeNull(); await asha.get('/api/dashboard').expect(401)
    await asha.post('/api/auth/login').send({ email: asha.email, password: 'password1' }).expect(200); expect(await role(asha)).toBe('student'); await asha.post('/api/auth/logout').expect(204); await asha.get('/api/dashboard').expect(401)
  })
})
