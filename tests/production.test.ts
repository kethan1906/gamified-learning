/** Faults that would only show in production: hostile requests, a failing database, restarts and settings. */
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { connect, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { WebSocket } from 'ws'
import { createApp } from '../server/app'
import { Db } from '../server/db'
import { MIGRATIONS } from '../server/migrations'
import { Room, TIMING, type Finished } from '../server/realtime/room'
import { createRealtime, type Realtime } from '../server/realtime/server'
import type { ServerMessage } from '../shared/match'
import { freshDatabase } from './database'
import { promote } from './roles'

let db: Db, server: Server, realtime: Realtime, base: string, target: string, folder: string
beforeEach(async () => {
  folder = mkdtempSync(path.join(tmpdir(), 'jeeverse-'))
  target = process.env.TEST_DATABASE_URL ? await freshDatabase() : path.join(folder, 'test.db')
  await start()
})
const start = async () => {
  db = await Db.open(target)
  const app = createApp(db, { rateLimits: false, signOut: (id) => realtime.signOut(id) }), { auth, quizzes, rewards, people } = app.services
  realtime = createRealtime({ db, quizzes, rewards, findUser: auth.findUser, areFriends: people.areFriends })
  server = createServer(app); realtime.attach(server)
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}
const stop = async () => { realtime.close(); server.closeAllConnections(); await new Promise((ok) => server.close(ok)); await db.close() }
afterEach(async () => { await stop(); rmSync(folder, { recursive: true, force: true }) })

const account = { name: 'Asha', email: 'asha@example.com', password: 'password1' }
const signUp = async (body: object = account) => { const agent = request.agent(server); const res = await agent.post('/api/auth/register').send(body); expect(res.status).toBe(201); return { agent, cookie: res.headers['set-cookie'][0].split(';')[0] } }

describe('after a new version', () => {
  test('a file of the old version is missing with 404, while addresses of pages still open', async () => {
    const clientDir = path.join(folder, 'dist')
    mkdirSync(path.join(clientDir, 'assets'), { recursive: true }); writeFileSync(path.join(clientDir, 'index.html'), '<title>JEEVERSE</title>'); writeFileSync(path.join(clientDir, 'assets/new.js'), '1')
    const app = createApp(db, { rateLimits: false, clientDir })
    expect((await request(app).get('/assets/new.js')).status).toBe(200)
    expect((await request(app).get('/assets/old.js')).status).toBe(404)
    const page = await request(app).get('/leaderboard')
    expect([page.status, page.text]).toEqual([200, '<title>JEEVERSE</title>'])
  })
})

describe('limits', () => {
  test('each visitor behind the proxies has a limit of their own', async () => {
    const app = createApp(db, { addressHeader: 'cf-connecting-ip' })
    const login = async (from: string) => (await request(app).post('/api/auth/login').set('cf-connecting-ip', from).send({ email: 'nobody@example.com', password: 'wrong-password' })).status
    for (let i = 0; i < 10; i++) expect(await login('198.51.100.1')).toBe(401)
    expect(await login('198.51.100.1')).toBe(429)
    expect(await login('198.51.100.2')).toBe(401)
  })
})

describe('hostile requests', () => {
  test('malformed upgrade addresses are refused and the server stays up', async () => {
    const port = (server.address() as AddressInfo).port
    for (const address of ['//', '//[', 'http://[', '/%zz', '/ws/../x', '/other']) {
      const answer = await new Promise<string>((ok, no) => {
        const s = connect(port, '127.0.0.1', () => s.write(`GET ${address} HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`))
        let text = ''
        s.on('data', (d) => { text += String(d) }); s.on('close', () => ok(text)); s.on('error', no)
      })
      expect(answer, address).toMatch(/^HTTP\/1\.1 404/)
    }
    expect((await request(server).get('/api/health')).status).toBe(200)
  })

  test('every admin address refuses visitors, students and teachers', async () => {
    const { agent } = await signUp(), { agent: teacher } = await signUp({ ...account, email: 'rao@example.com', role: 'teacher' }); await promote(db, teacher, 'teacher')
    const routes = [...(readFileSync('server/admin.ts', 'utf8') + readFileSync('server/contentAdmin.ts', 'utf8')).matchAll(/api\.(get|post|put|patch|delete)\('([^']+)'/g)].map((m) => [m[1], `/api/admin${m[2].replace(/:\w+/g, '1')}`] as ['get', string])
    expect(routes.length).toBeGreaterThan(40)
    for (const [method, url] of routes) {
      expect((await request(server)[method](url)).status, `${method} ${url}`).toBe(401)
      expect((await agent[method](url)).status, `${method} ${url}`).toBe(403)
      expect((await teacher[method](url)).status, `${method} ${url}`).toBe(403)
    }
    expect((await request(server).post('/api/auth/register').send({ ...account, email: 'eve@example.com', role: 'admin' })).body.user.role).toBe('student')
    await agent.patch('/api/me').send({ role: 'admin', permissions: ['users'], email_verified: 1, rating: 9999, xp: 1e6 })
    expect((await agent.get('/api/session')).body.user).toMatchObject({ role: 'student', rating: 1000 })
  })

  test('a forged mission score stays private: no XP, coins, rating or place on the leaderboard', async () => {
    const { agent } = await signUp(), before = (await agent.get('/api/session')).body
    const run = { id: 'forged-0001', mission: 'vr1', score: 100, time: 0.1, day: '2027-01-05', at: '2027-01-05T10:00:00.000Z' }
    expect((await agent.post('/api/missions').send({ runs: [run], solved: [] })).status).toBe(200)
    const after = (await agent.get('/api/session')).body
    expect([after.stats.xp, after.user.rating, after.stats.badges]).toEqual([before.stats.xp, before.user.rating, before.stats.badges])
    expect((await agent.get('/api/leaderboard')).body).toEqual({ rows: [], you: null })
    expect((await agent.get('/api/dashboard')).body.coins).toBe(0)
  })

  test('bad bodies and unknown addresses get a clear 4xx, never a 500', async () => {
    const { agent } = await signUp()
    expect((await agent.post('/api/plays').set('Content-Type', 'application/json').send('{oops')).status).toBe(400)
    expect((await agent.post('/api/missions').send({ runs: 'x'.repeat(500_000) })).status).toBe(413)
    for (const url of ['/api/nothing', '/api/units/none', '/api/chapters/none']) expect((await agent.get(url)).status, url).toBe(404)
    for (const url of ['/api/plays', '/api/quizzes/none/attempts', '/api/attempts/abc/answers', '/api/plays/1e99/moves', '/api/reports', '/api/friends']) {
      const { status, body } = await agent.post(url).send({ a: 1 })
      expect(status, url).toBeGreaterThanOrEqual(400); expect(status, url).toBeLessThan(500); expect(typeof body.error, url).toBe('string')
    }
  })

  test('two sign-ups with one email at the same moment: one account, one clear refusal', async () => {
    const all = await Promise.all([1, 2, 3, 4].map(() => request(server).post('/api/auth/register').send(account)))
    expect(all.map((r) => r.status).sort()).toEqual([201, 409, 409, 409])
  })

  test('too many wrong passwords are slowed down', async () => {
    const limited = createApp(db)
    let last = 0
    for (let i = 0; i < 21; i++) last = (await request(limited).post('/api/auth/login').send({ email: 'a@example.com', password: 'wrong' })).status
    expect(last).toBe(429)
  })

  test('signing out closes the match line as well', async () => {
    const { agent, cookie } = await signUp(), socket = new WebSocket(`${base.replace('http', 'ws')}/ws`, { headers: { cookie } })
    await new Promise((ok) => socket.once('open', ok))
    const closed = new Promise<number>((ok) => socket.once('close', ok))
    expect((await agent.post('/api/auth/logout')).status).toBe(204)
    expect(await closed).toBe(4003)
  })
})

describe('when the database fails', () => {
  test('a match that cannot start says so and can be started again', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {}), sent: ServerMessage[] = []
    const person = (id: number) => ({ id, name: `P${id}`, avatar: 'sun:none', rating: 1000 })
    let works = false
    const room = new Room('ABCDE', 'arena', 'jee', 'JEE mix', false, false, false, person(1), {
      send: (_id, m) => { sent.push(m) }, closed: () => {}, finished: async () => new Map(),
      questions: async (_s, n) => { if (!works) throw new Error('no database'); return Array.from({ length: n }, () => ({ options: ['a', 'b', 'c', 'd'], answer: 0 })) as never },
    }, TIMING, Date.now)
    room.add(person(2))
    await room.begin()
    expect(sent.at(-1)).toMatchObject({ t: 'error', message: expect.stringMatching(/could not start/) })
    works = true
    await room.begin()
    expect(room.playing).toBe(true)
    quiet.mockRestore()
  })

  test.runIf(process.env.TEST_DATABASE_URL)('a line that drops inside a transaction fails that request only', async () => {
    await expect(db.transaction(async () => {
      await db.get('SELECT pg_terminate_backend(pg_backend_pid())')
      await db.get('SELECT 1 AS n')
    })).rejects.toThrow()
    expect(await db.get('SELECT 1 AS n')).toEqual({ n: 1 })
  })

  test('/ready reports the database; /health does not depend on it', async () => {
    expect((await request(server).get('/api/ready')).body).toEqual({ database: process.env.TEST_DATABASE_URL ? 'postgres' : 'sqlite', works: true })
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {}), app = createApp({ kind: 'postgres', get: async () => { throw new Error('gone') } } as unknown as Db)
    expect((await request(app).get('/api/ready')).status).toBe(503)
    expect((await request(app).get('/api/health')).status).toBe(200)
    quiet.mockRestore()
  })
})

