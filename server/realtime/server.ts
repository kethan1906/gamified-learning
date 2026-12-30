/**
 * The match server: sockets, sign-in, matchmaking and rooms.
 *
 * It uses `ws` and keeps rooms in memory, because JEEVERSE runs as one process. To run several, put a router in front that
 * sends every player of a room to the same process, and move the queue and the code directory to Redis. Room itself does
 * not change: it only talks to the hooks below. Colyseus was considered. It would add a second protocol, client library and
 * sign-in for what is about 200 lines here.
 */
import type { IncomingMessage, Server } from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'
import { z } from 'zod'
import { LOG_MAX } from '../../shared/dropzone/sim'
import { gameHidden } from '../../shared/content'
import { gameById } from '../../shared/games'
import { ARENA, MODES, type ClientMessage, type Mode, type ServerMessage } from '../../shared/match'
import { SUBJECT_NAMES, unitById, UNITS, type SubjectId } from '../../shared/syllabus'
import { friendCode, type UserRow } from '../auth'
import { draw } from '../content/bank'
import type { Classrooms } from '../classrooms'
import type { Db } from '../db'
import { localDay } from '../days'
import type { QuizService } from '../quizService'
import type { Rewards } from '../rewards'
import { Room, TIMING, type Finished, type Person, type Timing } from './room'

const unit = z.number().min(-1).max(1)
const mode = z.enum(['arena', 'duel'])
const subject = z.string().max(40)
const incoming = z.discriminatedUnion('t', [
  z.object({ t: z.literal('create'), mode, subject, teams: z.boolean(), classroom: z.boolean(), classId: z.int().positive().nullish() }), z.object({ t: z.literal('join'), code: z.string().max(12) }),
  z.object({ t: z.literal('quick'), mode, subject }), z.object({ t: z.literal('cancel') }), z.object({ t: z.literal('ready'), on: z.boolean() }), z.object({ t: z.literal('team'), team: z.union([z.literal(0), z.literal(1)]) }),
  z.object({ t: z.literal('start') }), z.object({ t: z.literal('leave') }), z.object({ t: z.literal('again') }), z.object({ t: z.literal('walk'), dx: unit, dz: unit }),
  z.object({ t: z.literal('move'), move: z.array(z.number()).max(LOG_MAX + 1) }), z.object({ t: z.literal('invite'), friend: z.int() }), z.object({ t: z.literal('ping'), at: z.number() }),
])

/** Elo against everybody else in the match at once. */
export const ratingChanges = (table: { id: number; place: number }[], rating: Map<number, number>) => new Map(table.map((p) => {
  const others = table.filter((q) => q.id !== p.id)
  const expected = others.reduce((s, q) => s + 1 / (1 + 10 ** ((rating.get(q.id)! - rating.get(p.id)!) / 400)), 0), scored = others.reduce((s, q) => s + (p.place < q.place ? 1 : p.place === q.place ? 0.5 : 0), 0)
  return [p.id, others.length ? Math.round(32 * (scored - expected) / others.length) : 0]
}))

export interface RealtimeDeps {
  db: Db; quizzes: QuizService; rewards: Rewards; findUser: (req: IncomingMessage) => Promise<UserRow | undefined>
  areFriends: (a: number, b: number) => Promise<boolean>; classes?: Pick<Classrooms, 'forMatch' | 'place' | 'callToMatch'>; now?: () => Date; timing?: Timing
}
interface Waiting { person: Person; mode: Mode; subject: string; since: number }

export const titleOf = (m: Mode, s: string): string | null => (m === 'duel' ? gameById.get(s)?.name ?? null : unitById.get(s)?.name ?? (s === 'jee' ? 'JEE mix' : s === 'neet' ? 'NEET mix' : SUBJECT_NAMES[s as SubjectId] ?? null))
const unitsIn = (s: string) => (unitById.has(s) ? [s] : UNITS.filter((u) => u.subject === s || u.exams.includes(s as 'jee')).map((u) => u.id))

