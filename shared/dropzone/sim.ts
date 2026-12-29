/**
 * DropZone without any drawing. It runs in fixed steps from a list of inputs, so the server can play a round again and
 * reach the same result as the player's screen. The browser never reports a score, only what the player pressed.
 */
import { rng } from '../random'
import { footing, GRIP, height, outside, solid, type Ground } from './island'

export const DT = 1 / 30
export const G = 9.8
export const MASS = 80
/** Terminal speeds in m/s: spread out, head down, and under the canopy. */
export const FALL = { flat: 50, dive: 72, chute: 7, brake: 5.2, soft: 10, opening: 1.5 }
export const FOAM = [{ name: 'Light ball', mass: 0.5, speed: 45, wait: 0.45, r: 0.28 }, { name: 'Heavy ball', mass: 6, speed: 28, wait: 1.1, r: 0.6 }] as const
/** How fast somebody runs, in m/s. */
export const RUN = 7
export const EYE = 1.6

export type P3 = [number, number, number]
export interface Target { x: number; y: number; z: number; r: number; /** Swings to and fro along x and z. */ sway?: [dx: number, dz: number, seconds: number] }
export interface Zone { t: number; x: number; z: number; r: number }
export interface WindLayer { below: number; x: number; z: number }
export interface Mission {
  seconds: number
  /** Where the plane flies, or where the player already stands. */
  plane?: { x: number; z: number; y: number; dx: number; dz: number; speed: number; seconds: number }
  stand?: { x: number; z: number; yaw: number }
  wind: WindLayer[]
  land?: { x: number; z: number; full: number; zero: number; /** Must be on a roof this high. */ above?: number; before?: number; fastest?: number }
  targets?: Target[]
  ammo?: number
  /** Only heavy balls. */
  heavy?: boolean
  /** Leaving this ring ends the round. */
  ring?: { x: number; z: number; r: number }
  /** Keyframes of the safe zone. Between two of them it moves and shrinks evenly. */
  zone?: Zone[]
  bots?: number
  seed?: string
  question: { text: string; options: string[]; answer: number; why: string }
}
/** One step of input. Angles are in quarters of a degree and the stick in eighths, so that every number is a small integer. */
export interface Input { mx: number; mz: number; yaw: number; pitch: number; buttons: number }
export const JUMP = 1, FIRE = 2, BRACE = 4, SWAP = 8
export const REST: Input = { mx: 0, mz: 0, yaw: 0, pitch: 0, buttons: 0 }

export interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; kind: 0 | 1; from: number; age: number }
export interface Bot { x: number; y: number; z: number; land: number; yaw: number; bubble: number; out: number | null; goal: [number, number]; wait: number; speed: number; aim: number; seen: number }
export type Phase = 'plane' | 'fall' | 'chute' | 'ground' | 'out'
export interface Event { t: number; kind: 'jump' | 'open' | 'land' | 'hard' | 'fire' | 'hit' | 'miss' | 'bot-out' | 'hurt' | 'storm' | 'out'; at?: P3; n?: number }
export interface State {
  t: number; phase: Phase; x: number; y: number; z: number; vx: number; vy: number; vz: number
  open: number; opening: boolean; ground: Ground; grounded: boolean; yaw: number; pitch: number; kick: number; weapon: 0 | 1; wait: number; last: number
  ammo: number; shots: number; balls: Ball[]; hit: boolean[]; hits: number; shield: number; knocked: number
  bots: Bot[]; fastest: number; openedAt: number | null; openedY: number | null; jumpedY: number | null; jumpedAt: number | null
  landing: { x: number; z: number; speed: number; far: number; t: number; y: number } | null
  /** The recoil of the last shot, in m/s, for the overlay. */
  recoil: number; load: number; done: boolean; why: string; place: number; events: Event[]
}
const RAD = Math.PI / 180
export const windAt = (m: Mission, y: number) => m.wind.find((l) => y < l.below) ?? { below: 0, x: 0, z: 0 }
export const zoneAt = (m: Mission, t: number): Zone | null => {
  const z = m.zone
  if (!z?.length) return null
  const i = z.findIndex((k) => k.t > t)
  if (i < 0) return z.at(-1)!
  if (!i) return z[0]
  const a = z[i - 1], b = z[i], k = (t - a.t) / (b.t - a.t)
  return { t, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, r: a.r + (b.r - a.r) * k }
}
export const targetAt = (g: Target, t: number): P3 => { const s = g.sway ? Math.sin(t / g.sway[2] * Math.PI * 2) : 0; return g.sway ? [g.x + g.sway[0] * s, g.y, g.z + g.sway[1] * s] : [g.x, g.y, g.z] }
/** Where the player looks. Yaw 0 looks towards −z, and a positive pitch looks up. */
export const facing = (yaw: number, pitch: number): P3 => [Math.sin(yaw * RAD) * Math.cos(pitch * RAD), Math.sin(pitch * RAD), -Math.cos(yaw * RAD) * Math.cos(pitch * RAD)]

