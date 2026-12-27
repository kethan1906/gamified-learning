/** The river game: boat physics, four missions, landing checks and camera. */
import * as THREE from 'three'
import { loop, play, type Loop } from '../core/audio'
import type { Game, GameOptions, Hud, Tone } from '../core/game'
import { Particles } from '../core/particles'
import { MOODS } from '../core/sky'
import { clamp, damp, DEG, smoothstep } from '../sim/math'
import { bandCurrent, headingVector, newBoat, RR1, RR2, rr2Drift, RR3, RR4, scoreCrossing, scoreRoundTrip, scoreTwoWays, scoreVariable, size, stepBoat, type BoatSample, type BoatState, type Vec } from '../sim/river'
import { f1, type Result } from '../sim/types'
import { buildBoat, VectorTriangle } from './boat'
import { buildRiver, type RiverPlan } from './world'

const plans = (mission: string): RiverPlan & { top: number } => {
  const steady = (u: number) => ({ current: () => u, bands: [u] })
  if (mission === 'rr1') return {
    mood: MOODS.river, width: RR1.width, top: RR1.top, ...steady(RR1.u),
    rocks: [{ x: 58, y: 62, r: 2.6 }, { x: 74, y: 24, r: 3 }, { x: 104, y: 50, r: 8, island: true }, { x: 34, y: 34, r: 2 }, { x: 138, y: 72, r: 2.8 }, { x: 140, y: 22, r: 2.2 }],
    buoys: [0, RR1.length].flatMap((x, i) => [28, 62].map((y) => ({ x, y, color: i ? '#e2571b' : '#0d8a83' }))), jetties: [{ x: -14, far: false, text: 'START', goal: false }, { x: RR1.length + 14, far: true, text: 'TURN ROUND', goal: false }],
  }
  if (mission === 'rr2') return {
    mood: MOODS.dawn, width: RR2.width, top: RR2.top, ...steady(RR2.u), rocks: [{ x: -26, y: 64, r: 2.4 }, { x: 84, y: 40, r: 3 }, { x: 100, y: 92, r: 2.4 }], buoys: [],
    jetties: [{ x: 0, far: false, text: 'START', goal: false }, { x: rr2Drift, far: true, text: 'LAND HERE', goal: true }, { x: 0, far: true, text: 'OPPOSITE POINT', goal: false }],
  }
  if (mission === 'rr3') return {
    mood: MOODS.river, width: RR3.width, top: RR3.top, ...steady(RR3.u), rocks: [{ x: -34, y: 50, r: 2.6 }, { x: 90, y: 60, r: 3 }], buoys: [],
    jetties: [{ x: 0, far: false, text: 'START', goal: false }, { x: 0, far: true, text: 'OPPOSITE POINT', goal: true }],
  }
  return {
    mood: MOODS.storm, width: RR4.width, top: RR4.top, current: bandCurrent, bands: RR4.bands, rocks: [{ x: -52, y: 66, r: 2.6 }, { x: 64, y: 82, r: 3 }, { x: 70, y: 128, r: 2.2 }],
    buoys: [1, 2].flatMap((k) => [-60, -30, 30, 60].map((x) => ({ x, y: (RR4.width / 3) * k, color: '#c79a2e' }))), jetties: [{ x: 0, far: false, text: 'START', goal: false }, { x: 0, far: true, text: 'LAND HERE', goal: true }],
  }
}

export class RiverGame implements Game {
  readonly stage
  readonly controls
  private boat: BoatState
  private current: Vec
  private ground: Vec = [0, 0]
  private time = 0
  private clock = -3.6
  private wave = 0
  private over = 0
  private hits = 0
  private cool = 0
  private flash: Hud['flash'] = null
  private log: BoatSample[] = []
  private legs: BoatSample[][] = []
  private leg = 0
  private turning = false
  private result: Result | null = null
  private readonly model = buildBoat()
  private readonly triangle = new VectorTriangle()
  private readonly spray: Particles
  private readonly wake: Particles
  private readonly eye = new THREE.Vector3()
  private readonly look = new THREE.Vector3()
  private orbit = 0
  private view: number | null = null
  private roll = 0
  private sounds: { motor: Loop; water: Loop }
  private throttle = 0

  static async create(options: GameOptions) {
    const plan = plans(options.mission)
    return new RiverGame(options, plan, await buildRiver(options.stage, plan))
  }

