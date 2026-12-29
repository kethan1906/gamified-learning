/** One round on the screen. The simulation decides everything; this draws it, smoothly between two steps. */
import * as THREE from 'three'
import { footing, height, place, PLACES } from '../../shared/dropzone/island'
import { begin, DT, EYE, facing, FALL, FOAM, G, MASS, pack, step, targetAt, windAt, zoneAt, type Input, type Mission, type State } from '../../shared/dropzone/sim'
import { loop, play, type Loop } from '../jeeverse/core/audio'
import { Particles } from '../jeeverse/core/particles'
import { activeTier } from '../jeeverse/core/settings'
import { Stage } from '../jeeverse/core/stage'
import { Arrow, clear, glow, Label, mat, vec } from '../topic/diorama'
import { buildPlane, Fighter, SUITS } from './actors'
import type { Pilot } from './input'
import { buildWorld, type World } from './world'

export interface View {
  phase: State['phase']; t: number; height: number; fall: number; open: number; canOpen: boolean; load: number
  weight: number; drag: number; wind: [number, number]; ground: [number, number]; own: [number, number]; yaw: number
  shield: number | null; ammo: number | null; weapon: 0 | 1; recoil: number; place: number | null; rivals: number; hits: number; targets: number
  zone: { far: number; need: number | null; seconds: number; inside: boolean } | null; goal: { far: number; turn: number } | null
  cross: [number, number] | null; map: { x: number; z: number; yaw: number; zone: { x: number; z: number; r: number } | null; next: { x: number; z: number; r: number } | null; dots: [number, number, string][] }
  say: { id: number; text: string; tone: 'good' | 'bad' | 'plain' } | null; left: number; ground2: State['ground']
}

export class Round {
  readonly stage: Stage; readonly state: State; readonly log: Input[] = []
  private readonly me: Fighter; private readonly bots: Fighter[]; private readonly plane = buildPlane(); private world: World | null = null
  private readonly balls: THREE.InstancedMesh[]; private readonly targets: THREE.Group[]; private readonly wall: THREE.Mesh; private readonly dust = new Particles(260, '#f3ead6', 0.6, 2.4); private readonly foam = new Particles(200, '#9fe8ff', 7, 0.4); private readonly streak = new Particles(150, '#ffffff', 0, 0)
  private readonly arrows = { wind: new Arrow('#46b8ff', 0.09, true), own: new Arrow('#ff8a3c', 0.09, true), ground: new Arrow('#ffffff', 0.12, true) }
  private readonly mark: THREE.Mesh; private readonly path: THREE.InstancedMesh; private readonly tags: Label[]
  private readonly air: Loop; private readonly engine: Loop
  private frame = 0; private last = 0; private rest = 0; private time = 0; private seen = 0; private kick = 0; private shake = 0
  private was: { x: number; y: number; z: number; bots: P[] }; private readonly eye = new THREE.Vector3(); private readonly aim = new THREE.Vector3(); private warm = false
  paused = false
  private said: View['say'] = null; private sayId = 0
  onEnd: ((s: State, log: number[]) => void) | null = null
  /** Browser checks can fly the round themselves. */
  auto: ((m: Mission, s: State, was: Input) => Input) | null = null