export const begin = (m: Mission): State => {
  const p = m.plane, s = m.stand, r = rng(`bots|${m.seed ?? ''}`), first = m.zone?.[1] ?? m.zone?.[0]
  const bots: Bot[] = Array.from({ length: m.bots ?? 0 }, () => {
    let x = 0, z = 0
    for (let k = 0; k < 40; k++) { const a = r.next() * Math.PI * 2, d = 45 + r.next() * 120; x = (first?.x ?? 0) + Math.cos(a) * d; z = (first?.z ?? 0) + Math.sin(a) * d; if (height(x, z) > 3 && height(x, z) < 30) break }
    return { x, z, y: height(x, z), land: 24 + r.next() * 14, yaw: 0, bubble: 3, out: null, goal: [x, z] as [number, number], wait: 3 + r.next() * 3, speed: 4.2 + r.next() * 1.4, aim: 1.2 + r.next() * 2.6, seen: r.int(0, 1e6) }
  })
  return {
    t: 0, phase: p ? 'plane' : 'ground', x: p?.x ?? s!.x, y: p?.y ?? footing(s!.x, s!.z, 999).y, z: p?.z ?? s!.z, vx: 0, vy: 0, vz: 0,
    open: 0, opening: false, ground: p ? 'grass' : footing(s!.x, s!.z, 999).ground, grounded: !p, yaw: s?.yaw ?? (p ? Math.atan2(p.dx, -p.dz) / RAD : 0), pitch: 0, kick: 0, weapon: m.heavy ? 1 : 0, wait: 0, last: 0,
    ammo: m.ammo ?? Infinity, shots: 0, balls: [], hit: (m.targets ?? []).map(() => false), hits: 0, shield: 100, knocked: 0,
    bots, fastest: 0, openedAt: null, openedY: null, jumpedY: null, jumpedAt: null, landing: null, recoil: 0, load: 1, done: false, why: '', place: (m.bots ?? 0) + 1, events: [],
  }
}

/** The launch angle that carries a ball to a point `far` away and `up` higher, on the flat path. Null when it is out of reach. */
export const aimAngle = (speed: number, far: number, up: number): number | null => {
  const v2 = speed * speed, root = v2 * v2 - G * (G * far * far + 2 * up * v2)
  return root < 0 ? null : Math.atan2(v2 - Math.sqrt(root), G * far) / RAD
}

const finish = (s: State, why: string, out: boolean) => { if (s.done) return; s.done = true; s.why = why; if (out) { s.phase = 'out'; s.events.push({ t: s.t, kind: 'out' }) } }
const fire = (s: State, x: number, y: number, z: number, d: P3, kind: 0 | 1, from: number) => { const f = FOAM[kind]; s.balls.push({ x: x + d[0], y: y + d[1], z: z + d[2], vx: d[0] * f.speed, vy: d[1] * f.speed, vz: d[2] * f.speed, kind, from, age: 0 }) }