  private constructor(private readonly options: GameOptions, private readonly plan: ReturnType<typeof plans>, private readonly world: Awaited<ReturnType<typeof buildRiver>>) {
    this.stage = options.stage
    this.controls = options.controls
    this.boat = this.launch(0)
    this.current = [plan.current(this.boat.y), 0]
    this.spray = new Particles(this.stage.tier === 'low' ? 50 : 140, '#e8f4f4', 5, 2)
    this.wake = new Particles(this.stage.tier === 'low' ? 60 : 200, '#dcecec', 0, 3.4)
    this.stage.scene.add(this.model.group, this.triangle.group, this.spray.points, this.wake.points)
    this.sounds = { motor: loop('motor'), water: loop('water') }
  }

  /** Every run starts already at cruising speed, so that the clean equations apply from the first metre. */
  private launch(leg: number) {
    const { mission, setup } = this.options
    if (mission === 'rr1') return newBoat(-12, RR1.width / 2, -Math.PI / 2, RR1.top)
    const angle = mission === 'rr2' ? 0 : setup[leg] / DEG
    return newBoat(0, 0, angle, this.plan.top)
  }

  private say(text: string, tone: Tone) { this.flash = { id: (this.flash?.id ?? 0) + 1, text, tone } }
  private sample = (): BoatSample => ({ t: this.time, x: this.boat.x, y: this.boat.y, phi: this.boat.phi, water: [...this.boat.water], current: [...this.current], ground: [this.boat.water[0] + this.current[0], this.boat.water[1] + this.current[1]] })

  update(dt: number) {
    this.controls.update(dt)
    this.wave += dt
    if (this.clock < 0) {
      const before = Math.ceil(-this.clock)
      this.clock += dt
      if (this.clock >= 0) play('go')
      else if (Math.ceil(-this.clock) !== before && before <= 4) play('count')
      return
    }
    this.clock += dt
    const { boat, controls, options: { mission } } = this
    this.current = [this.plan.current(boat.y), 0]
    if (this.over > 0) {
      this.over += dt
      this.ground = stepBoat(boat, { throttle: 0, reverse: 0, steer: 0 }, this.plan.top, [0, 0], dt)
      if (boat.y > this.plan.width + 3 && mission !== 'rr1') boat.water = [boat.water[0] * 0.96, Math.min(0, boat.water[1])]
      if (this.over > 2.6 && this.result) { const r = this.result; this.result = null; this.options.onDone(r) }
      return
    }
    this.time += dt
    // Crossings run at a fixed cruising speed: the question is direction. The brake still works.
    this.throttle = mission === 'rr1' ? controls.throttle : 1 - controls.brake
    const input = { throttle: this.throttle, reverse: mission === 'rr1' ? controls.brake : 0, steer: -controls.steer }
    if (this.legs.length === 0 || mission === 'rr1' || this.leg > 0) this.log.push(this.sample())
    this.ground = stepBoat(boat, input, this.plan.top, this.current, dt)
    this.collide(dt)
    if (mission === 'rr1') this.roundTrip()
    else if (boat.y >= this.plan.width) this.landed()
  }

  private bump(text: string) {
    if (this.cool > 0) return
    this.cool = 1.6
    this.hits++
    play('crash')
    this.say(text, 'bad')
  }

  private collide(dt: number) {
    this.cool -= dt
    const { boat, plan } = this
    for (const r of plan.rocks) {
      const dx = boat.x - r.x, dy = boat.y - r.y, d = Math.hypot(dx, dy), reach = r.r + 1.6
      if (d >= reach) continue
      const n: Vec = [dx / d, dy / d], into = this.ground[0] * n[0] + this.ground[1] * n[1]
      boat.x = r.x + n[0] * reach; boat.y = r.y + n[1] * reach
      if (into < 0) boat.water = [boat.water[0] - into * n[0] * 1.3, boat.water[1] - into * n[1] * 1.3]
      if (into < -1) { this.bump('Hit a rock'); play('splash') }
    }
    const low = this.options.mission === 'rr1' ? 0 : -4, high = plan.width + (this.options.mission === 'rr1' ? 0 : 4)
    if (boat.y < low || boat.y > high) {
      boat.y = clamp(boat.y, low, high)
      if (Math.abs(boat.water[1]) > 1.5 && this.options.mission === 'rr1') this.bump('Ran into the bank')
      boat.water = [boat.water[0] * 0.98, 0]
    }
    boat.x = clamp(boat.x, -150, 250)
  }

  private finish(result: Result) { this.result = result; this.over = 0.001; play('finish'); this.say(result.score >= 50 ? 'Mission complete' : 'Finished', 'good') }

