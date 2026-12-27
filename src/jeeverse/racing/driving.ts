/** The driving game: runs the car model on the track, watches the mission's rules, records samples and drives the camera. */
import * as THREE from 'three'
import { loop, play, type Loop } from '../core/audio'
import type { Game, GameOptions, Hud, Tone } from '../core/game'
import { STEP } from '../core/game'
import { Particles } from '../core/particles'
import { settings } from '../core/settings'
import { signTexture } from '../core/textures'
import { CAR_SETUP, hitBarrier, newCar, stepCar, type CarInput, type CarSetup, type CarState } from '../sim/car'
import { needed, scoreBraking, scoreConstantAcceleration, scoreConstantVelocity, scoreDisplacement, VR1, VR2, VR3, VR4, VR4_DISPLACEMENT, type DriveSample, type StopRun } from '../sim/driving'
import { clamp, damp, lerp } from '../sim/math'
import type { Road } from '../sim/road'
import { f1, type Result } from '../sim/types'
import { BARRIER_GAP, layoutFor, VR1_START, VR2_STARTS, VR3_LINES, type Layout } from './layouts'
import { Vehicle } from './vehicle'
import { buildWorld, type RoadWorld } from './world'

const TRAFFIC_COLORS = ['#d8d5cc', '#2f5d7c', '#6a6f74', '#8a2f22', '#c79a2e', '#27443a']
interface Other { clear: number; car: CarState; s: number; lane: number; v: number; body: Vehicle }