/** One step of 1/30 second. Changes `s`. */
export const step = (m: Mission, s: State, i: Input) => {
  if (s.done) return
  const pressed = i.buttons & ~s.last
  s.last = i.buttons; s.t += DT; s.yaw = i.yaw / 4; s.pitch = Math.max(-80, Math.min(80, i.pitch / 4))
  s.kick *= Math.exp(-DT * 5); s.wait = Math.max(0, s.wait - DT); s.recoil *= Math.exp(-DT * 1.4)
  const n = Math.max(1, Math.hypot(i.mx, i.mz) / 8), fx = Math.sin(s.yaw * RAD), fz = -Math.cos(s.yaw * RAD), ahead = -i.mz / 8 / n, side = i.mx / 8 / n
  // The wish of the stick, turned into the world: x and z between −1 and 1.
  const wx = fx * ahead - fz * side, wz = fz * ahead + fx * side, brace = Boolean(i.buttons & BRACE)

  if (s.phase === 'plane') {
    const p = m.plane!
    s.x += p.dx * p.speed * DT; s.z += p.dz * p.speed * DT
    if ((pressed & JUMP) || s.t >= p.seconds) { Object.assign(s, { phase: 'fall', vx: p.dx * p.speed, vz: p.dz * p.speed, vy: 0, jumpedY: s.y, jumpedAt: s.t }); s.events.push({ t: s.t, kind: 'jump' }) }
  } else if (s.phase === 'fall' || s.phase === 'chute') air(m, s, wx, wz, brace, pressed)
  else if (s.phase === 'ground') walk(s, wx, wz, brace, pressed)

  if (s.phase === 'ground') {
    if ((pressed & SWAP) && !m.heavy) s.weapon = s.weapon ? 0 : 1
    if ((i.buttons & FIRE) && s.wait <= 0 && s.ammo > 0 && (m.targets || m.bots)) shoot(s, brace)
    if (m.ring && Math.hypot(s.x - m.ring.x, s.z - m.ring.z) > m.ring.r) finish(s, 'You slid out of the ring.', true)
  }
  if (m.bots) rivals(m, s)
  flights(m, s)
  storm(m, s)
  goals(m, s)
  if (s.t >= m.seconds) finish(s, 'Time is up.', false)
}

const air = (m: Mission, s: State, wx: number, wz: number, brace: boolean, pressed: number) => {
  if (s.phase === 'fall' && (pressed & JUMP) && s.t - s.jumpedAt! > 0.5) { s.phase = 'chute'; s.opening = true; s.openedAt = s.t; s.openedY = s.y; s.events.push({ t: s.t, kind: 'open' }) }
  if (s.phase === 'chute') s.open = Math.min(1, s.open + DT / FALL.opening)
  const wind = windAt(m, s.y), rx = s.vx - wind.x, rz = s.vz - wind.z, before = s.vy
  // Drag grows with the square of the speed: k is chosen so that drag equals weight at the terminal speed.
  const k0 = G / (brace && s.phase === 'fall' ? FALL.dive : FALL.flat) ** 2, k1 = G / (brace ? FALL.brake : FALL.chute) ** 2, k = k0 + (k1 - k0) * s.open * s.open
  const v = Math.hypot(rx, s.vy, rz), slow = 1 / (1 + k * v * DT)
  // A canopy is a wing: its forward flight is trimmed by the pilot below, so drag must not slow it a second time.
  const keep = slow + (1 - slow) * s.open
  let nx = rx * keep, nz = rz * keep
  s.vy = (s.vy - G * DT) * slow
  if (s.open < 0.5) { nx += wx * 4 * DT; nz += wz * 4 * DT } else { const push = brace ? 4 : 10, a = 1 - Math.exp(-DT * 1.3); nx += (wx * push - nx) * a; nz += (wz * push - nz) * a }
  s.vx = nx + wind.x; s.vz = nz + wind.z; s.load = 1 + (s.vy - before) / DT / G
  s.x += s.vx * DT; s.y += s.vy * DT; s.z += s.vz * DT; s.fastest = Math.max(s.fastest, -s.vy)
  if (s.open > 0.5) Object.assign(s, outside(s.x, s.z, s.y))
  const f = footing(s.x, s.z, s.y + 1.2)
  if (s.y > f.y) return
  const speed = -s.vy, far = m.land ? Math.hypot(s.x - m.land.x, s.z - m.land.z) : 0
  s.y = f.y; s.ground = f.ground; s.grounded = true; s.landing = { x: s.x, z: s.z, speed, far, t: s.t, y: f.y }
  s.vy = 0; s.vx *= 0.3; s.vz *= 0.3
  s.events.push({ t: s.t, kind: speed > FALL.soft ? 'hard' : 'land', at: [s.x, s.y, s.z], n: speed })
  if (speed > FALL.soft) return finish(s, s.openedAt === null ? 'The parachute stayed closed.' : 'You opened too late: the canopy had no time to slow you down.', true)
  s.phase = 'ground'; s.open = 0
}

