/** Classrooms, topics and account management: who may see and change what, and where progress comes from. */
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { WebSocket } from 'ws'
import { createApp } from '../server/app'
import { TOPIC_LESSONS } from '../server/content/topics'
import { Db } from '../server/db'
import { createRealtime, type Realtime } from '../server/realtime/server'
import { gameById, seededLevel } from '../shared/games'
import type { RoomInfo, ServerMessage } from '../shared/match'
import { classOf, UNITS } from '../shared/syllabus'
import type { ClassDetail } from '../shared/types'
import { freshDatabase } from './database'
import { promote } from './roles'

let db: Db, server: Server, realtime: Realtime
beforeEach(async () => {
  db = await Db.open(await freshDatabase())
  const app = createApp(db, { rateLimits: false, signOut: (id) => realtime.signOut(id), live: () => realtime.stats() }), { auth, quizzes, rewards, people, classrooms } = app.services
  realtime = createRealtime({ db, quizzes, rewards, findUser: auth.findUser, areFriends: people.areFriends, classes: classrooms, timing: { countdown: 40, question: 1500, reveal: 40, level: 2500, between: 40, grace: 500 } })
  server = createServer(app); realtime.attach(server)
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
})
afterEach(async () => { realtime.close(); server.closeAllConnections(); await new Promise((ok) => server.close(ok)); await db.close() })

const signUp = async (name: string, role = 'student') => {
  const agent = request.agent(server), res = await agent.post('/api/auth/register').send({ name, email: `${name}@example.com`, password: 'password1', role })
  expect(res.status).toBe(201); if (role !== 'student') await db.run('UPDATE users SET role = ? WHERE id = ?', role, res.body.user.id)
  return Object.assign(agent, { id: res.body.user.id as number, cookie: res.headers['set-cookie'][0].split(';')[0] as string })
}
type Agent = Awaited<ReturnType<typeof signUp>>
const classroom = async () => {
  const teacher = await signUp('Rao', 'teacher'), asha = await signUp('Asha'), ben = await signUp('Ben')
  const { id } = (await teacher.post('/api/classrooms').send({ name: 'Class 12 B', exam: 'neet' })).body, code = (await teacher.get(`/api/classrooms/${id}`)).body.code as string
  for (const s of [asha, ben]) expect((await s.post('/api/classrooms/join').send({ code: code.toLowerCase() })).status).toBe(200)
  return { teacher, asha, ben, id: id as number, code }
}
const room = async (who: Agent, id: number) => (await who.get(`/api/classrooms/${id}`)).body as ClassDetail
const solve = async (who: Agent, game: string, n: number) => { const l = gameById.get(game)!.levels[n], { id } = (await who.post('/api/plays').send({ game, level: l.id })).body; expect((await who.post(`/api/plays/${id}/moves`).send({ move: l.solution })).body.verdict.solved).toBe(true) }

