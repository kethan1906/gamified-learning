/** DropZone: the physics against textbook values, every level won by an autopilot, and results that cannot be forged. */
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import request from 'supertest'
import { describe, expect, test } from 'vitest'
import { WebSocket } from 'ws'
import { createApp } from '../server/app'
import { Db } from '../server/db'
import { createRealtime } from '../server/realtime/server'
import { footing, height } from '../shared/dropzone/island'
import { fly } from '../shared/dropzone/pilot'
import { aimAngle, begin, BRACE, DT, FIRE, FOAM, G, JUMP, MASS, pack, replay, REST, step, zoneAt, type Input, type Mission } from '../shared/dropzone/sim'
import { gameById, legalMove, seededLevel, type Level } from '../shared/games'
import { dropzone, result, TIERS } from '../shared/games/dropzone'
import type { ServerMessage } from '../shared/match'
import { rng } from '../shared/random'
import { freshDatabase } from './database'

const q = { text: '', options: ['a', 'b'], answer: 0, why: '' }, high: Mission = { seconds: 300, plane: { x: 0, z: 0, y: 3000, dx: 0, dz: -1, speed: 0.001, seconds: 1 }, wind: [{ below: 9999, x: 6, z: 0 }], land: { x: 0, z: 0, full: 10, zero: 50 }, question: q }
const run = (m: Mission, seconds: number, input: (t: number) => Partial<Input>, s = begin(m)) => { for (let k = 0; k < seconds / DT && !s.done; k++) step(m, s, { ...REST, ...input(s.t) }); return s }
const jumpAt = (t: number) => (t > 0.1 && t < 0.2 ? JUMP : 0)
const won = (l: Level<Mission>) => { const { log } = fly(l.data); return [l.data.question.answer, ...pack(log)] }

describe('physics', () => {
  test('free fall starts with 9.8 m/s² and settles at 50 m/s', () => {
    const calm = { ...high, wind: [{ below: 9999, x: 0, z: 0 }] }
    expect(-run(calm, 1.2, (t) => ({ buttons: jumpAt(t) })).vy).toBeCloseTo(10, 0)
    const s = run(calm, 20, (t) => ({ buttons: jumpAt(t) })); expect(-s.vy).toBeGreaterThan(48.5); expect(-s.vy).toBeLessThanOrEqual(50.05)
    expect(-run(calm, 20, (t) => ({ buttons: jumpAt(t) || BRACE })).vy).toBeGreaterThan(62)       // less area, more speed
  })
  test('the canopy slows a fall to 7 m/s, and the wind carries whoever hangs in it', () => {
    const s = run(high, 30, (t) => ({ buttons: jumpAt(t) || (t > 10 && t < 10.1 ? JUMP : 0) }))
    expect(-s.vy).toBeCloseTo(7, 1); expect(s.vx).toBeCloseTo(6, 1)
    const against = run(high, 30, (t) => ({ mx: -8, buttons: jumpAt(t) || (t > 10 && t < 10.1 ? JUMP : 0) })); expect(against.vx).toBeCloseTo(-4, 1)       // 10 m/s of its own, 6 back
  })
  test('without a parachute the landing is hard', () => { const s = run({ ...high, plane: { ...high.plane!, y: 300 } }, 40, (t) => ({ buttons: jumpAt(t) })); expect(s.phase).toBe('out'); expect(s.landing!.speed).toBeGreaterThan(40) })
  test('recoil conserves momentum, and ice does not stop it while grass does', () => {
    const on = (x: number, z: number): Mission => ({ seconds: 60, stand: { x, z, yaw: 90 }, wind: high.wind, heavy: true, ammo: 5, targets: [{ x: 0, y: 500, z: 0, r: 1 }], question: q }), shot = (m: Mission, t: number) => run(m, t, (now) => ({ yaw: 360, buttons: now < 0.05 ? FIRE : 0 }))
    const ice = shot(on(165, -115), DT); expect(ice.vx).toBeCloseTo(-FOAM[1].mass * FOAM[1].speed / MASS, 5); expect(ice.vx * MASS + ice.balls[0].vx * FOAM[1].mass).toBeCloseTo(0, 5)
    expect(165 - shot(on(165, -115), 2).x).toBeGreaterThan(3.5); expect(-150 - shot(on(-150, 95), 2).x).toBeLessThan(0.4)
  })
  test('the aiming angle carries a ball to its target', () => { for (const [far, up] of [[40, 0], [80, 5], [150, -3]]) { const a = aimAngle(45, far, up)! * Math.PI / 180, t = far / (45 * Math.cos(a)); expect(45 * Math.sin(a) * t - G * t * t / 2).toBeCloseTo(up, 6) } expect(aimAngle(45, 300, 0)).toBe(null) })
  test('the zone moves evenly between its marks', () => expect(zoneAt({ ...high, zone: [{ t: 0, x: 0, z: 0, r: 100 }, { t: 10, x: 20, z: 0, r: 50 }] }, 5)).toMatchObject({ x: 10, r: 75 }))
  test('people stand on roofs, and the island ends in the sea', () => { expect(footing(120, 70, 99).ground).toBe('roof'); expect(footing(120, 70, 5).ground).not.toBe('roof'); for (let a = 0; a < 6.28; a += 0.2) expect(height(Math.cos(a) * 415, Math.sin(a) * 415)).toBeLessThan(-8) })
})

