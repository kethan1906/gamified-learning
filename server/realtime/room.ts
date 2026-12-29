/**
 * One match. The server owns everything that decides a result: positions, the clock, the right answers and the scores.
 * Clients send only wishes: "walk this way", "my move is ...". A room knows nothing about sockets or the database.
 */
import { finalScore, gameById, legalMove, seededLevel, type Difficulty } from '../../shared/games'
import { ARENA, CLASS_MAX, MODES, padAt, walk, type ClientMessage, type Mode, type RoomInfo, type ServerMessage, type Standing } from '../../shared/match'
import type { BankQuestion } from '../content/bank'

/** `team` is the one a teacher gave this student. Without it the smaller team is filled. */
export interface Person { id: number; name: string; avatar: string; rating: number; team?: 0 | 1 | null }
interface Player extends Person {
  team: 0 | 1 | null; ready: boolean; online: boolean; leftAt: number; joined: number; score: number; right: number
  x: number; z: number; dx: number; dz: number; pad: number; padSince: number
  tries: number; best: number; done: boolean; doneAt: number
}
export interface Finished { mode: Mode; subject: string; ranked: boolean; classroomHost: number | null; classId: number | null; table: Standing[]; answers: { id: number; unit: string; ref: string; score: number }[] }
export interface RoomHooks {
  send: (userId: number, message: ServerMessage) => void
  questions: (subject: string, count: number, seed: string) => Promise<BankQuestion[]>
  finished: (result: Finished) => Promise<Map<number, { xp: number; ratingChange: number }>>
  closed: (code: string) => void
}
export interface Timing { countdown: number; question: number; reveal: number; level: number; action?: number[]; between: number; grace: number }
export const TIMING: Timing = { countdown: 4000, question: 20_000, reveal: 6500, level: 120_000, action: [150_000, 130_000, 235_000], between: 9000, grace: 45_000 }
const ROUNDS: Record<Mode, number> = { arena: 7, duel: 3 }
const DUEL_TRIES = 3

export class Room {
  private readonly people = new Map<number, Player>()
  private phase: RoomInfo['phase'] = 'lobby'
  private round = -1
  private endsAt = 0
  private startsAt = 0
  private list: BankQuestion[] = []
  private answers: Finished['answers'] = []
  private table: Standing[] = []
  private seed = ''
  private busy = false
  private host: number
  private order = 0
  /** Players who left a ranked match while it ran, first to leave first. They finish behind everybody who stayed. */
  private quitters: Player[] = []

  constructor(readonly code: string, readonly mode: Mode, readonly subject: string, readonly title: string, readonly ranked: boolean, readonly teams: boolean, readonly classroom: boolean, host: Person, private readonly hooks: RoomHooks, private readonly timing: Timing, private readonly now: () => number, readonly classId: number | null = null) {
    this.host = host.id
    this.add(host)
  }

  get size() { return this.people.size }
  get playing() { return this.phase !== 'lobby' && this.phase !== 'over' }
  has(id: number) { return this.people.has(id) }
  /** In a classroom the teacher runs the match and does not play. */
  private get players() { return [...this.people.values()].filter((p) => !(this.classroom && p.id === this.host)) }