  constructor(canvas: HTMLCanvasElement, readonly mission: Mission, private readonly pilot: Pilot, private readonly guide: boolean) {
    this.stage = new Stage(canvas, activeTier(), 0.25, 0.25); this.state = begin(mission)
    const { scene } = this.stage, s = this.state
    this.stage.camera.near = 0.3; this.stage.camera.far = 7000
    this.me = new Fighter(SUITS[0], Boolean(mission.zone)); this.bots = s.bots.map((_, i) => new Fighter(SUITS[1 + i % 9], true)); scene.add(this.me.group, ...this.bots.map((b) => b.group)); this.me.bubble.scale.setScalar(1.05); (this.me.bubble.material as THREE.MeshStandardMaterial).opacity = 0.1
    if (mission.plane) scene.add(this.plane.group)
    this.balls = FOAM.map((f, i) => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(f.r, 18, 14), i ? mat('#ff8fb1', { roughness: 0.7 }) : mat('#8ef0ff', { roughness: 0.6, emissive: '#0c6d84' }), 40); m.count = 0; m.frustumCulled = false; m.castShadow = true; scene.add(m); return m })
    this.targets = (mission.targets ?? []).map((t) => {
      const g = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(t.r, 32, 24), mat('#e8532f', { roughness: 0.3 })); ball.castShadow = true; g.add(ball)
      for (const k of [-0.5, 0, 0.5]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(t.r * Math.cos(k) * 1.005, t.r * 0.09, 10, 40).rotateX(Math.PI / 2), mat('#fffaf0')); ring.position.y = t.r * Math.sin(k); g.add(ring) }
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6).translate(0, -0.5, 0), mat('#fdfdf5')); string.position.y = -t.r; string.scale.y = Math.max(0.1, t.y - t.r - Math.max(0, height(t.x, t.z))); g.add(string); scene.add(g); return g
    })
    this.tags = PLACES.map((p) => { const l = new Label(9, 'rgba(23,25,28,.62)'); l.set(p.name); l.sprite.position.set(p.x, (p.id === 'peak' ? 96 : p.y) + 34, p.z); (l.sprite.material as THREE.SpriteMaterial).fog = false; scene.add(l.sprite); return l })
    this.wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 150, 96, 1, true).translate(0, 60, 0), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uTime: { value: 0 } }, vertexShader: 'varying vec2 vUv; varying float vY; void main(){ vUv=uv; vY=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; varying float vY; uniform float uTime; void main(){ float s=sin((vUv.x*520.+vY*.35-uTime*3.))*.5+.5; float a=.20+.16*smoothstep(.7,1.,s); a*=smoothstep(135.,30.,vY); gl_FragColor=vec4(.32,.42,1.,a+.10*smoothstep(4.,0.,abs(vY-6.))); }' })); this.wall.visible = Boolean(mission.zone); this.wall.frustumCulled = false; scene.add(this.wall)
    this.mark = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthTest: false })); this.mark.renderOrder = 8; this.mark.visible = false
    this.path = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff6c9', transparent: true, opacity: 0.85 }), 26); this.path.count = 0; this.path.frustumCulled = false
    scene.add(this.mark, this.path, this.dust.points, this.foam.points, this.streak.points, ...Object.values(this.arrows).map((a) => a.group))
    this.air = loop('rain'); this.engine = loop('motor')
    this.was = this.now()
  }
  private now() { const s = this.state; return { x: s.x, y: s.y, z: s.z, bots: s.bots.map((b) => ({ x: b.x, y: b.y, z: b.z })) } }

  async load() { this.world = await buildWorld(this.stage, this.mission); this.draw(0, 1); this.stage.render(0) }
  start() { this.last = performance.now(); cancelAnimationFrame(this.frame); this.frame = requestAnimationFrame(this.loop) }
  private loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop)
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)); this.last = now
    if (!this.paused) this.advance(dt)
    this.stage.render(this.warm ? dt : 0); this.warm = true
  }
  /** Move the game on by `dt` seconds of real time. */
  advance(dt: number) {
    const s = this.state
    this.rest += dt
    while (this.rest >= DT) {
      this.rest -= DT
      if (s.done) break
      const input = this.auto ? this.auto(this.mission, s, this.log.at(-1) ?? { mx: 0, mz: 0, yaw: Math.round(s.yaw * 4), pitch: 0, buttons: 0 }) : this.pilot.read(DT)
      if (this.auto) { this.pilot.yaw = input.yaw / 4; if (s.phase === 'ground') this.pilot.pitch = input.pitch / 4 }
      this.was = this.now(); step(this.mission, s, input); this.log.push(input); this.happen()
      if (s.done) { this.end(); break }
    }
    this.draw(dt, s.done ? 1 : this.rest / DT)
  }
  /** The match clock ran out: hand in what has been played so far. */
  stop() { if (this.state.done) return; this.paused = true; this.onEnd?.(this.state, pack(this.log)); this.onEnd = null }
  private end() { const s = this.state, out = s.phase === 'out'; play(out ? 'fail' : 'finish'); this.say(s.why, out ? 'bad' : 'good'); setTimeout(() => this.onEnd?.(s, pack(this.log)), 1500) }
  private say(text: string, tone: 'good' | 'bad' | 'plain' = 'plain') { this.said = { id: ++this.sayId, text, tone } }
  private puff(x: number, y: number, z: number, n: number, speed: number, p = this.dust, size = 1.1) { for (let k = 0; k < n; k++) { const a = k * 2.4, v = speed * (0.4 + (k % 5) * 0.15); p.emit(x, y + 0.2, z, Math.cos(a) * v, 0.4 + (k % 3) * speed * 0.25, Math.sin(a) * v, size, 0.7 + (k % 4) * 0.15) } }

  /** Sound, dust and words for what the last step did. */
  private happen() {
    const s = this.state
    for (; this.seen < s.events.length; this.seen++) {
      const e = s.events[this.seen], at = e.at ?? [s.x, s.y, s.z]
      if (e.kind === 'jump') { play('go'); this.say('Free fall') }
      if (e.kind === 'open') { play('cork'); this.shake = 0.5; this.say('Canopy open: drag now beats your weight, so you slow down') }
      if (e.kind === 'land') { play('gate'); this.puff(at[0], at[1], at[2], 22, 3); this.say(this.mission.land ? `Landed ${s.landing!.far.toFixed(1)} m from the centre` : 'On the ground', 'good') }
      if (e.kind === 'hard') { play('crash'); this.shake = 1; this.puff(at[0], at[1], at[2], 40, 6) }
      if (e.kind === 'fire') { play(e.n ? 'cork' : 'drop'); this.kick = e.n ? 0.5 : 0.18; const d = facing(s.yaw, s.pitch); this.puff(s.x + d[0], s.y + EYE + d[1], s.z + d[2], 6, 1.6, this.foam, 0.4) }
      if (e.kind === 'hit') { play('good'); this.puff(at[0], at[1], at[2], 30, 6, this.foam, 0.8); if (this.mission.targets) this.say(`Hit: ${s.hits} of ${this.mission.targets.length}`, 'good') }
      if (e.kind === 'miss') this.puff(at[0], Math.max(at[1], 0), at[2], 6, 2, this.foam, 0.5)
      if (e.kind === 'bot-out') { this.puff(at[0], at[1], at[2], 34, 7, this.foam, 1); if (e.n) { play('medal'); this.say('Bubble popped', 'good') } }
      if (e.kind === 'hurt') { play('bad'); this.shake = 0.6; this.say('Hit by foam: its momentum pushes you', 'bad') }
      if (e.kind === 'storm') { play('count'); this.say('You are outside the safe zone', 'bad') }
    }
  }

  private draw(dt: number, k: number) {
    const s = this.state, m = this.mission, w = this.was, x = w.x + (s.x - w.x) * k, y = w.y + (s.y - w.y) * k, z = w.z + (s.z - w.z) * k, { camera, scene } = this.stage, inAir = s.phase === 'fall' || s.phase === 'chute', floor = footing(x, z, y + 1).y
    this.time += dt
    const yaw = this.pilot.yaw, pitch = this.pilot.pitch, rad = Math.PI / 180, speed = Math.hypot(s.vx, s.vz)
    // The player
    this.me.group.position.set(x, y, z); this.me.group.rotation.y = -yaw * rad; this.me.group.visible = s.phase !== 'plane'
    const wind = windAt(m, y), side = (s.vx - wind.x) * Math.cos(yaw * rad) + (s.vz - wind.z) * Math.sin(yaw * rad)
    this.me.pose(dt, { speed: s.phase === 'ground' && s.grounded && s.ground !== 'ice' ? speed : 0, air: s.phase === 'fall' ? 1 : 0, open: s.phase === 'chute' ? s.open : 0, aim: s.phase === 'ground' && (m.targets || m.bots) ? pitch * rad : null, sway: -side / 10, time: this.time })
    this.me.bubble.visible = Boolean(m.zone) && s.phase === 'ground'
    if (s.phase === 'plane' || this.plane.group.position.y) { const p = m.plane; if (p) { const t = s.t - DT * (1 - k); this.plane.group.position.set(p.x + p.dx * p.speed * t, p.y + 1.5, p.z + p.dz * p.speed * t); this.plane.group.rotation.y = -Math.atan2(p.dx, -p.dz); this.plane.group.rotation.z = Math.sin(this.time * 0.8) * 0.03; this.plane.spin(dt) } }
    // Rivals
    s.bots.forEach((b, i) => {
      const f = this.bots[i], q = w.bots[i], bx = q.x + (b.x - q.x) * k, by = q.y + (b.y - q.y) * k, bz = q.z + (b.z - q.z) * k, gone = b.out === null ? 0 : s.t - b.out
      f.group.visible = gone < 3.5; if (!f.group.visible) return
      // A popped rival floats back up to the plane on a parachute-shaped balloon.
      f.group.position.set(bx, by + gone * gone * 5, bz); f.group.rotation.y = -b.yaw * rad; f.bubble.visible = b.out === null && s.t > b.land
      ;(f.bubble.material as THREE.MeshStandardMaterial).opacity = 0.08 + 0.07 * Math.max(0, b.bubble)
      f.pose(dt, { speed: s.t > b.land && !gone ? b.speed : 0, air: 0, open: s.t < b.land || gone ? 1 : 0, aim: s.t > b.land ? 0.05 : null, sway: 0, time: this.time + i })
    })
    // Balls and targets
    const mx = new THREE.Matrix4(), at = [0, 0]; for (const b of s.balls) { const back = DT * (1 - k); if (at[b.kind] < 40) this.balls[b.kind].setMatrixAt(at[b.kind]++, mx.makeTranslation(b.x - b.vx * back, b.y - b.vy * back, b.z - b.vz * back)) }
    this.balls.forEach((o, i) => { o.count = at[i]; o.instanceMatrix.needsUpdate = true })
    this.targets.forEach((g, i) => { const p = targetAt(m.targets![i], s.t); g.position.set(...p); g.visible = !s.hit[i]; g.rotation.y = this.time * 0.6 })
    // The zone
    const zone = zoneAt(m, s.t); if (zone) { this.wall.position.set(zone.x, 0, zone.z); this.wall.scale.set(zone.r, 1, zone.r); (this.wall.material as THREE.ShaderMaterial).uniforms.uTime.value = this.time }
    // Velocity arrows and where you come down if you let go
    const show = s.phase === 'chute' && s.open > 0.6, c = vec(x, y - 1.2, z), scale = 0.55; for (const a of Object.values(this.arrows)) a.group.visible = false
    if (show) { const v = (a: number, b: number) => c.clone().add(vec(a * scale, 0, b * scale)); this.arrows.wind.set(c, v(wind.x, wind.z)); this.arrows.own.set(v(wind.x, wind.z), v(s.vx, s.vz)); this.arrows.ground.set(c.clone().setY(c.y - 0.25), v(s.vx, s.vz).setY(c.y - 0.25)) }
    this.mark.visible = inAir && y - floor > 6
    if (this.mark.visible) { let px = x, py = y, pz = z; const drop = s.phase === 'chute' ? FALL.chute : FALL.chute, still = s.phase === 'chute'; for (let n = 0; n < 300 && py > footing(px, pz, py + 1).y; n++) { const u = windAt(m, py); px += (still ? s.vx : u.x) * 0.4; pz += (still ? s.vz : u.z) * 0.4; py -= drop * 0.4 } this.mark.position.set(px, Math.max(0, footing(px, pz, py + 3).y) + 0.4, pz); this.mark.scale.setScalar(1 + (y - floor) / 60) }
    // The first part of the ball's path, on the levels that teach it
    this.path.count = 0
    if (this.guide && s.phase === 'ground' && (m.targets || m.bots) && !s.done) { const f = FOAM[s.weapon], d = facing(yaw, pitch + s.kick); for (let n = 0; n < 26; n++) { const t = (n + 1) * 0.045; this.path.setMatrixAt(n, mx.makeTranslation(x + d[0] * (1 + f.speed * t), y + EYE + d[1] * (1 + f.speed * t) - G * t * t / 2, z + d[2] * (1 + f.speed * t))) } this.path.count = 26; this.path.instanceMatrix.needsUpdate = true }
    // Camera
    this.kick *= Math.exp(-dt * 9); this.shake *= Math.exp(-dt * 5)
    const look = facing(yaw, s.phase === 'ground' ? pitch : Math.min(20, pitch)), plane = s.phase === 'plane', far = plane ? 26 : s.phase === 'chute' ? 13 : s.phase === 'fall' ? 7.5 : 4.6 + this.kick, up = plane ? 5 : s.phase === 'chute' ? 4.5 : s.phase === 'fall' ? 1.8 : 1.95, right = s.phase === 'ground' ? 0.95 : 0
    const cy = Math.cos(yaw * rad), sy = Math.sin(yaw * rad), want = vec(x - look[0] * far + cy * right, y + up - look[1] * far, z - look[2] * far + sy * right); want.y = Math.max(want.y, Math.max(0, height(want.x, want.z)) + 0.5)
    const blend = this.warm && !s.done ? 1 - Math.exp(-dt * (s.phase === 'ground' ? 40 : 9)) : this.warm ? 1 - Math.exp(-dt * 3) : 1
    this.eye.lerp(want, blend); camera.position.copy(this.eye); const quick = s.phase === 'fall' ? Math.min(1, -s.vy / 50) : 0
    if (this.shake > 0.01) camera.position.add(vec(Math.sin(this.time * 61), Math.sin(this.time * 47), Math.sin(this.time * 53)).multiplyScalar(this.shake * 0.12))
    this.aim.copy(this.eye).add(vec(...look).multiplyScalar(50)); if (s.phase !== 'ground') this.aim.set(x + look[0] * 20, y + 1 + look[1] * 20, z + look[2] * 20); camera.lookAt(this.aim)
    const fov = (camera.aspect < 1 ? 74 : 62) + quick * 14; if (Math.abs(camera.fov - fov) > 0.1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 5 + (this.warm ? 0 : 1)); camera.updateProjectionMatrix() } this.stage.blur = quick * 0.5
    // Air rushing past, and the wind you can see
    if (dt && inAir) for (let n = 0; n < 2; n++) { const a = Math.random() * 6.28, r = 3 + Math.random() * 7; this.streak.emit(x + Math.cos(a) * r, y - 6 - Math.random() * 8, z + Math.sin(a) * r, wind.x, 0, wind.z, 0.12, 0.8) }
    this.dust.update(dt); this.foam.update(dt); this.streak.update(dt, 0.8)
    this.tags.forEach((l) => { const d = camera.position.distanceTo(l.sprite.position); l.sprite.visible = d > 120; const n = Math.min(34, Math.max(5, d * 0.032)), h = l.sprite.scale; h.multiplyScalar(n / h.y) })
    this.air.set(inAir ? Math.min(1, Math.hypot(s.vx - wind.x, s.vy, s.vz - wind.z) / 45) : 0.04, 1); this.engine.set(plane ? 0.35 : 0, 1.4)
    this.world?.update(dt, this.time, camera.position); this.world?.sky.follow(vec(x, floor, z), this.time)
    camera.updateMatrixWorld(); void scene
  }

  /** Numbers for the overlay. */
  view(): View {
    const s = this.state, m = this.mission, wind = windAt(m, s.y), floor = Math.max(0, footing(s.x, s.z, s.y + 1).y), zone = zoneAt(m, s.t), next = m.zone?.find((z, i) => z.t > s.t && z.r < (m.zone![i - 1]?.r ?? 1e9)) ?? null, inAir = s.phase === 'fall' || s.phase === 'chute'
    const goal = m.land && !s.landing ? m.land : null, d = facing(s.yaw, s.pitch + s.kick), p = vec(s.x + d[0] * 45, s.y + EYE + d[1] * 45, s.z + d[2] * 45).project(this.stage.camera), aim = s.phase === 'ground' && (m.targets || m.bots) && !s.done
    const target = next ?? zone, out = zone ? Math.hypot(s.x - zone.x, s.z - zone.z) - zone.r : 0, far = target ? Math.max(0, Math.hypot(s.x - target.x, s.z - target.z) - target.r) : 0, seconds = next ? next.t - s.t : 0
    const drag = inAir ? Math.max(0, s.load) * MASS * G : 0
    return {
      phase: s.phase, t: s.t, height: Math.max(0, s.y - floor), fall: Math.max(0, -s.vy), open: s.open, canOpen: s.phase === 'fall' && s.t - s.jumpedAt! > 0.5, load: s.load, weight: MASS * G, drag, wind: [wind.x, wind.z], ground: [s.vx, s.vz], own: [s.vx - wind.x, s.vz - wind.z], yaw: this.pilot.yaw,
      shield: m.zone ? Math.max(0, s.shield) : null, ammo: m.targets || m.bots ? s.ammo : null, weapon: s.weapon, recoil: s.recoil, place: m.bots ? s.place : null, rivals: s.bots.filter((b) => b.out === null).length, hits: s.hits, targets: m.targets?.length ?? 0,
      zone: zone && target && !inAir && s.phase !== 'plane' ? { far, need: next && far > 0 ? far / Math.max(0.1, seconds) : null, seconds, inside: out <= 0 } : null, goal: goal && { far: Math.hypot(goal.x - s.x, goal.z - s.z), turn: (Math.atan2(goal.x - s.x, -(goal.z - s.z)) * 180 / Math.PI - this.pilot.yaw + 540) % 360 - 180 },
      cross: aim && p.z < 1 ? [(p.x + 1) / 2, (1 - p.y) / 2] : null,
      map: { x: s.x, z: s.z, yaw: this.pilot.yaw, zone, next, dots: [...(m.land ? [[m.land.x, m.land.z, '#ffd43b'] as [number, number, string]] : []), ...(m.targets ?? []).flatMap((t, i) => { const q = targetAt(t, s.t); return s.hit[i] ? [] : [[q[0], q[2], '#ff7a59'] as [number, number, string]] }), ...s.bots.flatMap((b) => (b.out === null ? [[b.x, b.z, '#ffffff'] as [number, number, string]] : []))] },
      say: this.said, left: Math.max(0, m.seconds - s.t), ground2: s.ground,
    }
  }
  dispose() { cancelAnimationFrame(this.frame); this.onEnd = null; this.air.stop(); this.engine.stop(); this.stage.dispose() }
}
interface P { x: number; y: number; z: number }
/** Look towards the goal from the start, and down while there is a long way to fall. */
export const firstLook = (m: Mission): [number, number] => (m.stand ? [m.stand.yaw, 0] : [Math.atan2(m.plane!.dx, -m.plane!.dz) * 180 / Math.PI, -32])
export { clear, glow, place }
