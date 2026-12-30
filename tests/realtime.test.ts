/** Real sockets against a real server: two or more signed-in clients in the same match. */
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { WebSocket } from 'ws'
import { createApp } from '../server/app'
import { Db } from '../server/db'
import type { Timing } from '../server/realtime/room'
import { createRealtime, ratingChanges, type Realtime } from '../server/realtime/server'
import { gameById, seededLevel } from '../shared/games'
import { ARENA, PADS, padAt, walk, type ClientMessage, type RoomInfo, type ServerMessage } from '../shared/match'
import { freshDatabase } from './database'

type Kind = ServerMessage['t']
type Of<K extends Kind> = Extract<ServerMessage, { t: K }>
class Client {
  readonly log: ServerMessage[] = []
  private constructor(readonly socket: WebSocket, readonly cookie: string, readonly name: string) { socket.on('message', (raw) => this.log.push(JSON.parse(String(raw)))) }
  static async open(base: string, cookie: string, name: string) {
    const socket = new WebSocket(`${base.replace('http', 'ws')}/ws`, { headers: { cookie } }), client = new Client(socket, cookie, name)
    await new Promise((ok, no) => { socket.once('open', ok); socket.once('error', no) })
    return client
  }
  send(m: ClientMessage | object) { this.socket.send(JSON.stringify(m)) }
  async wait<K extends Kind>(t: K, check: (m: Of<K>) => boolean = () => true, ms = 6000): Promise<Of<K>> {
    const end = Date.now() + ms
    for (;;) {
      const hit = this.log.findLast((m) => m.t === t && check(m as Of<K>))
      if (hit) return hit as Of<K>
      if (Date.now() > end) throw new Error(`${this.name} waited for ${t}. Last: ${JSON.stringify(this.log.slice(-4))}`)
      await new Promise((r) => setTimeout(r, 8))
    }
  }
  room(check: (r: RoomInfo) => boolean) { return this.wait('room', (m) => check(m.room)).then((m) => m.room) }
}

const FAST: Timing = { countdown: 60, question: 2600, reveal: 60, level: 2500, between: 60, grace: 500 }
let db: Db, server: Server, realtime: Realtime, base: string, clients: Client[]
beforeEach(async () => {
  db = await Db.open(await freshDatabase())
  const app = createApp(db, { rateLimits: false }), { auth, quizzes, rewards, people } = app.services
  realtime = createRealtime({ db, quizzes, rewards, findUser: auth.findUser, areFriends: people.areFriends, timing: FAST })
  server = createServer(app); realtime.attach(server); clients = []
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterEach(async () => { realtime.close(); server.closeAllConnections(); await new Promise((ok) => server.close(ok)); await db.close() })

const signUp = async (name: string, role = 'student') => {
  const res = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email: `${name}@example.com`, password: 'password1', role }) })
  const { user } = await res.json() as { user: { id: number } }; if (role !== 'student') await db.run('UPDATE users SET role = ? WHERE id = ?', role, user.id)
  return { cookie: res.headers.get('set-cookie')!.split(';')[0], user }
}
const player = async (name: string, role?: string) => { const { cookie } = await signUp(name, role), c = await Client.open(base, cookie, name); clients.push(c); return c }
const get = async (c: Client, path: string) => (await fetch(`${base}/api${path}`, { headers: { cookie: c.cookie } })).json()
const together = async (host: object, ...names: string[]) => {
  const list = await Promise.all(names.map((n) => player(n)))
  list[0].send({ t: 'create', teams: false, classroom: false, ...host })
  const { code } = await list[0].room(() => true)
  for (const c of list.slice(1)) { c.send({ t: 'join', code }); await c.room((r) => r.players.length > 1) }
  await list[0].room((r) => r.players.length === names.length)
  return { list, code }
}
/** Steer towards a pad with the same message a browser sends. */
const goTo = async (c: Client, you: number, pad: number) => {
  for (let i = 0; i < 150; i++) {
    const me = (await c.wait('at', (m) => m.list.some(([id]) => id === you))).list.find(([id]) => id === you)!, dx = PADS[pad][0] - me[1], dz = PADS[pad][1] - me[2], d = Math.hypot(dx, dz)
    if (d < 1.5) break
    c.send({ t: 'walk', dx: dx / d, dz: dz / d })
    await new Promise((r) => setTimeout(r, 40))
  }
  c.send({ t: 'walk', dx: 0, dz: 0 })
}