const walk = (s: State, wx: number, wz: number, brace: boolean, pressed: number) => {
  const wet = s.ground === 'water', top = brace ? 0 : wet ? 2.6 : RUN, grip = GRIP[s.ground] * (brace ? 1.6 : 1)
  if (s.grounded) {
    // Shoes can push only as hard as friction allows: on ice almost nothing.
    const dx = wx * top - s.vx, dz = wz * top - s.vz, need = Math.hypot(dx, dz), can = Math.min(need, (grip * G * (s.ground === 'ice' ? 1 : 3.2)) * DT)
    if (need > 1e-6) { s.vx += dx / need * can; s.vz += dz / need * can }
    if ((pressed & JUMP) && !wet) { s.vy = 4.8; s.grounded = false }
  } else s.vy -= G * DT
  const free = outside(s.x + s.vx * DT, s.z + s.vz * DT, s.y); s.x = free.x; s.z = free.z
  const f = footing(s.x, s.z, s.y + 0.3)
  if (s.grounded && f.y < s.y - 0.9) s.grounded = false
  s.y += s.vy * DT
  if (s.grounded || s.y <= f.y) { if (!s.grounded && s.vy < -14) return finish(s, 'That was a long fall without a parachute.', true); s.y = f.y; s.vy = 0; s.grounded = true; s.ground = f.ground }
}

const shoot = (s: State, brace: boolean) => {
  const f = FOAM[s.weapon], d = facing(s.yaw, s.pitch + s.kick), back = f.mass * f.speed / MASS
  fire(s, s.x, s.y + EYE, s.z, d, s.weapon, -1)
  // Momentum: the ball takes m·u forward, so the player gets the same amount backward.
  s.vx -= d[0] * back; s.vz -= d[2] * back; if (!s.grounded || d[1] < -0.5) { s.vy -= d[1] * back; if (s.vy > 0.6) s.grounded = false }
  s.recoil = back; s.kick += (s.weapon ? 7 : 1.6) * (brace ? 0.35 : 1); s.wait = f.wait; s.ammo--; s.shots++
  s.events.push({ t: s.t, kind: 'fire', n: s.weapon })
}