describe('classrooms', () => {
  test('students cannot make one, and strangers cannot see or change one', async () => {
    const { teacher, asha, id } = await classroom(), other = await signUp('Mitra', 'teacher'), stranger = await signUp('Eve')
    expect((await asha.post('/api/classrooms').send({ name: 'Mine', exam: 'jee' })).status).toBe(403)
    for (const who of [other, stranger]) {
      expect((await who.get(`/api/classrooms/${id}`)).status).toBe(404)
      expect((await who.get(`/api/classrooms/${id}/students/${asha.id}`)).status).toBe(404)
      expect((await who.patch(`/api/classrooms/${id}`).send({ name: 'Taken' })).status).toBe(404)
      expect((await who.post(`/api/classrooms/${id}/assignments`).send({ kind: 'game', target: 'heart', goal: 1 })).status).toBe(404)
      expect((await who.delete(`/api/classrooms/${id}/students/${asha.id}`)).status).toBe(404)
      expect((await who.post(`/api/classrooms/${id}/mix`)).status).toBe(404)
    }
    // A student of the class may look, but not manage it or read about others.
    expect((await asha.get(`/api/classrooms/${id}/students/${asha.id}`)).status).toBe(404)
    expect((await asha.put(`/api/classrooms/${id}/students/${asha.id}`).send({ team: 1 })).status).toBe(404)
    expect((await asha.delete(`/api/classrooms/${id}/assignments/1`)).status).toBe(404)
    // The teacher cannot look at somebody who has not joined.
    expect((await teacher.get(`/api/classrooms/${id}/students/${stranger.id}`)).status).toBe(404)
    expect((await request(server).get(`/api/classrooms/${id}`)).status).toBe(401)
  })

  test('students see no code, no emails and no progress of others', async () => {
    const { teacher, asha, id } = await classroom()
    await teacher.post(`/api/classrooms/${id}/assignments`).send({ kind: 'game', target: 'heart', goal: 2 })
    const seen = await room(asha, id)
    expect([seen.teaching, seen.code]).toEqual([false, null])
    expect(seen.assignments[0].progress).toEqual([])
    expect(JSON.stringify(seen)).not.toContain('@example.com')
    expect(JSON.stringify(await room(teacher, id))).not.toContain('@example.com')
  })

  test('progress on every kind of assignment comes from real work, and the teacher sees it', async () => {
    const { teacher, asha, ben, id } = await classroom(), set = (body: object) => teacher.post(`/api/classrooms/${id}/assignments`).send(body)
    const topic = 'human.circulation-and-the-heart'
    for (const b of [{ kind: 'game', target: 'heart', goal: 2, note: 'Before Friday', dueAt: '2027-02-01T18:00:00.000Z' }, { kind: 'topic', target: topic }, { kind: 'practice', target: 'human', goal: 3 }]) expect((await set(b)).status).toBe(201)
    expect((await set({ kind: 'game', target: 'nothing', goal: 1 })).status).toBe(400)
    expect((await asha.get('/api/assignments')).body).toHaveLength(3)
    expect((await asha.get('/api/notifications')).body.filter((n: { title: string }) => /New work/.test(n.title))).toHaveLength(3)

    await solve(asha, 'heart', 0); await solve(asha, 'heart', 0); await solve(asha, 'heart', 1)      // the repeat counts once
    await asha.post(`/api/topics/${topic}/check`).send({ choice: TOPIC_LESSONS.get(topic)!.answer })
    const paper = (await asha.post('/api/papers').send({ kind: 'practice', unit: 'human' })).body, stored = JSON.parse((await db.get<{ questions: string }>('SELECT questions FROM papers WHERE id = ?', paper.id))!.questions) as { id: string; answer: number }[]
    for (const q of stored.slice(0, 2)) await asha.put(`/api/papers/${paper.id}/responses`).send({ questionId: q.id, value: q.answer, marked: false, seconds: 5 })

    const mine = await room(asha, id), by = (d: ClassDetail, kind: string) => d.assignments.find((a) => a.kind === kind)!
    expect([by(mine, 'game').have, by(mine, 'topic').have, by(mine, 'practice').have]).toEqual([2, 1, 3])       // the topic check is a right answer in the unit too
    expect((await asha.get('/api/assignments')).body).toEqual([])
    const all = await room(teacher, id)
    expect(by(all, 'game')).toMatchObject({ finished: 1, progress: [{ name: 'Asha', have: 2 }, { name: 'Ben', have: 0 }] })
    expect((await ben.get('/api/assignments')).body).toHaveLength(3)
    const report = (await teacher.get(`/api/classrooms/${id}/students/${asha.id}`)).body
    expect(report).toMatchObject({ name: 'Asha', topics: 1 }); expect(report.units[0]).toMatchObject({ id: 'human' }); expect(report.games.length).toBe(3)
    expect(all.board[0]).toMatchObject({ name: 'Asha', rank: 1 }); expect(all.board[0].xpWeek).toBeGreaterThan(0)
  })

  test('a new code replaces the old one, archiving hides the class, and removal ends access', async () => {
    const { teacher, asha, ben, id, code } = await classroom(), late = await signUp('Late')
    await teacher.patch(`/api/classrooms/${id}`).send({ newCode: true })
    expect((await late.post('/api/classrooms/join').send({ code })).status).toBe(404)
    await teacher.delete(`/api/classrooms/${id}/students/${ben.id}`)
    expect((await ben.get(`/api/classrooms/${id}`)).status).toBe(404)
    await teacher.patch(`/api/classrooms/${id}`).send({ archived: true })
    expect((await asha.get('/api/classrooms')).body.joined).toEqual([])
    await teacher.patch(`/api/classrooms/${id}`).send({ archived: false })
    expect((await asha.get('/api/classrooms')).body.joined).toHaveLength(1)
    expect((await asha.post(`/api/classrooms/${id}/leave`)).status).toBe(204)
    expect((await room(teacher, id)).board).toEqual([])
  })

  test('mixing makes two even teams', async () => {
    const { teacher, id, code } = await classroom()
    for (const n of ['Cy', 'Dev', 'Ela', 'Fay']) await (await signUp(n)).post('/api/classrooms/join').send({ code })
    await teacher.post(`/api/classrooms/${id}/mix`)
    const teams = (await room(teacher, id)).board.map((b) => b.team)
    expect([teams.filter((t) => t === 0).length, teams.filter((t) => t === 1).length]).toEqual([3, 3])
  })

  test('a live class match: only the class gets in, teams are the teacher\'s, and the result is saved with the class', async () => {
    const { teacher, asha, ben, id } = await classroom(), eve = await signUp('Eve'), port = (server.address() as AddressInfo).port
    await teacher.put(`/api/classrooms/${id}/students/${asha.id}`).send({ team: 1 }); await teacher.put(`/api/classrooms/${id}/students/${ben.id}`).send({ team: 0 })
    const line = async (who: Agent) => {
      const log: ServerMessage[] = [], s = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { cookie: who.cookie } }); s.on('message', (m) => log.push(JSON.parse(String(m))))
      await new Promise((ok) => s.once('open', ok))
      const wait = async <T>(find: () => T | undefined, ms = 8000) => { const end = Date.now() + ms; for (;;) { const x = find(); if (x) return x; if (Date.now() > end) throw new Error(`Timed out. ${JSON.stringify(log.slice(-3))}`); await new Promise((r) => setTimeout(r, 10)) } }
      return { log, wait, send: (m: object) => s.send(JSON.stringify(m)), room: () => log.findLast((m) => m.t === 'room') as { t: 'room'; room: RoomInfo } | undefined }
    }
    const [t, a, b, e] = [await line(teacher), await line(asha), await line(ben), await line(eve)]
    // A teacher cannot open a match for a class of somebody else, nor can a student for their own class.
    a.send({ t: 'create', mode: 'duel', subject: 'heart', teams: true, classroom: true, classId: id }); await a.wait(() => a.log.find((m) => m.t === 'error'))
    t.send({ t: 'create', mode: 'duel', subject: 'heart', teams: true, classroom: true, classId: id })
    const code = (await t.wait(t.room)).room.code
    await t.wait(() => t.room())
    await new Promise((r) => setTimeout(r, 100))
    expect((await asha.get('/api/notifications')).body[0]).toMatchObject({ link: `/multiplayer?room=${code}` })
    e.send({ t: 'join', code }); expect(await e.wait(() => e.log.find((m) => m.t === 'error'))).toMatchObject({ message: expect.stringMatching(/one classroom/) })
    a.send({ t: 'join', code }); b.send({ t: 'join', code })
    const full = await t.wait(() => (t.room()!.room.players.length === 3 ? t.room() : undefined))
    expect(Object.fromEntries(full.room.players.map((p) => [p.name, p.team]))).toMatchObject({ Asha: 1, Ben: 0 })
    t.send({ t: 'start' })
    for (let round = 0; round < 3; round++) for (const c of [a, b]) {
      const l = (await c.wait(() => c.log.find((m) => m.t === 'level' && m.round === round))) as Extract<ServerMessage, { t: 'level' }>
      c.send({ t: 'move', move: seededLevel(gameById.get('heart')!, l.seed, l.difficulty).solution })
    }
    await a.wait(() => a.log.find((m) => m.t === 'over'), 12_000)
    const saved = (await room(teacher, id)).matches
    expect(saved).toHaveLength(1); expect(saved[0].players.map((p) => p.name).sort()).toEqual(['Asha', 'Ben'])
  }, 25_000)
})