export class DrivingGame implements Game {
  readonly stage
  readonly controls
  private car: CarState
  private setup: CarSetup = { ...CAR_SETUP }
  private road: Road
  private s: number
  private lateral = 0
  private grade = 0
  private y = 0
  private driven = 0
  private time = 0
  private clock = -3.6                                   // counts up; driving starts at 0
  private over = 0
  private marks = { hits: 0, missed: 0 }
  private hitCool = 0
  private gatesPassed = 0
  private flash: Hud['flash'] = null
  private trail: DriveSample[] = []                      // everything, for the live graphs
  private input: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: false }
  private result: Result | null = null
  private shake = 0
  private look = new THREE.Vector3()
  private eye = new THREE.Vector3()
  private orbit = 0
  private sounds: { motor: Loop; tyres: Loop; rain: Loop | null }
  private smoke: Particles
  // Mission state
  private run: DriveSample[] = []
  private runs: DriveSample[][] = []
  private stops: StopRun[] = []
  private leg = 0
  private hold = 0
  private barriers: { arm: THREE.Group; open: number }[] = []
  private onRoute = [0, 0]
  private closest = Infinity
  private ghostAt = -1

  static async create(options: GameOptions) {
    const layout = layoutFor(options.mission)
    const tier = options.stage.tier
    const [world, body, ghost, ...cars] = await Promise.all([
      buildWorld(options.stage, layout), Vehicle.create(tier), options.mission === 'vr1' || options.mission === 'vr2' ? Vehicle.create(tier, { ghost: '#3fe0d0', low: true }) : null,
      ...layout.traffic.map((_, i) => Vehicle.create(tier, { low: true, color: TRAFFIC_COLORS[i % TRAFFIC_COLORS.length] })),
    ])
    return new DrivingGame(options, layout, world, body, ghost, cars)
  }

  private constructor(private readonly options: GameOptions, private readonly layout: Layout, private readonly world: RoadWorld, private readonly body: Vehicle, private readonly ghost: Vehicle | null, cars: Vehicle[]) {
    this.stage = options.stage
    this.controls = options.controls
    const { scene, tier } = this.stage
    this.road = layout.roads[0]
    this.s = layout.start
    const p = this.road.at(this.s, layout.lane)
    this.car = newCar(p.x, p.z, Math.atan2(p.tx, p.tz))
    scene.add(body.group)
    if (ghost) scene.add(ghost.group)
    this.traffic = layout.traffic.map((t, i) => { scene.add(cars[i].group); return { clear: 0, car: newCar(0, 0, 0, Math.abs(t.v)), s: t.s, lane: t.lane, v: t.v, body: cars[i] } })
    this.smoke = new Particles(tier === 'low' ? 30 : 90, layout.style === 'rain' ? '#cfd8dc' : '#b9b2a8', -0.4, 3)
    scene.add(this.smoke.points)
    if (layout.style === 'city') {
      const beam = new THREE.SpotLight('#eaf0ff', 260, 70, 0.42, 0.7, 1.6)
      beam.position.set(0, 0.8, 2.1)
      beam.target.position.set(0, -0.4, 20)
      body.group.add(beam, beam.target)
    }
    this.sounds = { motor: loop('electric'), tyres: loop('tyres'), rain: layout.style === 'rain' ? loop('rain') : null }

    const { mission, setup } = options
    if (mission === 'vr1') this.setup = { ...CAR_SETUP, drive: 5 }
    if (mission === 'vr2') this.setup = { ...CAR_SETUP, drive: setup[0] }
    if (mission === 'vr3') { this.setup = { ...CAR_SETUP, coast: 0, brake: VR3[0].decel, top: VR3[0].u }; this.paintStops() }
    this.follow()
    this.place(true)
  }
  private readonly traffic: Other[]

  /** Your predicted braking points, painted on the road, and the barriers they are meant to beat. */
  private paintStops() {
    const { scene } = this.stage
    const stripe = (s: number, depth: number, color: string, text: string) => {
      const p = this.road.at(s)
      const turn = Math.atan2(p.tx, p.tz)
      const line = new THREE.Mesh(new THREE.PlaneGeometry(14, depth).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }))
      line.position.set(p.x, 0.09, p.z)
      line.rotation.y = turn
      const label = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: signTexture([text], color, '#fff', 512, 180), transparent: true, opacity: 0.95 }))
      const q = this.road.at(s - 2.4, -3.5)
      label.position.set(q.x, 0.1, q.z)
      label.rotation.y = turn + Math.PI
      scene.add(line, label)
    }
    VR3_LINES.forEach((s, i) => {
      stripe(s, 0.9, '#c8281c', 'STOP LINE')
      stripe(s - this.options.setup[i], 0.7, '#0d7d74', `YOUR ${Math.round(this.options.setup[i])} m`)
      const p = this.road.at(s + BARRIER_GAP)
      const arm = new THREE.Group()
      const board = new THREE.Mesh(new THREE.BoxGeometry(14, 0.9, 0.18), new THREE.MeshStandardMaterial({ map: signTexture(['///////// STOP /////////'], '#c8281c', '#fff', 2048, 132), roughness: 0.6, emissive: '#c8281c', emissiveIntensity: 0.25 }))
      board.position.set(-7, 1, 0)
      arm.add(board)
      arm.position.set(p.x + 7.6, 0, p.z)
      scene.add(arm)
      this.barriers.push({ arm, open: 0 })
    })
  }

  private say(text: string, tone: Tone) { this.flash = { id: (this.flash?.id ?? 0) + 1, text, tone } }
  private sample = (): DriveSample => ({ t: this.time, v: this.car.v, a: this.car.a, d: this.driven, x: this.car.x, z: this.car.z })

  /** Which road the car is on, and how far along. */
  private follow() {
    let best = Infinity
    this.layout.roads.forEach((road, i) => {
      const p = road.project(this.car.x, this.car.z)
      const gap = Math.abs(p.lateral) + (p.s <= 0 || p.s >= road.length ? p.gap : 0) + (road === this.road ? -0.5 : 0)
      if (gap < best) {
        best = gap
        if (road !== this.road && i !== undefined) this.road = road
        this.s = p.s; this.lateral = p.lateral; this.grade = p.grade * (Math.cos(this.car.heading - Math.atan2(p.tx, p.tz)) < 0 ? -1 : 1); this.y = p.y
      }
    })
  }

  update(dt: number) {
    this.controls.update(dt)
    if (this.clock < 0) {
      const before = Math.ceil(-this.clock)
      this.clock += dt
      if (this.clock >= 0) play('go')
      else if (Math.ceil(-this.clock) !== before && before <= 4) play('count')
      return
    }
    this.clock += dt
    if (this.over > 0) { this.finishing(dt); return }
    this.time += dt
    const c = this.controls
    this.input = { throttle: c.throttle, brake: c.brake, steer: c.steer * settings.get().steering, handbrake: c.handbrake }
    this.rules(dt)
    this.advance(dt)
    if (this.trail.length === 0 || this.time - this.trail[this.trail.length - 1].t > 0.05) this.trail.push(this.sample())
  }

  private advance(dt: number) {
    const [x, z] = [this.car.x, this.car.z]
    stepCar(this.car, this.input, this.setup, this.grade, dt)
    // Hands off the wheel, the car straightens along the road. It changes direction only, never speed.
    if (Math.abs(this.input.steer) < 0.05 && !this.input.handbrake) {
      const t = this.road.at(this.s + this.car.v * 0.15), off = Math.atan2(t.tx, t.tz) - this.car.heading, turn = Math.atan2(Math.sin(off), Math.cos(off))
      if (Math.abs(turn) < 0.9) this.car.heading += turn * (1 - Math.exp(-dt * 2.4)) * Math.min(1, this.car.v / 6)
    }
    this.driven += Math.hypot(this.car.x - x, this.car.z - z)
    this.follow()
    this.hitCool -= dt
    this.collide(dt)
  }

  private bump(text: string) {
    this.shake = 1
    if (this.hitCool > 0) return
    this.hitCool = 1.5
    this.marks.hits++
    play('crash')
    this.say(text, 'bad')
  }

  private collide(dt: number) {
    const inPlaza = this.layout.style === 'alpine' && [[0, 0, 15], [VR4.east, -VR4.north, 17]].some(([x, z, r]) => Math.hypot(this.car.x - x, this.car.z - z) < r)
    if (!inPlaza) {
      const t = this.road.at(this.s)
      const lost = hitBarrier(this.car, this.lateral, this.road.halfWidth - 0.15, t.tx, t.tz)
      if (lost > 0.4) this.bump('Barrier contact')
    }
    for (const o of this.traffic) {
      o.s += o.v * dt
      if (o.v < 0 && o.s < this.s - 60) o.s = this.s + 330 + (o.lane > 3 ? 60 : 0)
      const ds = this.s - o.s, dl = this.lateral - o.lane
      o.clear -= dt
      if (o.clear > 0 || Math.abs(ds) > 4.5 || Math.abs(dl) > 1.95) continue
      this.bump('Collision: velocity changed in an instant')
      const push = 4.5 - Math.abs(ds) < (1.95 - Math.abs(dl)) * 2
      if (push && o.v < 0) {
        // Head-on: a hard knock, then the other car is let through so that nobody stays pinned.
        this.car.v *= 0.3
        o.clear = 3
      } else if (push && ds < 0) { this.car.v = Math.min(this.car.v, o.v * 0.8); o.s += 0.6 } else {
        const t = this.road.at(this.s), shove = (dl < 0 ? -1 : 1) * (1.96 - Math.abs(dl))
        this.car.x -= t.tz * shove; this.car.z += t.tx * shove
        this.car.v *= 0.86
      }
    }
    const next = this.layout.gates[this.gatesPassed]
    if (next && this.s >= next.s) { this.world.pass(this.gatesPassed++); play('gate') }
  }

  // ---- Mission rules -------------------------------------------------------------------------------------------

  private rules(dt: number) {
    const { mission } = this.options
    if (mission === 'vr1') this.constantVelocity(dt)
    else if (mission === 'vr2') this.constantAcceleration(dt)
    else if (mission === 'vr3') this.braking(dt)
    else this.displacement()
  }

  private finish(result: Result) { this.result = result; this.over = 0.001; play('finish'); this.say(result.score >= 50 ? 'Mission complete' : 'Finished', 'good') }

  private constantVelocity(dt: number) {
    const x = this.s - VR1_START
    if (x < 0) return
    if (this.ghostAt < 0) { this.ghostAt = 0; this.say('Zone open. Stay beside the hologram', 'plain') }
    this.ghostAt += VR1.v * dt
    this.run.push(this.sample())
    if (x >= VR1.length) this.finish(scoreConstantVelocity(this.run, this.options.setup[0], this.marks))
  }

  private constantAcceleration(dt: number) {
    const zone = VR2[this.leg]
    const from = VR2_STARTS[this.leg]
    if (this.s < from) {
      // Autopilot brings the car to the gate at exactly u, so that each stretch starts from known values.
      const room = Math.max(0.5, from - this.s - 4)
      this.setup = { ...this.setup, drive: 9, brake: 9 }
      const a = clamp((zone.u ** 2 - this.car.v ** 2) / (2 * room), -8, 8)
      const settle = Math.abs(zone.u - this.car.v) < 0.4 ? (zone.u - this.car.v) * 3 : a
const idle = 0.13 * 9                         // least pedal that cancels rolling drag
      this.input = { ...this.input, throttle: clamp(settle / 9, 0.13, 1), brake: settle < idle ? (idle - settle) / 9 : 0, handbrake: false }
      this.run = []
      this.ghostAt = -1
      return
    }
    if (!this.run.length) {
      this.setup = { ...this.setup, drive: this.options.setup[this.leg], brake: 6, coast: 0.5 }
      this.car.v = zone.u
      this.ghostAt = 0
      this.say('Hold the pedal down, and hold it steady', 'plain')
    }
    this.ghostAt += dt
    this.run.push(this.sample())
    if (this.s < from + zone.s) return
    this.runs.push(this.run)
    this.run = []
    this.ghostAt = -1
    const off = this.car.v - zone.v
    this.say(Math.abs(off) < 1 ? `${f1(this.car.v)} m/s: on target` : `${f1(this.car.v)} m/s: ${f1(Math.abs(off))} ${off > 0 ? 'over' : 'under'}`, Math.abs(off) < 1 ? 'good' : 'warn')
    if (++this.leg === VR2.length) this.finish(scoreConstantAcceleration(this.runs, this.options.setup, this.marks))
  }

  private braking(dt: number) {
    const task = VR3[this.leg], line = VR3_LINES[this.leg]
    this.barriers.forEach((b, i) => { b.open = damp(b.open, i < this.leg ? 1 : 0, 3, dt); b.arm.rotation.z = -b.open * 1.35 })
    if (this.hold > 0) {
      this.input = { throttle: 0, brake: 1, steer: 0, handbrake: true }
      this.hold -= dt
      if (this.hold > 0) return
      if (++this.leg === VR3.length) return this.finish(scoreBraking(this.stops, this.options.setup, this.marks))
      this.setup = { ...this.setup, brake: VR3[this.leg].decel, top: VR3[this.leg].u, grip: 0.8 }
      this.say(`Next: ${VR3[this.leg].u} m/s on a ${VR3[this.leg].surface}`, 'plain')
      return
    }
    const nose = this.s + 2.2
    if (this.run.length || (this.input.brake > 0.3 && this.car.v > 4 && line - nose < 220)) this.run.push(this.sample())
    const crashed = nose >= line + BARRIER_GAP - 0.4
    if (crashed) { this.car.v = 0; this.car.a = 0; this.bump('Too late: you hit the barrier') }
    if (crashed || (this.run.length > 2 && this.car.v === 0)) {
      while (this.run.length < 2) this.run.push({ ...this.sample(), t: this.time + this.run.length * STEP, v: task.u })
      const gap = line - nose
      this.stops.push({ run: this.run, gap, crashed })
      this.run = []
      this.hold = 1.8
      if (!crashed) { play('good'); this.say(`Stopped ${f1(Math.abs(gap))} m ${gap >= 0 ? 'before' : 'past'} the line`, Math.abs(gap) < 4 ? 'good' : 'warn') }
    }
  }

  private displacement() {
    this.run.push(this.sample())
    const taken = this.layout.roads.indexOf(this.road)
    if (this.s > 90 && this.s < this.road.length - 60) this.onRoute[taken]++
    const d = Math.hypot(this.car.x - VR4.east, this.car.z + VR4.north)
    if (d < 13 && (d < 2.5 || d > this.closest + 0.05)) {
      const roads = this.layout.roads.map((r) => r.samples.filter((_, i) => i % 5 === 0).map((p) => [p.x, p.z] as [number, number]))
      this.finish(scoreDisplacement(this.run, this.options.setup[0], this.layout.roads.map((r, i) => ({ name: this.layout.names[i], length: r.length - 30 })), this.onRoute[1] > this.onRoute[0] ? 1 : 0, roads, this.marks))
    }
    this.closest = d < 13 ? Math.min(this.closest, d) : Infinity
  }

  private finishing(dt: number) {
    this.over += dt
    this.input = { throttle: 0, brake: 0.7, steer: clamp((this.layout.lane - this.lateral) * 0.12, -0.3, 0.3), handbrake: false }
    this.setup = { ...this.setup, brake: 9, grip: 1 }
    if (this.layout.style === 'alpine') this.input.steer = 0
    this.advance(dt)
    if (this.over > 2.6 && this.result) { const r = this.result; this.result = null; this.options.onDone(r) }
  }

  // ---- Drawing -------------------------------------------------------------------------------------------------

  private place(snap: boolean) {
    const { camera } = this.stage
    const { car } = this
    const f = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading))
    const tall = camera.aspect < 0.9
    const back = (tall ? 9.5 : 6.4) + car.v * 0.02 + clamp(car.a, -6, 6) * 0.09, up = tall ? 3.6 : 2.15
    if (this.over > 0 || this.clock < -0.9) this.orbit += this.over > 0 ? 0.011 : 0
    const angle = this.over > 0 ? this.orbit * 1.2 : this.clock < 0 ? Math.max(0, -this.clock - 0.9) * 0.55 : 0
    const dir = f.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle)
    const want = new THREE.Vector3(car.x, this.y + up - Math.sin(Math.min(angle, 1.5)) * 0.9, car.z).addScaledVector(dir, -back)
    const aim = new THREE.Vector3(car.x, this.y + 1.05, car.z).addScaledVector(f, 5 * (1 - Math.min(1, angle)))
    return { want, aim, snap }
  }

  render(dt: number) {
    const { car, stage } = this
    const { camera } = stage
    this.body.update(car, this.y + 0.06, this.grade, this.input.brake > 0.05 || this.input.handbrake, dt)
    for (const o of this.traffic) {
      const p = this.layout.roads[0].at(o.s, o.lane)
      Object.assign(o.car, { x: p.x, z: p.z, heading: Math.atan2(p.tx, p.tz) + (o.v < 0 ? Math.PI : 0) })
      o.body.group.visible = o.s > 0 && o.s < this.layout.roads[0].length && Math.abs(o.s - this.s) < 380
      if (o.body.group.visible) o.body.update(o.car, p.y + 0.06, 0, false, dt)
    }
    if (this.ghost) {
      const vr1 = this.options.mission === 'vr1', zone = VR2[Math.min(this.leg, 1)], a = needed(zone)
      const s = vr1 ? VR1_START + Math.max(0, this.ghostAt) : VR2_STARTS[Math.min(this.leg, 1)] + zone.u * Math.max(0, this.ghostAt) + 0.5 * a * Math.max(0, this.ghostAt) ** 2
      const p = this.road.at(s, -5.25)
      this.ghost.group.visible = !this.over && (vr1 || s < VR2_STARTS[Math.min(this.leg, 1)] + zone.s + 5)
      this.ghost.update({ ...car, x: p.x, z: p.z, heading: Math.atan2(p.tx, p.tz), v: this.ghostAt >= 0 ? 20 : 0, a: 0, yaw: 0, drift: 0, steer: 0 }, p.y + 0.06, 0, false, dt)
    }

    const slide = this.input.handbrake && car.v > 6, hard = this.input.brake > 0.75 && car.v > 9, turning = Math.abs(car.yaw * car.v) > 8.5
    if ((slide || hard || turning || (this.layout.style === 'rain' && car.v > 8)) && dt > 0) for (const x of [-0.9, 0.9]) {
      const [s, c] = [Math.sin(car.heading), Math.cos(car.heading)]
      this.smoke.emit(car.x + c * x - s * 1.5, this.y + 0.2, car.z - s * x - c * 1.5, s * car.v * 0.35 + (Math.random() - 0.5) * 2, 0.7, c * car.v * 0.35 + (Math.random() - 0.5) * 2, 0.55, 0.7)
    }
    this.smoke.update(dt, this.layout.style === 'rain' ? 0.16 : 0.24)

    const { want, aim } = this.place(false)
    const first = this.eye.lengthSq() === 0
    const k = first ? 1 : 1 - Math.exp(-dt * (this.over > 0 || this.clock < 0 ? 4 : 11))
    // Follow in the car's frame of motion, so that the camera does not fall behind at speed.
    if (!first) { this.eye.x += Math.sin(car.heading) * car.v * dt; this.eye.z += Math.cos(car.heading) * car.v * dt; this.look.x += Math.sin(car.heading) * car.v * dt; this.look.z += Math.cos(car.heading) * car.v * dt }
    this.eye.lerp(want, k)
    this.look.lerp(aim, first ? 1 : 1 - Math.exp(-dt * 14))
    this.shake = damp(this.shake, 0, 5, dt)
    const tremble = this.shake * 0.25 + (car.v / 60) ** 2 * 0.022
    camera.position.copy(this.eye).add(new THREE.Vector3((Math.random() - 0.5) * tremble, (Math.random() - 0.5) * tremble, 0))
    camera.lookAt(this.look)
    camera.rotateZ(damp(0, car.yaw * 0.05, 1, 1))
    const fov = lerp(56, 76, clamp(car.v / 48, 0, 1)) + (camera.aspect < 0.9 ? 8 : 0)
    camera.fov = first ? fov : damp(camera.fov, fov, 4, dt)
    camera.updateProjectionMatrix()
    stage.blur = clamp((car.v - 14) / 34, 0, 1) * (this.over > 0 ? 0 : 1)

    this.world.update(camera.position, this.body.group.position, this.clock)
    this.sounds.motor.set(this.clock < 0 ? 0.05 : 0.07 + 0.13 * (car.v / 45) + this.input.throttle * 0.08, 0.7 + car.v / 17)
    this.sounds.tyres.set((slide || turning || (hard && this.layout.style !== 'rain') ? 0.22 : 0) + (this.layout.style === 'rain' ? car.v * 0.002 : 0), 0.8 + car.v / 80)
    this.sounds.rain?.set(0.5)
    stage.render(dt)
  }

  hud(): Hud {
    const { car, options: { mission } } = this
    const v = car.v
    const base: Hud = {
      phase: this.over > 0 ? 'done' : this.clock < 0 ? 'count' : 'play', count: this.clock < -3 ? '' : this.clock < 0 ? String(Math.ceil(-this.clock)) : this.clock < 0.8 ? 'GO' : '',
      task: '', speed: { value: v, max: 50, target: null }, stats: [], flash: this.flash, progress: 0, live: [],
    }
    const stat = (label: string, value: string, tone?: Tone) => ({ label, value, tone })
    const a = stat('Acceleration', `${f1(car.a)} m/s²`)
    const graph = (points: [number, number][], target: [number, number][] | null, max: number, label = 'v–t', unit = 'm/s') => ({ label, unit, points, target, max })
    const recent = this.trail.slice(-260)
    if (mission === 'vr1') {
      const x = this.s - VR1_START, inside = x >= 0
      const t = inside && this.run.length ? this.time - this.run[0].t : 0, ok = Math.abs(v - VR1.v) <= 1
      base.speed.target = [19, 21]
      base.progress = clamp(x / VR1.length, 0, 1)
      base.task = !inside ? `Reach 20 m/s before the start gate. ${Math.max(0, Math.round(-x))} m to go` : ok ? 'On velocity. Pass the slower cars without losing it' : v > 21 ? 'Too fast: lift off' : 'Too slow: a little pedal'
      base.stats = [stat('Target', '20 m/s'), stat('Displacement', inside ? `${Math.round(x)} m` : '0 m'), stat('Distance', `${Math.round(inside ? this.driven - (this.run[0]?.d ?? this.driven) : 0)} m`), stat('Time', `${f1(t)} s`), stat('Remaining', `${Math.round(clamp(VR1.length - x, 0, VR1.length))} m`), { ...a, tone: Math.abs(car.a) < 0.6 ? 'good' : 'warn' }]
      const from = recent[0]?.t ?? 0
      base.live = [graph(recent.map((p) => [p.t, p.v]), [[from, 20], [this.time, 20]], 32)]
    } else if (mission === 'vr2') {
      const leg = Math.min(this.leg, 1), zone = VR2[leg], x = this.s - VR2_STARTS[leg], inside = this.run.length > 0
      const run = inside ? this.run : this.runs[leg - 1] ?? [], t0 = run[0]?.t ?? 0, z = inside ? zone : VR2[Math.max(0, leg - 1)]
      const T = (z.v - z.u) / needed(z)
      base.speed.target = [zone.v - 1, zone.v + 1]
      base.speed.max = 60
      base.progress = clamp((this.s - VR2_STARTS[0]) / (VR2_STARTS[1] + VR2[1].s - VR2_STARTS[0]), 0, 1)
      base.task = inside ? `Reach ${zone.v} m/s at the gate, ${Math.max(0, Math.round(zone.s - x))} m ahead` : `Autopilot: entering gate ${leg + 1} at ${zone.u} m/s. Get ready on the pedal`
      const t = inside ? this.time - t0 : 0
      base.stats = [stat('Initial u', `${zone.u} m/s`), stat('Final v', `${zone.v} m/s`), stat('You set', `${f1(this.options.setup[leg])} m/s²`), a, stat('Distance', `${Math.round(clamp(x, 0, zone.s))} / ${zone.s} m`), stat('Time', `${f1(t)} s`)]
      const every = run.filter((_, i) => i % 6 === 0)
      base.live = [graph(every.map((p) => [p.t - t0, p.v]), [[0, z.u], [T, z.v]], 55), graph(every.map((p) => [p.t - t0, p.d - run[0].d]), Array.from({ length: 13 }, (_, i) => { const q = (i / 12) * T; return [q, z.u * q + 0.5 * needed(z) * q * q] }), 220, 's–t', 'm')]
    } else if (mission === 'vr3') {
      const leg = Math.min(this.leg, 1), task = VR3[leg], left = VR3_LINES[leg] - this.s - 2.2
      const point = left - this.options.setup[leg]
      base.speed.target = this.run.length ? null : [task.u - 1, task.u + 1]
      base.speed.max = 40
      base.progress = clamp(this.s / VR3_LINES[1], 0, 1)
      base.task = this.hold > 0 ? '' : this.run.length ? 'Hold the brake steady' : v < task.u - 1 ? `Accelerate to ${task.u} m/s` : point > 0 ? `Your braking line is ${Math.round(point)} m ahead` : 'Brake now'
      base.stats = [stat('To stop line', `${Math.round(left)} m`, left < 0 ? 'bad' : 'plain'), stat('Speed limit', `${task.u} m/s`), stat('Full brakes', `−${task.decel} m/s²`), a, stat('You predicted', `${Math.round(this.options.setup[leg])} m`), stat('Braked for', `${f1(this.run.length ? this.driven - this.run[0].d : 0)} m`)]
      base.live = [graph(recent.map((p) => [p.t, p.v]), null, 36)]
    } else {
      const [first] = this.run, d = first ? this.driven - first.d : 0
      const disp = first ? Math.hypot(car.x - first.x, car.z - first.z) : 0, t = first ? this.time - first.t : 0
      const left = Math.hypot(car.x - VR4.east, car.z + VR4.north)
      base.progress = clamp(1 - left / VR4_DISPLACEMENT, 0, 1)
      base.task = this.s < 45 && this.road.length > 0 && d < 60 ? 'Fork ahead: left for the lake road, right for the canyon' : `${Math.round(left)} m to B in a straight line`
      base.stats = [stat('Distance', `${Math.round(d)} m`), stat('Displacement', `${Math.round(disp)} m`), stat('Average speed', `${f1(t > 0.5 ? d / t : 0)} m/s`), stat('Average velocity', `${f1(t > 0.5 ? disp / t : 0)} m/s`), stat('Time', `${f1(t)} s`), stat('Road', this.layout.names[this.layout.roads.indexOf(this.road)])]
      const all = this.run.filter((_, i) => i % 30 === 0)
      base.live = [graph(all.map((p) => [p.t, p.d - first.d]), all.map((p) => [p.t, Math.hypot(p.x - first.x, p.z - first.z)]), Math.max(100, d * 1.1), 'distance, displacement', 'm')]
      base.heading = Math.atan2(VR4.east - car.x, -VR4.north - car.z) - car.heading
    }
    return base
  }

  /** For the automated playthroughs. */
  probe() { return { s: this.s, lateral: this.lateral, v: this.car.v, heading: this.car.heading, road: this.road, layout: this.layout, traffic: this.traffic.map((o) => ({ s: o.s, lane: o.lane, v: o.v })), leg: this.leg, clock: this.clock, x: this.car.x, z: this.car.z } }

  mute() { this.sounds.motor.set(0); this.sounds.tyres.set(0); this.sounds.rain?.set(0) }
  dispose() {
    this.sounds.motor.stop(); this.sounds.tyres.stop(); this.sounds.rain?.stop()
    this.controls.dispose()
    this.stage.dispose()
  }
}