const flights = (m: Mission, s: State) => {
  s.balls = s.balls.filter((b) => {
    const from: P3 = [b.x, b.y, b.z], f = FOAM[b.kind]
    b.vy -= G * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; b.age += DT
    const dx = b.x - from[0], dy = b.y - from[1], dz = b.z - from[2], long = dx * dx + dy * dy + dz * dz
    /** Distance from a point to the piece of path flown in this step. */
    const gap = (p: P3) => { const t = Math.max(0, Math.min(1, ((p[0] - from[0]) * dx + (p[1] - from[1]) * dy + (p[2] - from[2]) * dz) / long)); return Math.hypot(from[0] + dx * t - p[0], from[1] + dy * t - p[1], from[2] + dz * t - p[2]) }
    if (b.from < 0) for (const [k, g] of (m.targets ?? []).entries()) if (!s.hit[k]) { const p = targetAt(g, s.t); if (gap(p) < g.r + f.r) { s.hit[k] = true; s.hits++; s.events.push({ t: s.t, kind: 'hit', at: p, n: k }); return false } }
    for (const [k, q] of s.bots.entries()) if (k !== b.from && q.out === null && s.t > q.land && gap([q.x, q.y + 1, q.z]) < 1.1 + f.r) {
      q.bubble -= b.kind ? 2 : 1; const push = f.mass / MASS; q.x += b.vx * push * 0.5; q.z += b.vz * push * 0.5
      if (b.from < 0) { s.hits++; s.events.push({ t: s.t, kind: 'hit', at: [q.x, q.y + 1, q.z] }) }
      if (q.bubble <= 0) { q.out = s.t; if (b.from < 0) s.knocked++; s.events.push({ t: s.t, kind: 'bot-out', at: [q.x, q.y + 1, q.z], n: b.from < 0 ? 1 : 0 }) }
      return false
    }
    if (b.from >= 0 && s.phase === 'ground' && gap([s.x, s.y + 1, s.z]) < 0.8 + f.r) { s.shield -= b.kind ? 22 : 9; s.vx += b.vx * f.mass / MASS; s.vz += b.vz * f.mass / MASS; s.events.push({ t: s.t, kind: 'hurt', at: [b.x, b.y, b.z] }); if (s.shield <= 0) finish(s, 'Your bubble popped. The plane has picked you up.', true); return false }
    if (solid(b.x, b.y, b.z) || b.age > 9) { if (b.from < 0) s.events.push({ t: s.t, kind: 'miss', at: [b.x, b.y, b.z] }); return false }
    return true
  })
}

/** Rivals: they run to the safe zone, and throw foam at whoever is nearest. */
const rivals = (m: Mission, s: State) => {
  const zone = zoneAt(m, s.t), soon = zoneAt(m, s.t + 14)
  s.bots.forEach((b, k) => {
    if (b.out !== null) return
    if (s.t < b.land) { b.y = height(b.x, b.z) + (b.land - s.t) * FALL.chute; return }
    const roll = (n: number) => { b.seen = (Math.imul(b.seen, 1103515245) + 12345) & 0x7fffffff; return b.seen / 0x7fffffff * n }
    if (soon && (Math.hypot(b.goal[0] - soon.x, b.goal[1] - soon.z) > soon.r * 0.8 || Math.hypot(b.goal[0] - b.x, b.goal[1] - b.z) < 2)) { const a = roll(Math.PI * 2), d = Math.sqrt(roll(1)) * soon.r * 0.7; b.goal = [soon.x + Math.cos(a) * d, soon.z + Math.sin(a) * d] }
    const dx = b.goal[0] - b.x, dz = b.goal[1] - b.z, far = Math.hypot(dx, dz) || 1, wet = height(b.x, b.z) < 0
    const go = outside(b.x + dx / far * b.speed * (wet ? 0.5 : 1) * DT, b.z + dz / far * b.speed * (wet ? 0.5 : 1) * DT, b.y); b.x = go.x; b.z = go.z; b.y = Math.max(0, height(b.x, b.z)); b.yaw = Math.atan2(dx, -dz) / RAD
    if (zone && Math.hypot(b.x - zone.x, b.z - zone.z) > zone.r) { b.bubble -= DT / 5; if (b.bubble <= 0) { b.out = s.t; s.events.push({ t: s.t, kind: 'bot-out', at: [b.x, b.y + 1, b.z], n: 0 }) } }
    b.wait -= DT
    if (b.wait > 0 || b.out !== null) return
    let best = 52, aim: P3 | null = null
    if (s.phase === 'ground') { const d = Math.hypot(s.x - b.x, s.z - b.z); if (d < best) { best = d; aim = [s.x, s.y + 1, s.z] } }
    s.bots.forEach((q, j) => { const d = Math.hypot(q.x - b.x, q.z - b.z); if (j !== k && q.out === null && s.t > q.land && d < best) { best = d; aim = [q.x, q.y + 1, q.z] } })
    b.wait = aim ? 1.6 + roll(1.8) : 0.6
    if (!aim) return
    const kind = roll(1) < 0.2 ? 1 : 0, up = aimAngle(FOAM[kind].speed, best, (aim as P3)[1] - b.y - EYE)
    if (up === null) return
    b.yaw = Math.atan2((aim as P3)[0] - b.x, -((aim as P3)[2] - b.z)) / RAD
    fire(s, b.x, b.y + EYE, b.z, facing(b.yaw + (roll(2) - 1) * b.aim, up + (roll(2) - 1) * b.aim), kind, k)
  })
}