describe('topics', () => {
  test('every topic of the syllabus has goals, text and a sound question', () => {
    for (const u of UNITS) for (const t of u.topics) {
      const l = TOPIC_LESSONS.get(t.id)
      expect(l, t.id).toBeTruthy(); expect(l!.goals.length, t.id).toBeGreaterThan(0); expect(l!.text.length, t.id).toBe(2)
      expect(new Set(l!.options).size, t.id).toBe(4); expect(l!.options[l!.answer], t.id).toBeTruthy(); expect(l!.why.length, t.id).toBeGreaterThan(5)
      expect([11, 12]).toContain(classOf(t.id))
    }
    const at = [...TOPIC_LESSONS.values()].map((l) => l.answer); for (const k of [0, 1, 2, 3]) expect(at.filter((x) => x === k).length).toBeGreaterThan(25)
  })
  test('the answer is hidden until it is found, and XP is paid once', async () => {
    const asha = await signUp('Asha'), id = 'gravitation.kepler-s-laws', l = TOPIC_LESSONS.get(id)!, wrong = (l.answer + 1) % 4
    expect((await asha.get(`/api/topics/${id}`)).body).toMatchObject({ answer: null, why: null, done: false })
    expect((await asha.post(`/api/topics/${id}/check`).send({ choice: wrong })).body).toMatchObject({ right: false, xp: 0, why: null })
    expect((await asha.post(`/api/topics/${id}/check`).send({ choice: l.answer })).body).toMatchObject({ right: true, xp: 6 })
    expect((await asha.post(`/api/topics/${id}/check`).send({ choice: l.answer })).body).toMatchObject({ right: true, xp: 0 })
    expect((await asha.get(`/api/topics/${id}`)).body).toMatchObject({ done: true, answer: l.answer })
    expect((await asha.get('/api/learning')).body.topics).toEqual([id])
    expect((await asha.get('/api/topics/none')).status).toBe(404)
    expect((await asha.post(`/api/topics/${id}/check`).send({ choice: 9 })).status).toBe(400)
  })
})

