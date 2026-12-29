/** An autopilot. It proves in the tests that every level can be won, and drives the game in browser checks. */
import type { Mission } from './sim'
import { aimAngle, begin, BRACE, DT, EYE, FIRE, FOAM, JUMP, REST, step, targetAt, windAt, zoneAt, type Input, type State } from './sim'
import { BRIDGE, footing, height } from './island'

const q = (x: number) => Math.round(x * 4), clamp = (x: number) => Math.max(-8, Math.min(8, Math.round(x * 8)))
/** The stick that moves in the world direction x, z when the player looks along `yaw` (in quarters of a degree). */
const stick = (x: number, z: number, yaw: number) => { const a = yaw / 4 * Math.PI / 180; return { mx: clamp(x * Math.cos(a) + z * Math.sin(a)), mz: clamp(-(x * Math.sin(a) - z * Math.cos(a))) } }

export const pilot = (m: Mission, s: State, was: Input): Input => {
  const go = (x: number, z: number, buttons = 0, yaw = was.yaw, pitch = 0): Input => ({ ...stick(x, z, yaw), yaw, pitch, buttons }), tap = (b: number) => (was.buttons & b ? 0 : b)
  const goal = m.land ?? (m.zone ? zoneAt(m, 1e9)! : { x: 0, z: 0 }), w = windAt(m, s.y)
  if (s.phase === 'plane') {
    // Jump when the glide from here ends near the goal.
    // The plane's speed carries on for about 90 m, and the wind of every layer adds its own drift.
    const p = m.plane!, high = windAt(m, 9999), low = windAt(m, 100), fall = Math.max(0, s.y - 190) / 42 + 1, dx = high.x * fall + low.x * 14, dz = high.z * fall + low.z * 14
    return go(0, 0, (goal.x - s.x - dx) * p.dx + (goal.z - s.z - dz) * p.dz < 90 && s.t > 0.4 ? tap(JUMP) : 0)
  }
  if (s.phase === 'fall' || s.phase === 'chute') {
    const floor = footing(goal.x, goal.z, 999).y, up = s.y - floor, dx = goal.x - s.x, dz = goal.z - s.z, left = Math.max(0.6, up / (s.phase === 'chute' ? 7 : 40)), chute = s.phase === 'chute'
    let ax = dx / Math.max(1.5, Math.min(left, 6)) - w.x, az = dz / Math.max(1.5, Math.min(left, 6)) - w.z
    const top = chute ? 10 : 16, n = Math.hypot(ax, az); if (n > top) { ax *= top / n; az *= top / n }
    const open = !chute && up < (m.land?.before ? 170 : 230) && (!m.land?.fastest || s.fastest >= m.land.fastest)
    return go(ax / top, az / top, open ? tap(JUMP) : !chute && m.land?.before ? BRACE : 0)
  }
  if (s.phase !== 'ground') return REST
  const zone = zoneAt(m, s.t + 12), shot = (p: [number, number, number], lead: (t: number) => [number, number, number] = () => p): Input | null => {
    const kind = FOAM[s.weapon]; let at = p, up: number | null = null
    for (let k = 0; k < 4; k++) { const far = Math.hypot(at[0] - s.x, at[2] - s.z); up = aimAngle(kind.speed, far, at[1] - s.y - EYE); if (up === null) return null; at = lead(far / (kind.speed * Math.cos(up * Math.PI / 180)) + DT) }
    const yaw = q(Math.atan2(at[0] - s.x, -(at[2] - s.z)) * 180 / Math.PI), pitch = q(up! - s.kick * Math.exp(-DT * 5))
    // Give the view one step to turn before firing.
    return { mx: 0, mz: 0, yaw, pitch, buttons: BRACE | (s.wait <= DT && Math.abs(yaw - was.yaw) < 6 && !(was.buttons & FIRE) && s.kick < 0.8 ? FIRE : 0) }
  }
  if (zone && Math.hypot(s.x - zone.x, s.z - zone.z) > zone.r * 0.75) {
    // Cross the river on the bridge.
    const north = s.z < BRIDGE.z - BRIDGE.d / 2, south = s.z > BRIDGE.z + BRIDGE.d / 2, cross = s.x > -60 && ((south && zone.z < BRIDGE.z - 10) || (north && zone.z > BRIDGE.z + 10) || (!north && !south && Math.abs(s.x - BRIDGE.x) < 6 && height(s.x, s.z) < 4))
    const to = cross ? { x: BRIDGE.x, z: Math.abs(s.x - BRIDGE.x) > 3 && (north || south) ? BRIDGE.z + (south ? 1 : -1) * (BRIDGE.d / 2 + 2) : zone.z } : zone, n = Math.hypot(to.x - s.x, to.z - s.z) || 1
    return go((to.x - s.x) / n, (to.z - s.z) / n, s.grounded && Math.hypot(s.vx, s.vz) < 1 && s.t % 2 < DT ? JUMP : 0)
  }
  const i = s.hit.findIndex((h, k) => !h && !s.balls.some((b) => b.from < 0 && Math.hypot(...[b.x - m.targets![k].x, b.z - m.targets![k].z]) < 200 && b.age < 2.8))
  if (m.targets && i >= 0) { const g = m.targets[i]; if (!s.balls.length || !g.sway) { const hit = shot(targetAt(g, s.t), (t) => targetAt(g, s.t + t)); if (hit) return hit } }
  const foe = s.bots.filter((b) => b.out === null && s.t > b.land).map((b) => ({ b, d: Math.hypot(b.x - s.x, b.z - s.z) })).sort((a, b) => a.d - b.d)[0]
  if (foe && foe.d < 70) { const n = Math.hypot(foe.b.goal[0] - foe.b.x, foe.b.goal[1] - foe.b.z) || 1, vx = (foe.b.goal[0] - foe.b.x) / n * foe.b.speed, vz = (foe.b.goal[1] - foe.b.z) / n * foe.b.speed, hit = shot([foe.b.x, foe.b.y + 1, foe.b.z], (t) => [foe.b.x + vx * t, foe.b.y + 1, foe.b.z + vz * t]); if (hit) return hit }
  return { ...REST, yaw: was.yaw }
}
export const fly = (m: Mission) => { const s = begin(m), log: Input[] = []; let i = { ...REST, yaw: Math.round(s.yaw * 4) }; while (!s.done) { i = pilot(m, s, i); log.push(i); step(m, s, i) } return { state: s, log } }