export const createRealtime = ({ db, quizzes, rewards, findUser, areFriends, classes, now = () => new Date(), timing = TIMING }: RealtimeDeps) => {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 300_000 })
  const lines = new Map<number, WebSocket>(), rooms = new Map<string, Room>(), roomOf = new Map<number, Room>(), queue = new Map<number, Waiting>()
  const clock = () => Date.now()
  const send = (id: number, message: ServerMessage) => {
    const line = lines.get(id)
    // A phone on a slow line must not pile up old positions.
    if (line?.readyState === WebSocket.OPEN && !(message.t === 'at' && line.bufferedAmount > 20_000)) line.send(JSON.stringify(message))
  }

  const finished = (result: Finished) => db.transaction(async () => {
    const paid = new Map<number, { xp: number; ratingChange: number }>(), day = localDay(now(), 'Asia/Kolkata')
    const alive = new Set((await db.all<{ id: number }>(`SELECT id FROM users WHERE id IN (${result.table.map(() => '?').join()})`, ...result.table.map((p) => p.id))).map((u) => u.id))
    const table = result.table.filter((p) => alive.has(p.id)).sort((a, b) => a.id - b.id)
    if (!table.length) return paid
    for (const p of table) await db.lock(p.id)
    const rating = new Map<number, number>()
    for (const p of table) rating.set(p.id, (await db.get<{ rating: number }>('SELECT rating FROM users WHERE id = ?', p.id))!.rating)
    const changes = result.ranked ? ratingChanges(table, rating) : new Map<number, number>()
    const id = await db.insert('INSERT INTO matches (mode, subject, ranked, classroom_host, classroom_id, finished_at) VALUES (?, ?, ?, ?, ?, ?)', result.mode, titleOf(result.mode, result.subject)!, Number(result.ranked), result.classroomHost, result.classId, now().toISOString())
    for (const p of table) {
      const change = changes.get(p.id) ?? 0
      await db.run('INSERT INTO match_players (match_id, user_id, score, place, team, rating_change) VALUES (?, ?, ?, ?, ?, ?)', id, p.id, p.score, p.place, p.team, change)
      if (change) await db.run('UPDATE users SET rating = rating + ? WHERE id = ?', change, p.id)
      for (const a of result.answers) if (a.id === p.id) await rewards.evidence(p.id, a.unit, 'match', a.ref, a.score, 1, day)
      // Only right answers pay, and only the first six matches of a day, so nobody can farm XP with a friend.
      const today = (await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM xp_events WHERE user_id = ? AND source = 'match' AND day = ?", p.id, day))!.n
      const xp = today < 6 ? await rewards.pay(p.id, `match:${id}`, 'match', p.right * (result.mode === 'arena' ? 5 : 12) + (p.right && p.place === 1 && table.length > 1 ? 10 : 0), day) : 0
      paid.set(p.id, { xp, ratingChange: change })
    }
    // Only now is the whole match on record, so a win can be told from playing alone.
    for (const p of table) await quizzes.awardBadges(p.id, await quizzes.streakOf(p.id, day))
    return paid
  })

  const open = (host: Person, m: Mode, s: string, options: { ranked?: boolean; teams?: boolean; classroom?: boolean; classId?: number | null } = {}) => {
    let code = friendCode(5)
    while (rooms.has(code)) code = friendCode(5)
    const room = new Room(code, m, s, titleOf(m, s)!, options.ranked ?? false, options.teams ?? false, options.classroom ?? false, host, {
      send, finished, questions: (what, count, seed) => draw(db, unitsIn(what), count, seed, { choiceOnly: true }),
      closed: (c) => { for (const [id, r] of roomOf) if (r.code === c) { roomOf.delete(id); send(id, { t: 'idle' }) } rooms.delete(c) },
    }, timing, clock, options.classId ?? null)
    rooms.set(code, room); roomOf.set(host.id, room)
    send(host.id, { t: 'room', room: room.info(host.id) })
    return room
  }
  const quit = (id: number) => { queue.delete(id); const room = roomOf.get(id); roomOf.delete(id); room?.leave(id) }

  /** Pairs the closest ratings first. The longer somebody waits, the wider the gap they accept. */
  const match = () => {
    const groups = new Map<string, Waiting[]>()
    for (const w of queue.values()) groups.set(`${w.mode}|${w.subject}`, [...(groups.get(`${w.mode}|${w.subject}`) ?? []), w])
    for (const list of groups.values()) {
      list.sort((a, b) => a.person.rating - b.person.rating)
      const reach = (w: Waiting) => 120 + (clock() - w.since) / 1000 * 30, waited = Math.max(...list.map((w) => clock() - w.since))
      // The arena is better with more people, so it gathers for a few seconds before it starts with two.
      let team = list[0].mode === 'arena' && list.length > 1 && (waited > 6000 || list.length >= 6) ? list.slice(0, 8) : null
      if (list[0].mode === 'duel') for (let i = 0; i + 1 < list.length && !team; i++) if (list[i + 1].person.rating - list[i].person.rating <= Math.max(reach(list[i]), reach(list[i + 1]))) team = [list[i], list[i + 1]]
      if (!team) { for (const w of list) send(w.person.id, { t: 'waiting', since: w.since, players: list.length }); continue }
      for (const w of team) queue.delete(w.person.id)
      const room = open(team[0].person, team[0].mode, team[0].subject, { ranked: true })
      for (const w of team.slice(1)) { roomOf.set(w.person.id, room); room.add(w.person) }
      void room.begin()
    }
  }

  const handle = async (user: UserRow, m: ClientMessage) => {
    const fail = (message: string) => send(user.id, { t: 'error', message }), room = roomOf.get(user.id)
    if (m.t === 'ping') return send(user.id, { t: 'pong', at: m.at })
    if (m.t === 'create' || m.t === 'quick') {
      if (!titleOf(m.mode, m.subject) || (m.mode === 'duel' && gameHidden(m.subject))) return fail('That choice does not exist.')
      if (room?.playing) return fail('Finish or leave your match first.')
      // Read again, so a new avatar or rating counts at once.
      const fresh = (await db.get<UserRow>('SELECT * FROM users WHERE id = ?', user.id))!, person: Person = { id: fresh.id, name: fresh.name, avatar: fresh.avatar, rating: fresh.rating }
      if (m.t === 'create' && m.classroom && fresh.role === 'student') return fail('Only teacher accounts can open a classroom.')
      const group = m.t === 'create' && m.classId ? await classes?.forMatch(user.id, m.classId) : null
      if (m.t === 'create' && m.classId && !group) return fail('That classroom does not exist.')
      quit(user.id)
      if (m.t === 'create') {
        const made = open(person, m.mode, m.subject, { teams: m.teams, classroom: m.classroom || Boolean(group), classId: group?.id })
        // Every member gets the room in their notifications, and at once if they are connected.
        if (group) await classes!.callToMatch(group.id, group.name, `${MODES[made.mode].name}: ${made.title}`, made.code)
        return
      }
      queue.set(user.id, { person, mode: m.mode, subject: m.subject, since: clock() })
      return match()
    }
    if (m.t === 'join') {
      const target = rooms.get(m.code.trim().toUpperCase())
      if (!target) return fail('No room has that code. It may have closed.')
      const fresh = (await db.get<UserRow>('SELECT * FROM users WHERE id = ?', user.id))!
      const seat = target.classId && !target.has(user.id) ? await classes?.place(target.classId, user.id) : null
      if (target.classId && !target.has(user.id) && !seat) return fail('This match is for one classroom. Join the classroom with its code first.')
      if (room && room !== target) quit(user.id)
      queue.delete(user.id)
      const problem = target.add({ id: fresh.id, name: fresh.name, avatar: fresh.avatar, rating: fresh.rating, team: seat?.team })
      if (problem) return fail(problem)
      return void roomOf.set(user.id, target)
    }
    if (m.t === 'cancel') { queue.delete(user.id); return send(user.id, { t: 'idle' }) }
    if (m.t === 'leave') { quit(user.id); return send(user.id, { t: 'idle' }) }
    if (m.t === 'invite') {
      if (!room || !(await areFriends(user.id, m.friend))) return
      send(m.friend, { t: 'invited', from: user.name, code: room.code, title: `${MODES[room.mode].name}: ${room.title}` })
      return quizzes.notify(m.friend, 'You are invited', `${user.name} is waiting in ${MODES[room.mode].name}: ${room.title}. Room ${room.code}.`, `/multiplayer?room=${room.code}`)
    }
    room?.handle(user.id, m)
  }

  wss.on('connection', (socket: WebSocket, user: UserRow) => {
    // One line per student: a second tab takes over from the first.
    const old = lines.get(user.id)
    lines.set(user.id, socket)
    old?.close(4001, 'opened somewhere else')
    let tokens = 60, last = clock(), alive = true, work: Promise<unknown> = Promise.resolve()
    socket.on('message', (raw) => {
      const t = clock()
      tokens = Math.min(60, tokens + (t - last) / 1000 * 30); last = t
      if (--tokens < 0) return void (tokens < -200 && socket.close(4008, 'too many messages'))
      let parsed: ReturnType<typeof incoming.safeParse>
      try { parsed = incoming.safeParse(JSON.parse(String(raw))) } catch { return }
      if (!parsed.success) return
      const message = parsed.data as ClientMessage
      // In order: a join must be finished before the next message of the same student is read.
      work = work.then(() => handle(user, message)).catch((error) => { console.error(error); send(user.id, { t: 'error', message: 'Something went wrong on the server.' }) })
    })
    socket.on('pong', () => { alive = true })
    const beat = setInterval(() => { if (!alive) return socket.terminate(); alive = false; socket.ping() }, 15_000)
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      clearInterval(beat)
      if (lines.get(user.id) !== socket) return
      lines.delete(user.id); queue.delete(user.id); roomOf.get(user.id)?.drop(user.id)
    })
    send(user.id, { t: 'hello', you: user.id })
    const room = roomOf.get(user.id)
    if (room) { if (room.has(user.id)) room.add({ id: user.id, name: user.name, avatar: user.avatar, rating: user.rating }); else roomOf.delete(user.id) }
  })

  const upgrade = async (req: IncomingMessage, socket: import('node:stream').Duplex, head: Buffer) => {
    const refuse = (status: string) => { socket.write(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`); socket.destroy() }
    socket.on('error', () => socket.destroy())
    // Compared as text: `new URL` throws on addresses such as `//`, and nothing above this would catch it.
    if ((req.url ?? '').split('?')[0] !== '/ws') return refuse('404 Not Found')
    // The cookie travels with every socket, so another site must not be able to open one.
    const origin = req.headers.origin, host = (req.headers['x-forwarded-host'] as string | undefined) ?? req.headers.host
    try { if (origin && new URL(origin).host !== host && !(process.env.NODE_ENV !== 'production' && /^localhost(:|$)/.test(new URL(origin).host))) return refuse('403 Forbidden') } catch { return refuse('403 Forbidden') }
    const user = await findUser(req).catch(() => undefined)
    if (!user) return refuse('401 Unauthorized')
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, user))
  }

  let before = clock(), beats = 0
  const timer = setInterval(() => {
    const t = clock(), dt = Math.min(0.25, (t - before) / 1000)
    before = t
    for (const room of [...rooms.values()]) { room.tick(dt); for (const [id, r] of roomOf) if (r === room && !room.has(id)) roomOf.delete(id) }
    if (++beats % 20 === 0 && queue.size) match()
  }, ARENA.tick)

  return {
    attach(server: Server) { server.on('upgrade', (req, socket, head) => void upgrade(req, socket, head).catch((error) => { console.error(error); socket.destroy() })) },
    online: (id: number) => lines.has(id),
    /** After a sign-out or a new password: a socket is only checked when it opens, so it has to be closed by hand. */
    signOut(id: number) { lines.get(id)?.close(4003, 'signed out') },
    stats: () => ({ online: lines.size, rooms: rooms.size, waiting: queue.size }),
    close() { clearInterval(timer); for (const l of lines.values()) l.terminate(); wss.close() },
  }
}
export type Realtime = ReturnType<typeof createRealtime>