  private roundTrip() {
    const { x } = this.boat
    if (this.leg === 0) {
      if (x < 0) this.log = []
      if (x >= RR1.length) { this.legs.push(this.log); this.log = []; this.leg = 1; this.turning = true; play('gate'); this.say('Now turn round and head upstream. The clock restarts at the orange buoys', 'plain') }
    } else if (this.turning) {
      this.log = []
      if (x <= RR1.length && this.boat.water[0] < -1) { this.turning = false; play('gate') }
    } else if (x <= 0) { play('gate'); this.legs.push(this.log); this.finish(scoreRoundTrip(this.legs[0], this.legs[1], this.options.setup[0], { hits: this.hits })) }
  }

  private landed() {
    const { mission, setup } = this.options
    this.log.push(this.sample())
    play('good')
    const drift = this.boat.x
    if (mission === 'rr3' && this.leg === 0) {
      this.legs.push(this.log)
      this.log = []
      this.leg = 1
      this.say(`Across in ${f1(this.time)} s, drift ${f1(drift)} m. Again, now for the opposite point`, 'good')
      this.boat = this.launch(1)
      this.current = [this.plan.current(0), 0]
      this.time = 0
      this.clock = -3
      this.eye.set(0, 0, 0)
      this.view = null
      this.controls.clear()
      return
    }
    if (mission === 'rr2') this.finish(scoreCrossing(this.log, setup[0], { hits: this.hits }))
    else if (mission === 'rr3') this.finish(scoreTwoWays(this.legs[0], this.log, setup, { hits: this.hits }))
    else this.finish(scoreVariable(this.log, setup[0], { hits: this.hits }))
  }

  render(dt: number) {
    const { boat, stage, world } = this
    const { camera } = stage
    const h = boat.phi + Math.PI, speed = size(boat.water)
    const z = world.toZ(boat.y), bob = 0.07 * Math.sin(this.wave * 1.5 + boat.x * 0.2) + 0.05 * Math.sin(this.wave * 2.3)
    const { group, motor } = this.model
    group.position.set(boat.x, 0.18 + bob + speed * 0.018, z)
    this.roll = damp(this.roll, boat.turn * speed * 0.06, 4, dt)
    group.rotation.set(0, 0, 0)
    group.rotateY(h)
    group.rotateX(-0.018 * speed * (this.over ? 0.3 : 1) + 0.02 * Math.sin(this.wave * 1.9))
    group.rotateZ(-this.roll + 0.025 * Math.sin(this.wave * 1.3))
    motor.rotation.y = -this.controls.steer * 0.08

    const f = new THREE.Vector3(Math.sin(h), 0, Math.cos(h)), right = new THREE.Vector3(-f.z, 0, f.x)
    if (dt > 0 && speed > 1 && this.clock > 0) {
      const back = group.position.clone().addScaledVector(f, -3.6)
      for (let i = 0; i < 2; i++) {
        const side = Math.random() * 2 - 1
        this.wake.emit(back.x + right.x * side * 0.9, 0.16, back.z + right.z * side * 0.9, this.current[0] + right.x * side * 1.1, 0, right.z * side * 1.1, 0.8, 2.6)
      }
      for (const side of [-1, 1]) if (Math.random() < speed / 7) {
        const p = group.position.clone().addScaledVector(f, 1.3).addScaledVector(right, side * 1.05)
        this.spray.emit(p.x, 0.25, p.z, this.ground[0] * 0.4 + right.x * side * 2.6, 1.6 + Math.random() * 1.2, -this.ground[1] * 0.4 + right.z * side * 2.6, 0.22, 0.6)
      }
    }
    this.wake.update(dt, 0.3)
    this.spray.update(dt, 0.55)
    this.triangle.update(boat.x, 1.9, z, boat.water, this.over ? [0, 0] : this.current)

    const tall = camera.aspect < 0.9, swing = this.over > 0 ? (this.orbit += dt * 0.5) : this.clock < 0 ? Math.max(0, -this.clock - 0.9) * 0.5 : 0
    // The camera swings round the boat rather than cutting through it when the boat turns back.
    this.view = this.view === null ? h : this.view + Math.atan2(Math.sin(h - this.view), Math.cos(h - this.view)) * (1 - Math.exp(-dt * 2.6))
    const dir = new THREE.Vector3(Math.sin(this.view + swing), 0, Math.cos(this.view + swing))
    const want = group.position.clone().addScaledVector(dir, tall ? -16 : -11.5).setY(tall ? 7.4 : 5.2)
    const aim = group.position.clone().addScaledVector(f, 5).setY(1.2)
    const first = this.eye.lengthSq() === 0
    if (!first) { const m = new THREE.Vector3(this.ground[0] * dt, 0, -this.ground[1] * dt); this.eye.add(m); this.look.add(m) }
    this.eye.lerp(want, first ? 1 : 1 - Math.exp(-dt * 9))
    this.look.lerp(aim, first ? 1 : 1 - Math.exp(-dt * 6))
    camera.position.copy(this.eye)
    camera.lookAt(this.look)
    const fov = 56 + size(this.ground) * 0.9 + (tall ? 8 : 0)
    camera.fov = first ? fov : damp(camera.fov, fov, 3, dt)
    camera.updateProjectionMatrix()
    stage.blur = smoothstep(9, 16, size(this.ground)) * 0.35
    world.update(camera.position, group.position, this.wave, dt)
    this.sounds.motor.set(this.clock < 0 ? 0.08 : 0.08 + 0.2 * this.throttle, 0.7 + 0.8 * (speed / 8))
    this.sounds.water.set(0.25 + speed * 0.03, 0.9 + speed * 0.05)
    stage.render(dt)
  }