describe('account management', () => {
  const admins = async () => { const boss = await signUp('Boss'); await promote(db, boss); return boss }
  test('roles, suspension, passwords and the log', async () => {
    const boss = await admins(), asha = await signUp('Asha')
    expect((await boss.patch(`/api/admin/users/${asha.id}`).send({ role: 'teacher' })).status).toBe(204)
    expect((await asha.get('/api/session')).body.user.role).toBe('teacher')
    await boss.patch(`/api/admin/users/${asha.id}`).send({ disabled: true })
    expect((await asha.get('/api/session')).body).toBe(null)
    expect((await request(server).post('/api/auth/login').send({ email: 'asha@example.com', password: 'password1' })).status).toBe(403)
    expect((await request(server).post('/api/auth/login').send({ email: 'asha@example.com', password: 'wrong' })).status).toBe(401)       // says nothing about the account
    await boss.patch(`/api/admin/users/${asha.id}`).send({ disabled: false })
    const { password } = (await boss.post(`/api/admin/users/${asha.id}/password`)).body
    expect((await request(server).post('/api/auth/login').send({ email: 'asha@example.com', password: 'password1' })).status).toBe(401)
    expect((await request(server).post('/api/auth/login').send({ email: 'asha@example.com', password })).status).toBe(200)
    const { log, days } = (await boss.get('/api/admin/activity')).body
    expect(log.map((l: { action: string }) => l.action)).toEqual(['Set a temporary password', 'Restored', 'Suspended', 'Changed role from student to teacher'])
    expect(JSON.stringify(log)).not.toContain(password); expect(days).toHaveLength(14)
  })
  test('an admin cannot lock themselves out, and search treats % as text', async () => {
    const boss = await admins(); await signUp('Asha')
    expect((await boss.patch(`/api/admin/users/${boss.id}`).send({ role: 'student' })).status).toBe(409)
    expect((await boss.get('/api/admin/users?q=ash')).body.users.map((u: { name: string }) => u.name)).toEqual(['Asha'])
    expect((await boss.get('/api/admin/users?q=%25')).body.total).toBe(0)
    expect(JSON.stringify((await boss.get('/api/admin/users')).body)).not.toMatch(/password|scrypt|hash/)
  })
  test('edited topics reach students, and the built-in text can come back', async () => {
    const boss = await admins(), asha = await signUp('Asha'), id = 'laws.friction'
    expect((await boss.put(`/api/admin/topics/${id}`).send({ goals: ['New goal'], text: ['New text.'], question: 'Which one?', options: ['a', 'b', 'c', 'd'], answer: 2, why: 'Because.' })).status).toBe(204)
    expect((await asha.get(`/api/topics/${id}`)).body.text).toEqual(['New text.'])
    await boss.delete(`/api/admin/topics/${id}`)
    expect((await asha.get(`/api/topics/${id}`)).body.text).toEqual(TOPIC_LESSONS.get(id)!.text)
  })
})