describe('leaving a ranked match', () => {
  const play = (leave: (room: Room) => void) => {
    let clock = 0, result: Finished | undefined
    const person = (id: number) => ({ id, name: `P${id}`, avatar: 'sun:none', rating: 1000 })
    const room = new Room('ABCDE', 'duel', 'heart', 'Heart', true, false, false, person(1), { send: () => {}, closed: () => {}, questions: async () => [], finished: async (r) => { result = r; return new Map() } }, { countdown: 10, question: 10, reveal: 10, level: 10, between: 10, grace: 1e6 }, () => clock)
    room.add(person(2)); void room.begin()
    clock += 11; room.tick(0.05)          // the first round has started
    leave(room)
    for (let i = 0; i < 20 && !result; i++) { clock += 11; room.tick(0.05) }
    return result!.table.map((p) => [p.id, p.place])
  }
  test('counts as a loss, whatever the score was', () => { expect(play((r) => r.leave(1))).toEqual([[2, 1], [1, 2]]) })
  test('when both leave, the first to go comes last', () => { expect(play((r) => { r.leave(2); r.leave(1) })).toEqual([[1, 1], [2, 2]]) })
})

describe('restarts and settings', () => {
  test('accounts, sessions, XP, saves and match records survive a restart', async () => {
    const { agent, cookie } = await signUp()
    await agent.post('/api/missions').send({ runs: [{ id: 'run-000001', mission: 'vr1', score: 88, time: 30, day: '2027-01-05', at: '2027-01-05T10:00:00.000Z' }], solved: [] })
    const { id } = (await agent.get('/api/session')).body.user
    await db.run("INSERT INTO xp_events (user_id, reward, source, xp, day, at) VALUES (?, 'k', 'play', 70, '2027-01-05', '2027-01-05T10:00:00.000Z')", id)
    const match = await db.insert("INSERT INTO matches (mode, subject, ranked, classroom_host, finished_at) VALUES ('duel', 'Heart', 1, NULL, '2027-01-05T10:00:00.000Z')")
    await db.run('INSERT INTO match_players (match_id, user_id, score, place, team, rating_change) VALUES (?, ?, 90, 1, NULL, 16)', match, id)
    await stop(); await start()
    const again = await request(server).get('/api/session').set('Cookie', cookie)
    expect(again.body.user.id).toBe(id); expect(again.body.stats.xp).toBe(70)
    expect((await request(server).post('/api/auth/login').send(account)).status).toBe(200)
    expect((await request(server).get('/api/missions').set('Cookie', cookie)).body.runs).toHaveLength(1)
    expect((await request(server).get('/api/leaderboard').set('Cookie', cookie)).body.you.xp).toBe(70)
    expect(await db.get('SELECT COUNT(*) AS n FROM match_players WHERE user_id = ?', id)).toEqual({ n: 1 })
  })

  test('a database of the version before is upgraded without losing a row', async () => {
    const fresh = process.env.TEST_DATABASE_URL ? await freshDatabase() : path.join(folder, 'old.db'), all = MIGRATIONS.splice(2)
    let old: Db
    try { old = await Db.open(fresh) } finally { MIGRATIONS.push(...all) }
    const id = await old.insert("INSERT INTO users (name, email, password_hash, created_at) VALUES ('Old', 'old@example.com', 'x', '2026-12-28')"), match = await old.insert("INSERT INTO matches (mode, subject, ranked, classroom_host, finished_at) VALUES ('duel', 'Heart Voyage', 0, 1, '2026-12-28')")
    await old.run('INSERT INTO match_players (match_id, user_id, score, place, team, rating_change) VALUES (?, ?, 109, 1, NULL, 0)', match, id)
    await old.close()
    const now = await Db.open(fresh)
    expect(await now.get('SELECT name, disabled, class_level FROM users WHERE id = ?', id)).toEqual({ name: 'Old', disabled: 0, class_level: null })
    expect(await now.get('SELECT m.subject, m.classroom_id, p.score FROM matches m JOIN match_players p ON p.match_id = m.id')).toEqual({ subject: 'Heart Voyage', classroom_id: null, score: 109 })
    expect(await now.get('SELECT MAX(version) AS v FROM schema_version')).toEqual({ v: MIGRATIONS.length })
    await now.close()
  })

  test('on Render the server will not start on storage that is wiped at every restart', async () => {
    const env = { ...process.env, RENDER: 'true', PORT: '0', DATABASE_URL: '', DATABASE_PATH: '' }
    const child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], { env }); let text = ''
    child.stderr.on('data', (d) => { text += String(d) })
    expect(await new Promise((ok) => child.on('exit', ok))).toBe(1)
    expect(text).toMatch(/DATABASE_URL is not set/)
  }, 20_000)

})