describe('the arena rules', () => {
  test('nobody walks faster than the limit or leaves the ground', () => {
    expect(Math.hypot(...Object.values(walk({ x: 0, z: 0 }, 1, 1, 1)))).toBeCloseTo(ARENA.speed, 6)
    let p = { x: 0, z: 0 }
    for (let i = 0; i < 500; i++) p = walk(p, 1, 0.3, 0.05)
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(ARENA.radius, 6)
    PADS.forEach(([x, z], i) => expect(padAt(x, z)).toBe(i))
    expect(padAt(0, 0)).toBe(-1)
  })
  test('ratings: an upset moves more points than an expected win, and nothing is created', () => {
    const r = new Map([[1, 1000], [2, 1400]]), upset = ratingChanges([{ id: 1, place: 1 }, { id: 2, place: 2 }], r), normal = ratingChanges([{ id: 1, place: 2 }, { id: 2, place: 1 }], r)
    expect(upset.get(1)).toBeGreaterThan(25); expect(normal.get(2)).toBeLessThan(6)
    expect(upset.get(1)! + upset.get(2)!).toBe(0)
  })
})

describe('multiplayer', () => {
  test('strangers without a session, and pages on other sites, are refused', async () => {
    const refused = (headers: object) => new Promise<string>((ok) => { const s = new WebSocket(`${base.replace('http', 'ws')}/ws`, { headers: headers as Record<string, string> }); s.on('error', (e) => ok(e.message)); s.on('open', () => ok('open')) })
    expect(await refused({})).toContain('401')
    const { cookie } = await signUp('Asha')
    expect(await refused({ cookie, origin: 'https://evil.example' })).toContain('403')
  })

  test('two players see each other move, answer by running, and the server scores them', async () => {
    const { list: [asha, ben] } = await together({ mode: 'arena', subject: 'physics' }, 'Asha', 'Ben')
    const { you: a } = await asha.wait('hello'), { you: b } = await ben.wait('hello')
    asha.send({ t: 'walk', dx: 1, dz: 0 })
    const far = await ben.wait('at', (m) => m.list.some(([id, x]) => id === a && x > 7))      // Ben sees Asha move
    expect(far.list).toHaveLength(2)
    asha.send({ t: 'walk', dx: 0, dz: 0 })
    ben.send({ t: 'start' })
    expect((await ben.wait('error')).message).toMatch(/Only the host/)
    asha.send({ t: 'start' })
    const q = await asha.wait('question', (m) => m.round === 0)
    expect((await ben.wait('question', (m) => m.round === 0)).prompt).toBe(q.prompt)
    expect(JSON.stringify(q)).not.toMatch(/answer|explanation/)
    await Promise.all([goTo(asha, a, 0), goTo(ben, b, 1)])
    const r = await asha.wait('reveal', (m) => m.round === 0)
    expect(new Map(r.picks)).toEqual(new Map([[a, 0], [b, 1]]))
    const gain = new Map(r.gained)
    expect(gain.get(a)! >= 100).toBe(r.answer === 0); expect(gain.get(b)! >= 100).toBe(r.answer === 1)
  }, 20_000)

  test('a duel gives both the same level, judges moves on the server, and saves the result', async () => {
    const { list: [asha, ben] } = await together({ mode: 'duel', subject: 'circuit' }, 'Asha', 'Ben')
    asha.send({ t: 'start' })
    for (let round = 0; round < 3; round++) {
      const l = await asha.wait('level', (m) => m.round === round), same = await ben.wait('level', (m) => m.round === round)
      expect(same.seed).toBe(l.seed)
      const level = seededLevel(gameById.get('circuit')!, l.seed, l.difficulty)
      asha.send({ t: 'move', move: [99, 99, 99] })
      expect((await asha.wait('error')).message).toMatch(/not possible/)
      asha.send({ t: 'move', move: level.solution, score: 1e9 })
      const v = await asha.wait('verdict', (m) => m.round === round)
      expect(v).toMatchObject({ done: true, score: 100, tries: 1 })
      expect(v.verdict.lines).toEqual([])
      await ben.wait('others', (m) => m.list.some(([, , done]) => done))
      const bad = level.solution.map((x) => (x + 1) % 8)
      for (let i = 1; i <= 3; i++) { ben.send({ t: 'move', move: bad }); if ((await ben.wait('verdict', (m) => m.round === round && m.tries === i)).done) break }
      expect((await ben.wait('solution', (m) => m.round === round)).lines.length).toBeGreaterThan(1)
    }
    const { table } = await ben.wait('over')
    expect(table.map((p) => [p.name, p.place])).toEqual([['Asha', 1], ['Ben', 2]])
    expect(table[0].score).toBeGreaterThanOrEqual(300); expect(table[0].score).toBeLessThanOrEqual(330)
    expect(table[0].xp).toBe(46); expect(table[0].ratingChange).toBe(0)
    expect((await get(asha, '/matches'))[0]).toMatchObject({ mode: 'duel', place: 1, ranked: false, players: [{ name: 'Asha' }, { name: 'Ben' }] })
    expect((await get(asha, '/session')).stats.badges.map((x: { id: string }) => x.id)).toContain('rival')
  }, 20_000)

  test('quick match pairs two players, and a ranked result moves the ratings', async () => {
    const [asha, ben] = [await player('Asha'), await player('Ben')]
    asha.send({ t: 'quick', mode: 'duel', subject: 'arc' })
    await asha.wait('waiting')
    ben.send({ t: 'quick', mode: 'duel', subject: 'arc' })
    const room = await ben.room((r) => r.players.length === 2)
    expect(room.ranked).toBe(true)
    for (let round = 0; round < 3; round++) {
      const l = await asha.wait('level', (m) => m.round === round)
      asha.send({ t: 'move', move: seededLevel(gameById.get('arc')!, l.seed, l.difficulty).solution })
      await asha.wait('verdict', (m) => m.round === round)
    }
    const { table } = await asha.wait('over', () => true, 12_000)
    expect(table.map((p) => p.ratingChange)).toEqual([16, -16])
    expect((await get(ben, '/session')).user.rating).toBe(984)
  }, 25_000)

  test('a dropped player comes back to the same match with the clock still running', async () => {
    const { list: [asha, ben] } = await together({ mode: 'duel', subject: 'orbit' }, 'Asha', 'Ben')
    asha.send({ t: 'start' })
    const l = await ben.wait('level')
    ben.socket.terminate()
    await asha.room((r) => r.players.some((p) => p.name === 'Ben' && !p.online))
    const again = await Client.open(base, ben.cookie, 'Ben')
    expect((await again.wait('level')).seed).toBe(l.seed)
    await asha.room((r) => r.players.every((p) => p.online))
    again.send({ t: 'move', move: seededLevel(gameById.get('orbit')!, l.seed, l.difficulty).solution })
    expect(await again.wait('verdict')).toMatchObject({ done: true })
  }, 15_000)

  test('a player who does not return loses the place, and the host passes on', async () => {
    const { list: [asha, ben] } = await together({ mode: 'duel', subject: 'lens' }, 'Asha', 'Ben')
    asha.socket.terminate()
    const r = await ben.room((x) => x.players.length === 1)
    expect(r.players[0]).toMatchObject({ name: 'Ben', host: true })
  })

  test('teams: both sides need a player, and the average decides', async () => {
    const { list: [asha, ben, cy] } = await together({ mode: 'duel', subject: 'gene', teams: true }, 'Asha', 'Ben', 'Cy')
    const room = await asha.room((r) => r.players.length === 3)
    expect(room.players.map((p) => p.team)).toEqual([0, 1, 0])
    for (const c of [ben]) c.send({ t: 'team', team: 0 })
    await asha.room((r) => r.players.every((p) => p.team === 0))
    asha.send({ t: 'start' })
    expect((await asha.wait('error')).message).toMatch(/Both teams/)
    ben.send({ t: 'team', team: 1 })
    await asha.room((r) => r.players[1].team === 1)
    asha.send({ t: 'start' })
    for (let round = 0; round < 3; round++) {
      const l = await asha.wait('level', (m) => m.round === round), move = seededLevel(gameById.get('gene')!, l.seed, l.difficulty).solution
      for (const c of [asha, cy]) c.send({ t: 'move', move })
      await cy.wait('verdict', (m) => m.round === round)
    }
    const over = await cy.wait('over', () => true, 12_000)
    expect(over.teams![0]).toBeGreaterThan(over.teams![1])
    expect(over.table.filter((p) => p.team === 0).every((p) => p.place === 1)).toBe(true)
    expect(over.table[0].score).toBeGreaterThan(330)      // the bonus for a whole team that is right
  }, 25_000)

  test('classroom: only a teacher opens it, does not play, and sees the results later', async () => {
    const s = await player('Sam')
    s.send({ t: 'create', mode: 'duel', subject: 'heart', teams: false, classroom: true })
    expect((await s.wait('error')).message).toMatch(/Only teacher/)
    const teacher = await player('Rao', 'teacher')
    teacher.send({ t: 'create', mode: 'duel', subject: 'heart', teams: false, classroom: true })
    const { code } = await teacher.room(() => true)
    s.send({ t: 'join', code }); await teacher.room((r) => r.players.length === 2)
    teacher.send({ t: 'start' })
    for (let round = 0; round < 3; round++) {
      const l = await s.wait('level', (m) => m.round === round)
      s.send({ t: 'move', move: seededLevel(gameById.get('heart')!, l.seed, l.difficulty).solution })
      await teacher.wait('others', (m) => m.list.length === 1)
    }
    expect((await teacher.wait('over', () => true, 12_000)).table.map((p) => p.name)).toEqual(['Sam'])
    expect((await get(teacher, '/classes'))[0].players[0]).toMatchObject({ name: 'Sam', place: 1 })
  }, 20_000)

  test('friends can be invited; strangers cannot', async () => {
    const { list: [asha] } = await together({ mode: 'arena', subject: 'jee' }, 'Asha', 'Ben'), cy = await player('Cy')
    const code = (await get(cy, '/friends')).code, id = (await cy.wait('hello')).you
    asha.send({ t: 'invite', friend: id })
    await fetch(`${base}/api/friends`, { method: 'POST', headers: { cookie: asha.cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) })
    const { incoming } = await get(cy, '/friends')
    expect(cy.log.some((m) => m.t === 'invited')).toBe(false)
    await fetch(`${base}/api/friends/${incoming[0].id}/accept`, { method: 'POST', headers: { cookie: cy.cookie } })
    asha.send({ t: 'invite', friend: id })
    const inv = await cy.wait('invited')
    cy.send({ t: 'join', code: inv.code })
    expect((await cy.room((r) => r.players.length === 3)).code).toBe(inv.code)
  })

  test('rubbish and floods do not bring the server down', async () => {
    const asha = await player('Asha')
    for (const x of ['{', '[]', '{"t":"walk","dx":9e9,"dz":0}', '{"t":"create","mode":"x"}', 'null']) asha.socket.send(x)
    asha.send({ t: 'join', code: 'ZZZZZ' })
    expect((await asha.wait('error')).message).toMatch(/No room/)
    for (let i = 0; i < 400; i++) asha.send({ t: 'ping', at: i })
    await new Promise((r) => setTimeout(r, 200))
    expect(asha.log.filter((m) => m.t === 'pong').length).toBeLessThan(120)
    expect((await fetch(`${base}/api/health`)).status).toBe(200)
  })
})