  hud(): Hud {
    const { boat, options: { mission, setup } } = this
    const ground = size(this.ground), angle = boat.phi * DEG
    const stat = (label: string, value: string, tone?: Tone) => ({ label, value, tone })
    const base: Hud = {
      phase: this.over > 0 ? 'done' : this.clock < 0 ? 'count' : 'play', count: this.clock < -3 ? '' : this.clock < 0 ? String(Math.ceil(-this.clock)) : this.clock < 0.8 ? 'GO' : '',
      task: '', speed: { value: ground, max: 14, target: null }, stats: [], flash: this.flash, progress: 0, live: [], vectors: { water: boat.water, current: this.current },
    }
    const t = this.log.length ? this.time - this.log[0].t : 0
    if (mission === 'rr1') {
      base.progress = this.leg === 0 ? clamp(boat.x / RR1.length, 0, 1) / 2 : 1 - clamp(boat.x / RR1.length, 0, 1) / 2
      base.task = this.leg === 0 ? 'Downstream: full throttle, keep clear of the rocks' : this.turning ? 'Turn round to face upstream' : 'Upstream: same engine, slower over the ground'
      base.stats = [stat('Boat in water', `${f1(size(boat.water))} m/s`), stat('River', `${f1(this.current[0])} m/s`), stat('Over ground', `${f1(ground)} m/s`), stat('Leg', this.leg ? 'Upstream' : 'Downstream'), stat('Distance left', `${Math.round(this.leg ? boat.x : RR1.length - boat.x)} m`), stat('Leg time', `${f1(t)} s`)]
    } else {
      const target = mission === 'rr2' ? rr2Drift : 0, fast = mission === 'rr3' && this.leg === 0
      base.progress = clamp(boat.y / this.plan.width, 0, 1)
      base.task = mission === 'rr2' ? 'Cruise is on. Steer only to correct: land at the orange jetty' : fast ? `Challenge A: least time. Bow set to ${Math.round(setup[0])}°` : mission === 'rr3' ? `Challenge B: least drift. Bow set to ${Math.round(setup[1])}°` : `Band ${Math.min(3, Math.floor((clamp(boat.y, 0, RR4.width - 1) / RR4.width) * 3) + 1)} of 3: the river here moves at ${f1(this.current[0])} m/s`
      base.stats = [stat('Bow angle', `${Math.abs(Math.round(angle))}° ${angle > 0.5 ? 'up' : angle < -0.5 ? 'down' : ''}`), stat('River', `${f1(this.current[0])} m/s`), stat('Over ground', `${f1(ground)} m/s`), stat('Drift', `${f1(boat.x)} m`, fast ? 'plain' : Math.abs(boat.x - target) < 6 ? 'good' : 'plain'), stat('Across', `${Math.round(clamp(boat.y, 0, this.plan.width))} / ${this.plan.width} m`), stat('Time', `${f1(t)} s`)]
    }
    const every = this.log.filter((_, i) => i % 24 === 0), t0 = this.log[0]?.t ?? 0
    base.live = [{ label: mission === 'rr1' ? 'speed over ground' : 'drift', unit: mission === 'rr1' ? 'm/s' : 'm', points: every.map((p) => [p.t - t0, mission === 'rr1' ? size(p.ground) : p.x]), target: null, max: mission === 'rr1' ? 14 : 80, min: mission === 'rr1' ? 0 : -40 }]
    return base
  }

  probe() { return { x: this.boat.x, y: this.boat.y, phi: this.boat.phi, leg: this.leg, turning: this.turning, clock: this.clock, dir: headingVector(this.boat.phi) } }
  mute() { this.sounds.motor.set(0); this.sounds.water.set(0) }
  dispose() { this.sounds.motor.stop(); this.sounds.water.stop(); this.controls.dispose(); this.stage.dispose() }
}