describe('levels', () => {
  test('twelve levels in four tiers', () => { expect(dropzone.levels).toHaveLength(12); expect(TIERS.map((t) => t.from)).toEqual([0, 3, 6, 9]) })
  test.each(dropzone.levels.map((l) => [l.title, l] as const))('%s can be won', (_t, l) => {
    const r = result(l.data, won(l)); expect(r.solved, r.parts.map((p) => p.text).join('; ')).toBe(true); expect(r.score).toBeGreaterThanOrEqual(80); expect(r.lines.length).toBeGreaterThan(1)
    expect(new Set(l.data.question.options).size).toBe(4); expect(l.data.question.why.length).toBeGreaterThan(20)
    expect(result(l.data, [l.data.question.answer]).solved).toBe(false)       // knowing the answer alone is not enough
  })
  test('random rounds for matches are the same for everybody, and can be won', () => {
    const wins = [1, 2, 3].map((d) => { let n = 0; for (let k = 0; k < 12; k++) { const l = dropzone.make(rng(`t${k}`), d as 1 | 2 | 3); expect(l.data).toEqual(dropzone.make(rng(`t${k}`), d as 1 | 2 | 3).data); expect(new Set(l.data.question.options).size).toBe(l.data.question.options.length); expect(l.data.question.answer).toBeGreaterThanOrEqual(0); n += Number(result(l.data, won(l)).solved) } return n })
    expect(wins[0]).toBe(12); expect(wins[1]).toBe(12); expect(wins[2]).toBeGreaterThanOrEqual(8)
  })
  test('a replay ends exactly where the round ended', () => { const m = dropzone.levels[11].data, { state, log } = fly(m); expect(replay(m, pack(log))).toEqual(state) })
  test('impossible logs are refused', () => {
    const g = gameById.get('dropzone')!, l = dropzone.levels[0] as Level<unknown>, fine = won(dropzone.levels[0])
    expect(legalMove(g, l, fine)).toBe(true)
    for (const bad of [[], [9, ...fine.slice(1)], [0, 1, 99, 0, 0, 0, 0], [0, 1, 0, 0, 0, 0], [0, 1e9, 0, 0, 0, 0, 0], [0, -5, 0, 0, 0, 0, 0], [0, 1.5, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0, 999, 0], [0, 1, 0, 0, 0, 0, 16]]) expect(legalMove(g, l, bad), String(bad)).toBe(false)
  })
})