  info(you: number): RoomInfo {
    return {
      code: this.code, mode: this.mode, subject: this.subject, title: this.title, ranked: this.ranked, teams: this.teams, classroom: this.classroom, phase: this.phase, round: Math.max(0, this.round), rounds: ROUNDS[this.mode], you,
      players: [...this.people.values()].map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, rating: p.rating, team: this.classroom && p.id === this.host ? null : p.team, ready: p.ready, online: p.online, score: p.score, host: p.id === this.host })),
    }
  }
  private all(message: ServerMessage) { for (const id of this.people.keys()) this.hooks.send(id, message) }
  private tell() { for (const id of this.people.keys()) this.hooks.send(id, { t: 'room', room: this.info(id) }) }

  /** Returns why somebody cannot join, or null when they are in. */
  add(person: Person): string | null {
    const back = this.people.get(person.id)
    if (back) { back.online = true; this.tell(); this.resume(person.id); return null }
    if (this.playing) return 'That match has already started.'
    if (this.people.size >= (this.classroom ? CLASS_MAX : MODES[this.mode].max)) return 'That room is full.'
    const angle = this.order++ * 2.4, count = (t: 0 | 1) => this.players.filter((p) => p.team === t).length
    this.people.set(person.id, {
      ...person, team: this.teams ? person.team ?? (count(0) <= count(1) ? 0 : 1) : null, ready: false, online: true, leftAt: 0, joined: this.order, score: 0, right: 0,
      x: Math.cos(angle) * 3, z: Math.sin(angle) * 3, dx: 0, dz: 0, pad: -1, padSince: 0, tries: 0, best: 0, done: false, doneAt: 0,
    })
    this.tell()
    return null
  }

  /** The line dropped. The place is kept for a while, so the player can come back to the same match. */
  drop(id: number) {
    const p = this.people.get(id)
    if (!p) return
    p.online = false; p.leftAt = this.now(); p.dx = p.dz = 0; p.ready = false
    this.tell()
  }

  leave(id: number) {
    const p = this.people.get(id)
    if (!p) return
    this.people.delete(id)
    if (this.ranked && (this.phase === 'round' || this.phase === 'reveal')) this.quitters.push(p)
    if (!this.people.size) {
      if (this.playing && this.quitters.length > 1) void this.end()
      return this.hooks.closed(this.code)
    }
    if (id === this.host) {
      if (this.classroom) { this.all({ t: 'error', message: 'The teacher has closed the room.' }); this.people.clear(); this.hooks.closed(this.code); return }
      this.host = [...this.people.values()].sort((a, b) => Number(b.online) - Number(a.online) || a.joined - b.joined)[0].id
    }
    this.tell()
  }
  /** Everybody who must be told that the room is gone. */
  members() { return [...this.people.keys()] }

  /** Bring somebody who reconnects up to date. */
  private resume(id: number) {
    const p = this.people.get(id)!, send = (m: ServerMessage) => this.hooks.send(id, m)
    if (this.phase === 'countdown') send({ t: 'count', endsAt: this.endsAt, now: this.now() })
    if (this.phase === 'round') send(this.mode === 'arena' ? this.questionMessage() : this.levelMessage(p))
    if (this.phase === 'over') send({ t: 'over', table: this.table, teams: this.teamScores() })
  }

  handle(id: number, m: ClientMessage) {
    const p = this.people.get(id)
    if (!p) return
    switch (m.t) {
      case 'ready': p.ready = m.on; this.tell(); if (!this.classroom && this.phase === 'lobby' && this.players.length > 1 && this.players.every((x) => x.ready)) void this.begin(); return
      case 'team': if (this.teams && this.phase === 'lobby') { p.team = m.team; this.tell() } return
      case 'start':
        if (id !== this.host) return this.hooks.send(id, { t: 'error', message: 'Only the host can start.' })
        if (this.phase !== 'lobby') return
        if (this.players.length < (this.classroom ? 1 : 2)) return this.hooks.send(id, { t: 'error', message: this.classroom ? 'Wait until a student has joined.' : 'You need at least two players. Share the room code.' })
        if (this.teams && ![0, 1].every((t) => this.players.some((x) => x.team === t))) return this.hooks.send(id, { t: 'error', message: 'Both teams need a player.' })
        return void this.begin()
      case 'again': if (id === this.host && this.phase === 'over') { this.phase = 'lobby'; this.round = -1; for (const x of this.people.values()) Object.assign(x, { ready: false, score: 0, right: 0 }); this.tell() } return
      case 'walk': p.dx = m.dx; p.dz = m.dz; return
      case 'move': return this.judge(p, m.move)
    }
  }

  async begin() {
    if (this.busy || this.phase !== 'lobby') return
    this.busy = true
    try {
      this.seed = `${this.code}-${this.now()}`
      this.answers = []; this.quitters = []
      if (this.mode === 'arena') this.list = await this.hooks.questions(this.subject, ROUNDS.arena, this.seed)
      if (this.mode === 'arena' && this.list.length < ROUNDS.arena) return this.all({ t: 'error', message: 'There are not enough questions for that choice yet.' })
      for (const p of this.people.values()) Object.assign(p, { score: 0, right: 0 })
      this.phase = 'countdown'; this.endsAt = this.now() + this.timing.countdown
      this.tell()
      this.all({ t: 'count', endsAt: this.endsAt, now: this.now() })
    } catch (error) {
      console.error('A match could not start:', error)
      this.all({ t: 'error', message: 'The match could not start. Please try again.' })
    } finally { this.busy = false }
  }

  private questionMessage(): ServerMessage { const q = this.list[this.round]; return { t: 'question', round: this.round, prompt: q.prompt, options: q.options!, unit: q.unit, endsAt: this.endsAt, now: this.now() } }
  private difficulty(): Difficulty { return (this.round + 1) as Difficulty }
  private level() { return seededLevel(gameById.get(this.subject)!, `${this.seed}|${this.round}`, this.difficulty()) }
  private levelMessage(p: Player): ServerMessage { return { t: 'level', round: this.round, game: this.subject, seed: `${this.seed}|${this.round}`, difficulty: this.difficulty(), endsAt: this.endsAt, now: this.now(), tries: p.tries, score: p.best, done: p.done } }

  private next() {
    this.round++
    if (this.round >= ROUNDS[this.mode]) return void this.end()
    this.phase = 'round'; this.startsAt = this.now()
    this.endsAt = this.startsAt + (this.mode === 'arena' ? this.timing.question : gameById.get(this.subject)!.action ? this.timing.action?.[this.round] ?? this.timing.level : this.timing.level)
    for (const p of this.people.values()) Object.assign(p, { tries: 0, best: 0, done: false, doneAt: 0, padSince: this.startsAt })
    this.tell()
    if (this.mode === 'arena') this.all(this.questionMessage()); else for (const p of this.people.values()) this.hooks.send(p.id, this.levelMessage(p))
  }

  private judge(p: Player, move: number[]) {
    if (this.mode !== 'duel' || this.phase !== 'round' || p.done || (this.classroom && p.id === this.host)) return
    const g = gameById.get(this.subject)!, level = this.level()
    if (!legalMove(g, level, move)) return this.hooks.send(p.id, { t: 'error', message: 'That move is not possible in this level.' })
    const verdict = g.judge(level.data, move)
    p.tries++
    p.best = Math.max(p.best, finalScore(verdict.score, p.tries, 0))
    p.done = verdict.solved || Boolean(g.action) || p.tries >= DUEL_TRIES
    if (p.done) p.doneAt = this.now()
    // The worked solution waits until everybody has finished.
    this.hooks.send(p.id, { t: 'verdict', round: this.round, verdict: { ...verdict, lines: [] }, tries: p.tries, score: p.best, done: p.done })
    this.all({ t: 'others', list: this.players.map((x) => [x.id, x.tries, x.done]) })
  }

  /** A whole team that is right helps every member: worth more than being fast. */
  private teamBonus(right: (p: Player) => boolean) { return (p: Player) => (this.teams && this.players.filter((x) => x.team === p.team).length > 1 && this.players.filter((x) => x.team === p.team).every(right) ? 25 : 0) }

  private reveal() {
    const gained: [number, number][] = [], left = (at: number) => Math.max(0, 1 - (at - this.startsAt) / (this.endsAt - this.startsAt))
    this.phase = 'reveal'
    if (this.mode === 'arena') {
      const q = this.list[this.round], ok = (p: Player) => p.pad === q.answer, bonus = this.teamBonus(ok)
      for (const p of this.players) {
        // 100 for being right and at most 20 for settling on it early. Nothing for guessing wrong quickly.
        const points = ok(p) ? 100 + Math.round(20 * left(p.padSince)) + bonus(p) : 0
        p.score += points; p.right += Number(ok(p)); gained.push([p.id, points])
        if (p.pad >= 0) this.answers.push({ id: p.id, unit: q.unit, ref: q.id, score: Number(ok(p)) })
      }
      this.endsAt = this.now() + this.timing.reveal
      this.tell()
      this.all({ t: 'reveal', round: this.round, answer: q.answer, explanation: q.explanation, picks: this.players.map((p) => [p.id, p.pad]), gained })
    } else {
      const g = gameById.get(this.subject)!, level = this.level(), ok = (p: Player) => p.best >= 50, bonus = this.teamBonus(ok)
      for (const p of this.players) {
        const points = p.best ? p.best + (p.best >= 50 ? Math.round(10 * left(p.doneAt || this.endsAt)) : 0) + bonus(p) : 0
        p.score += points; p.right += Number(ok(p)); gained.push([p.id, points])
        if (p.tries) this.answers.push({ id: p.id, unit: g.topic.split('.')[0], ref: `duel:${this.subject}`, score: p.best / 100 })
      }
      this.endsAt = this.now() + this.timing.between
      this.tell()
      this.all({ t: 'solution', round: this.round, lines: g.judge(level.data, level.solution).lines, solution: level.solution, gained })
    }
  }

  private teamScores(): [number, number] | null {
    if (!this.teams) return null
    const score = (t: number) => { const team = this.table.filter((p) => p.team === t); return team.length ? Math.round(team.reduce((s, p) => s + p.score, 0) / team.length) : 0 }
    return [score(0), score(1)]
  }

  private async end() {
    this.phase = 'over'
    const base = [...this.players, ...this.quitters].map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, team: p.team, score: p.score, right: p.right, xp: 0, ratingChange: 0, place: 0 }))
    this.table = base
    const teams = this.teamScores(), gone = new Map(this.quitters.map((p, i) => [p.id, i - this.quitters.length])), value = (p: Standing) => gone.get(p.id) ?? (teams ? teams[p.team!] : p.score)
    this.table = base.map((p) => ({ ...p, place: 1 + new Set(base.filter((q) => value(q) > value(p)).map((q) => (teams ? q.team : q.id))).size })).sort((a, b) => a.place - b.place || b.score - a.score)
    try {
      const paid = await this.hooks.finished({ mode: this.mode, subject: this.subject, ranked: this.ranked, classroomHost: this.classroom ? this.host : null, classId: this.classId, table: this.table, answers: this.answers })
      this.table = this.table.map((p) => ({ ...p, ...paid.get(p.id) }))
    } catch (error) { console.error('A match could not be saved:', error); this.all({ t: 'error', message: 'This result could not be saved.' }) }
    this.tell()
    this.all({ t: 'over', table: this.table, teams: this.teamScores() })
  }

  /** Called 20 times a second by the match server. */
  tick(dt: number) {
    const now = this.now()
    for (const p of [...this.people.values()]) if (!p.online && now - p.leftAt > this.timing.grace) this.leave(p.id)
    if (!this.people.size) return
    if (this.mode === 'arena') this.move(dt, now)
    if (!this.playing) return
    if (this.phase === 'round' && this.mode === 'duel' && this.players.every((p) => p.done || !p.online)) return this.reveal()
    if (now < this.endsAt) return
    if (this.phase === 'round') this.reveal(); else this.next()
  }

  private move(dt: number, now: number) {
    const list = this.players
    for (const p of list) if (p.dx || p.dz) Object.assign(p, walk(p, p.dx, p.dz, dt))
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, push = (ARENA.bodies - d) / 2
      if (push > 0) { a.x -= dx / d * push; a.z -= dz / d * push; b.x += dx / d * push; b.z += dz / d * push }
    }
    for (const p of list) if (this.phase !== 'reveal') { const pad = padAt(p.x, p.z); if (pad !== p.pad) { p.pad = pad; p.padSince = now } }
    this.all({ t: 'at', list: list.map((p) => [p.id, Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100]) })
  }
}