const storm = (m: Mission, s: State) => {
  const z = zoneAt(m, s.t)
  if (!z || s.phase !== 'ground' || Math.hypot(s.x - z.x, s.z - z.z) <= z.r) return
  if (Math.floor(s.t) !== Math.floor(s.t - DT)) s.events.push({ t: s.t, kind: 'storm' })
  s.shield -= 7 * DT
  if (s.shield <= 0) finish(s, 'The storm caught you.', true)
}

const goals = (m: Mission, s: State) => {
  const left = s.bots.filter((b) => b.out === null).length
  if (!s.done) s.place = left + 1
  if (s.done) return
  if (m.bots) { if (!left) finish(s, 'You are the last one standing.', false); return }
  if (m.targets) { if (s.hit.every(Boolean)) finish(s, 'All targets hit.', false); else if (s.ammo <= 0 && !s.balls.length) finish(s, 'No foam balls left.', false); return }
  if (m.zone) return
  if (s.landing) finish(s, 'Landed.', false)
}

/* ---------- the log ---------- */
/** Inputs are sent as runs: how many steps, and the five numbers that stayed the same. */
export const pack = (inputs: Input[]): number[] => {
  const out: number[] = []
  let n = 0, was: Input | null = null
  const flush = () => { if (was) out.push(n, was.mx, was.mz, was.yaw, was.pitch, was.buttons) }
  for (const i of inputs) { if (was && i.mx === was.mx && i.mz === was.mz && i.yaw === was.yaw && i.pitch === was.pitch && i.buttons === was.buttons) n++; else { flush(); was = i; n = 1 } }
  flush()
  return out
}
export const LOG_MAX = 45_000
/** Could these numbers have come from the controls? */
export const legalLog = (m: Mission, log: number[]) => {
  if (log.length % 6 || log.length > LOG_MAX || !log.every(Number.isInteger)) return false
  let steps = 0
  for (let k = 0; k < log.length; k += 6) { const [n, mx, mz, yaw, pitch, b] = log.slice(k, k + 6); if (n < 1 || Math.abs(mx) > 8 || Math.abs(mz) > 8 || Math.abs(yaw) > 1e6 || Math.abs(pitch) > 320 || b < 0 || b > 15) return false; steps += n }
  return steps <= Math.ceil(m.seconds / DT) + 2
}
/** Play a whole round from its log. */
export const replay = (m: Mission, log: number[]): State => {
  const s = begin(m)
  for (let k = 0; k < log.length && !s.done; k += 6) { const i: Input = { mx: log[k + 1], mz: log[k + 2], yaw: log[k + 3], pitch: log[k + 4], buttons: log[k + 5] }; for (let n = 0; n < log[k] && !s.done; n++) step(m, s, i) }
  return s
}