describe('on the server', () => {
  test('a win is replayed, paid once and kept', async () => {
    const db = await Db.open(await freshDatabase()), agent = request.agent(createApp(db, { rateLimits: false }))
    await agent.post('/api/auth/register').send({ name: 'Asha', email: 'a@x.com', password: 'password1' })
    const go = async (move: number[]) => { const { id } = (await agent.post('/api/plays').send({ game: 'dropzone', level: 'drop-12' })).body; return agent.post(`/api/plays/${id}/moves`).send({ move }) }
    const lost = await go([1]); expect(lost.body).toMatchObject({ verdict: { solved: false, score: 0 }, xp: 0 })
    const first = await go(won(dropzone.levels[11])); expect(first.body.verdict.solved).toBe(true); expect(first.body.xp).toBeGreaterThan(40)
    expect((await go(won(dropzone.levels[11]))).body.xp).toBe(0)
    expect((await go([1, 5, 9, 9, 0, 0, 0])).status).toBe(400)
    expect((await agent.get('/api/learning')).body.games.find((g: { game: string }) => g.game === 'dropzone').levels['drop-12'].solved).toBe(true)
    await db.close()
  })

  test('three rounds between two players', async () => {
    let server: Server | null = null
    const db = await Db.open(await freshDatabase()), app = createApp(db, { rateLimits: false }), { auth, quizzes, rewards, people } = app.services
    const live = createRealtime({ db, quizzes, rewards, findUser: auth.findUser, areFriends: people.areFriends, timing: { countdown: 30, question: 100, reveal: 30, level: 6000, between: 30, grace: 500 } })
    server = createServer(app); live.attach(server); await new Promise<void>((ok) => server!.listen(0, '127.0.0.1', ok))
    const join = async (name: string) => {
      const res = await request(server!).post('/api/auth/register').send({ name, email: `${name}@x.com`, password: 'password1' }), log: ServerMessage[] = [], s = new WebSocket(`ws://127.0.0.1:${(server!.address() as AddressInfo).port}/ws`, { headers: { cookie: res.headers['set-cookie'][0].split(';')[0] } }); s.on('message', (m) => log.push(JSON.parse(String(m)))); await new Promise((ok) => s.once('open', ok))
      return { log, send: (m: object) => s.send(JSON.stringify(m)), wait: async <T>(find: () => T | undefined) => { const end = Date.now() + 9000; for (;;) { const x = find(); if (x) return x; if (Date.now() > end) throw new Error(JSON.stringify(log.slice(-2)).slice(0, 400)); await new Promise((r) => setTimeout(r, 8)) } } }
    }
    const a = await join('Asha'), b = await join('Ben'); a.send({ t: 'create', mode: 'duel', subject: 'dropzone', teams: false, classroom: false })
    const room = (await a.wait(() => a.log.find((m) => m.t === 'room'))) as Extract<ServerMessage, { t: 'room' }>; b.send({ t: 'join', code: room.room.code }); await a.wait(() => a.log.find((m) => m.t === 'room' && m.room.players.length === 2)); a.send({ t: 'start' })
    for (let r = 0; r < 3; r++) { const l = (await a.wait(() => a.log.find((m) => m.t === 'level' && m.round === r))) as Extract<ServerMessage, { t: 'level' }>, level = seededLevel(gameById.get('dropzone')!, l.seed, l.difficulty) as Level<Mission>; await b.wait(() => b.log.find((m) => m.t === 'level' && m.round === r)); a.send({ t: 'move', move: won(level) }); b.send({ t: 'move', move: [level.data.question.answer, 30, 0, 0, 0, 0, 0] }) }
    const over = (await a.wait(() => a.log.find((m) => m.t === 'over'))) as Extract<ServerMessage, { t: 'over' }>
    expect(over.table.map((p) => p.name)).toEqual(['Asha', 'Ben']); expect(over.table[0].score).toBeGreaterThan(230); expect(over.table[1].score).toBeLessThan(180)
    live.close(); server.closeAllConnections(); await new Promise((ok) => server!.close(ok)); await db.close()
  }, 40_000)
})
