/**
 * The lab game. Input arrives as rays (grab, move, release), so a mouse, a finger or, later, a WebXR controller can drive it.
 * Everything that happens to a chemical goes through the chemistry engine.
 */
import * as THREE from 'three'
import { loop, play, type Loop } from '../core/audio'
import type { Tone } from '../core/game'
import { Particles } from '../core/particles'
import type { Stage } from '../core/stage'
import { canvasTexture } from '../core/textures'
import { addSolid, concentration, draw, emptyMix, look, pHOf, pourInto, react, REAGENTS, solution, SOLIDS, type IndicatorId, type Mix, type ReagentId, type SolidId } from '../sim/chemistry'
import { clamp, damp } from '../sim/math'
import { f1, f2, type Result } from '../sim/types'
import { entryFor, type Entry, type Experiment, type Goal, type Trace, type Vessel } from './experiments'
import { Glass } from './glass'
import { BENCH, buildRoom, ROOM_SIZE } from './room'

type Kind = 'vessel' | 'bottle' | 'jar' | 'indicator' | 'probe' | 'thermometer' | 'rod'
interface Item {
  id: string; name: string; kind: Kind; group: THREE.Group; hit: THREE.Mesh; radius: number; height: number
  at: THREE.Vector3; glass?: Glass; mix: Mix; capacity: number; reagent?: ReagentId; solid?: SolidId; indicator?: IndicatorId; M: number
  host: Item | null; vessel?: Vessel; lastGas: number
}
export interface LabView {
  goals: Goal[]; flash: { id: number; text: string; tone: Tone } | null
  selected: { id: string; name: string; lines: string[]; canRinse: boolean; cap: 'open' | 'closed' | null } | null
  pour: { from: string; to: string; tilt: number; unit: 'mL' | 'g'; given: number; drop: string | null; blocked: string | null } | null
  tags: { key: string; x: number; y: number; title: string; lines: string[] }[]
  entries: Entry[]; time: number
}
export interface LabOptions { stage: Stage; experiment: Experiment; setup: number[]; onDone: (r: Result) => void }

const SCALE = new THREE.Vector3(1.38, BENCH.y + 0.045, 0.24)
const TARE: Record<string, number> = { beaker: 104.2, flask: 96.8, cylinder: 121.5, tube: 31.4 }

export class Laboratory {
  readonly stage: Stage
  private readonly items: Item[] = []
  private readonly room: { update: (t: number) => void }
  private readonly experiment: Experiment
  private held: { item: Item; moved: number; offset: THREE.Vector3; from: THREE.Vector3 } | null = null
  private target: Item | null = null
  private selected: Item | null = null
  private pour: { from: Item; to: Item; tilt: number; side: number; given: number } | null = null
  private flash: LabView['flash'] = null
  private time = 0
  private yaw = 0
  private pitch = -0.3
  private readonly foot = new THREE.Vector3(0, 1.5, 1.5)
  private zoom = 1
  private readonly ring: THREE.Mesh
  private readonly stream: THREE.Mesh
  private readonly grains: Particles
  private readonly steam: Particles
  private readonly bubbles: THREE.InstancedMesh
  private bubbleState = Array.from({ length: 70 }, () => ({ on: 0, item: null as Item | null, x: 0, y: 0, z: 0, r: 0 }))
  private readonly display: { mesh: THREE.Mesh; shown: string }
  private sounds: { pour: Loop; fizz: Loop; room: Loop }
  private flowing = 0
  readonly walk = { x: 0, z: 0 }
  private keys = new Set<string>()
  private finished = false

  constructor(private readonly options: LabOptions) {
    const { stage, experiment } = options
    this.stage = stage
    this.experiment = experiment
    this.room = buildRoom(stage)
    this.sounds = { pour: loop('pour'), fizz: loop('fizz'), room: loop('room') }
    const { scene, tier } = stage

    // Stock along the back of the bench, vessels in front, instruments on the left, balance on the right.
    const stock = [...experiment.bottles.map((b) => ({ ...b, solid: null })), ...experiment.solids.map((s) => ({ id: null, M: 0, solid: s }))]
    const spread = Math.min(0.27, 2.5 / Math.max(1, stock.length + experiment.indicators.length - 1)), left = -((stock.length + experiment.indicators.length - 1) * spread) / 2
    stock.forEach((s, i) => {
      const at = new THREE.Vector3(left + i * spread, BENCH.y, -0.34 + (i % 2) * 0.05)
      if (s.solid) { const sub = SOLIDS[s.solid]; const it = this.add('jar', sub.name, at, new Glass('jar', 100, { id: s.solid, M: 0, solid: true })); it.solid = s.solid; it.glass!.solid = s.solid } else {
        const it = this.add('bottle', REAGENTS[s.id!].name, at, new Glass('bottle', 500, { id: s.id!, M: s.M, solid: false }))
        it.reagent = s.id!; it.M = s.M; it.mix = solution(s.id!, s.M, 480); it.capacity = 500
      }
    })
    experiment.indicators.forEach((id, i) => { const it = this.add('indicator', id === 'universal' ? 'Universal indicator' : 'Phenolphthalein', new THREE.Vector3(left + (stock.length + i) * spread, BENCH.y, -0.32), undefined, dropperBottle(id)); it.indicator = id })
    experiment.vessels.forEach((v, i) => {
      const x = (i - (experiment.vessels.length - 1) / 2) * 0.42
      const it = this.add('vessel', v.name, new THREE.Vector3(x, BENCH.y, 0.2), new Glass(v.kind, v.capacity))
      it.capacity = v.capacity
      it.vessel = { name: v.name, kind: v.kind, mix: it.mix, history: [], metered: false, warmed: false }
    })
    this.add('rod', 'Glass stirring rod', new THREE.Vector3(-1.5, BENCH.y, 0.3), undefined, rod())
    this.add('thermometer', 'Thermometer', new THREE.Vector3(-1.36, BENCH.y, 0.12), undefined, thermometer())
    if (experiment.id === 'lab1' || experiment.id === 'lab4') this.add('probe', 'pH probe', new THREE.Vector3(-1.52, BENCH.y, -0.08), undefined, probe())

    const steel = new THREE.MeshStandardMaterial({ color: '#d5d9d8', metalness: 0.6, roughness: 0.3 }), dark = new THREE.MeshStandardMaterial({ color: '#2a3135', roughness: 0.5 })
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.036, 0.32).translate(0, 0.018, 0.03), dark), pan = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.115, 0.01, 40).translate(0, 0.041, 0), steel)
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.045), new THREE.MeshBasicMaterial({ map: readout('0.00 g'), toneMapped: false }))
    screen.position.set(0, 0.04, 0.165); screen.rotation.x = -1.15
    const balance = new THREE.Group()
    balance.add(base, pan, screen); balance.position.set(SCALE.x, BENCH.y, SCALE.z); base.castShadow = pan.castShadow = true; base.receiveShadow = true
    scene.add(balance)
    this.display = { mesh: screen, shown: '' }

    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb13c', transparent: true, opacity: 0.95, depthTest: false, toneMapped: false }))
    this.ring.renderOrder = 20
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.7, 1, 10).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.1 }))
    this.stream.renderOrder = 4
    this.grains = new Particles(90, '#ffffff', 5, 0)
    this.steam = new Particles(50, '#f4f8f8', -0.05, 3)
    this.bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: 0.65, roughness: 0.1, depthWrite: false }), this.bubbleState.length)
    this.bubbles.frustumCulled = false; this.bubbles.renderOrder = 5
    scene.add(this.ring, this.stream, this.grains.points, this.steam.points, this.bubbles)
    if (tier === 'low') stage.camera.far = 30
    addEventListener('keydown', this.key)
    addEventListener('keyup', this.key)
  }

  private add(kind: Kind, name: string, at: THREE.Vector3, glass?: Glass, model?: THREE.Group): Item {
    const group = glass?.group ?? model!
    const size = glass ? { r: glass.radius, h: glass.height } : kind === 'indicator' ? { r: 0.035, h: 0.15 } : { r: 0.03, h: 0.3 }
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(size.r + 0.035, size.r + 0.035, size.h + 0.05, 10).translate(0, size.h / 2, 0), new THREE.MeshBasicMaterial({ visible: false }))
    group.add(hit)
    group.position.copy(at)
    this.stage.scene.add(group)
    const item: Item = { id: `${kind}-${this.items.length}`, name, kind, group, hit, radius: size.r, height: size.h, at: at.clone(), glass, mix: emptyMix(), capacity: 0, M: 0, host: null, lastGas: 0 }
    hit.userData.item = item
    this.items.push(item)
    return item
  }

  private key = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return
    if (e.type === 'keydown') { this.keys.add(e.code); if (e.code === 'Space' && this.pour) e.preventDefault() } else this.keys.delete(e.code)
  }
  private say(text: string, tone: Tone) { this.flash = { id: (this.flash?.id ?? 0) + 1, text, tone } }

  // ---- Hands ---------------------------------------------------------------------------------------------------

  private find(ray: THREE.Ray) {
    const caster = new THREE.Raycaster(ray.origin, ray.direction, 0, 6)
    // Things stand in front of each other, so take the one whose middle the finger is nearest to, not simply the first in line.
    const off = (i: Item) => { const c = i.group.position.clone().add(new THREE.Vector3(0, i.height / 2, 0)); return ray.distanceToPoint(c) / ray.origin.distanceTo(c) }
    const found = [...new Set(caster.intersectObjects(this.items.map((i) => i.hit), false).map((h) => h.object.userData.item as Item))]
    return found.sort((x, y) => off(x) - off(y))[0] ?? null
  }
  private onPlane(ray: THREE.Ray, y: number) { return ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3()) }

  /** Take hold of whatever the ray meets. Returns false when it meets nothing, so the caller can turn the camera instead. */
  grab(ray: THREE.Ray) {
    const item = this.find(ray)
    if (!item || this.finished) return false
    if (this.pour && (item === this.pour.from || item === this.pour.to)) return true
    if (this.pour) this.putDown()
    const p = this.onPlane(ray, item.group.position.y + 0.05) ?? item.group.position
    this.held = { item, moved: 0, offset: item.group.position.clone().sub(p).setY(0), from: item.at.clone() }
    this.selected = item
    return true
  }

  move(ray: THREE.Ray) {
    const h = this.held
    if (!h) return
    const p = this.onPlane(ray, BENCH.y + 0.05)
    if (!p) return
    p.add(h.offset)
    p.x = clamp(p.x, -BENCH.x + 0.08, BENCH.x - 0.08)
    p.z = clamp(p.z, -BENCH.z + 0.07, BENCH.z - 0.08)
    h.moved += Math.hypot(p.x - h.item.at.x, p.z - h.item.at.z)
    if (h.moved < 0.02) return
    if (h.item.host) { this.detach(h.item); play('glass') }
    h.item.at.set(p.x, BENCH.y, p.z)
    // Over a vessel? Then letting go means "use it on this one".
    // People point at the glass itself, not at its foot, so a direct hit on a vessel counts before nearness on the bench.
    const pointed = new THREE.Raycaster(ray.origin, ray.direction, 0, 6).intersectObjects(this.items.filter((i) => i.kind === 'vessel' && i !== h.item).map((i) => i.hit), false)[0]?.object.userData.item as Item | undefined
    this.target = pointed ?? this.items.filter((i) => i.kind === 'vessel' && i !== h.item).map((i) => ({ i, d: Math.hypot(i.at.x - p.x, i.at.z - p.z) })).filter(({ i, d }) => d < i.radius + 0.1).sort((a, b) => a.d - b.d)[0]?.i ?? null
  }

  release() {
    const h = this.held
    this.held = null
    if (!h) return
    const { item } = h, target = this.target
    this.target = null
    if (h.moved < 0.02) { this.tap(item); return }
    if (!target) { this.settle(item); play('glass'); return }
    item.at.copy(h.from)
    if (item.kind === 'probe' || item.kind === 'thermometer' || item.kind === 'rod') this.attach(item, target)
    else this.startPour(item, target)
  }

  private tap(item: Item) {
    if (item.kind === 'bottle' || item.kind === 'jar') { item.glass!.wantOpen = !item.glass!.wantOpen; play('cork') }
    else if (item.host) { this.detach(item); this.settle(item) } else play('tap')
  }
  private detach(item: Item) { item.host = null; item.group.getObjectByName('stand')!.visible = true; item.group.rotation.set(0, 0, 0) }
  private attach(item: Item, host: Item) {
    this.items.filter((i) => i.host === host && i.kind === item.kind).forEach((i) => { this.detach(i) })
    item.host = host
    play('glass')
    if (item.kind === 'probe') host.vessel!.metered = true
    if (item.kind === 'thermometer') host.vessel!.warmed = true
    this.selected = host
  }

  startPour(from: Item, to: Item) {
    if (from.glass && !from.glass.wantOpen && from.kind !== 'vessel') { from.glass.wantOpen = true; play('cork') }
    if (from.kind === 'vessel' && from.mix.volume < 0.05) { this.say(`${from.name} is empty`, 'warn'); this.settle(from); return }
    this.pour = { from, to, tilt: 0, side: from.at.x <= to.at.x ? 1 : -1, given: 0 }
    this.selected = to
  }
  setTilt(tilt: number) { if (this.pour) this.pour.tilt = clamp(tilt, 0, 1) }
  putDown = () => { const p = this.pour; this.pour = null; if (p) { this.settle(p.from); play('glass') } }

  /** A measured pinch: one drop of liquid, a tenth of a gram, or a drop of indicator. */
  drop() {
    if (!this.pour) return
    const { from, to } = this.pour
    if (from.kind === 'indicator') {
      if (to.mix.volume < 1) return this.say('Add some solution first', 'warn')
      to.mix.indicator = from.indicator!
      play('drop')
      this.say(`${from.name} added`, 'plain')
    } else this.transfer(from, to, 0.1)
    if (from.kind !== 'indicator') play('drop')
  }

  private transfer(from: Item, to: Item, amount: number) {
    if (from.kind === 'jar') { addSolid(to.mix, from.solid!, amount); this.pour!.given += amount; return amount }
    const room = to.capacity * 1.08 - to.mix.volume, mL = Math.min(amount, room, from.mix.volume)
    if (mL <= 0) return 0
    const before = to.mix.volume
    pourInto(to.mix, draw(from.mix, mL))
    this.pour!.given += to.mix.volume - before
    this.record(to, true)
    if (from.kind === 'vessel') this.record(from, true)
    return mL
  }

  /** Put an item on the bench, on the balance if it is over the pan, and away from its neighbours. */
  private settle(item: Item) {
    if (Math.hypot(item.at.x - SCALE.x, item.at.z - SCALE.z) < 0.16) { item.at.copy(SCALE); return }
    item.at.y = BENCH.y
    for (let k = 0; k < 8; k++) for (const o of this.items) {
      if (o === item || o.host) continue
      const dx = item.at.x - o.at.x, dz = item.at.z - o.at.z, d = Math.hypot(dx, dz), need = item.radius + o.radius + 0.012
      if (d < need) { const s = (need - d) / Math.max(d, 1e-3); item.at.x += dx * s || 0.01; item.at.z += dz * s }
    }
    item.at.x = clamp(item.at.x, -BENCH.x + 0.08, BENCH.x - 0.08)
    item.at.z = clamp(item.at.z, -BENCH.z + 0.07, BENCH.z - 0.08)
  }

  rinse() {
    const item = this.selected
    if (!item?.vessel || this.pour) return
    item.mix = item.vessel.mix = emptyMix()
    item.vessel.history = []
    item.vessel.metered = this.items.some((i) => i.kind === 'probe' && i.host === item)
    item.glass!.reset()
    item.lastGas = 0
    play('splash')
    this.say(`${item.name} emptied and rinsed`, 'plain')
  }
  toggleCap() { const g = this.selected?.glass; if (g?.cap) { g.wantOpen = !g.wantOpen; play('cork') } }

  turn(dx: number, dy: number) { this.yaw = clamp(this.yaw - dx, -2.6, 2.6); this.pitch = clamp(this.pitch - dy, -1.15, 0.7) }
  pinch(factor: number) { this.zoom = clamp(this.zoom * factor, 0.75, 2.4) }
  toBench() { this.foot.set(0, 1.5, 1.5); this.yaw = 0; this.pitch = -0.3; this.zoom = 1 }

  // ---- Time ----------------------------------------------------------------------------------------------------

  private record(item: Item, force = false) {
    const v = item.vessel
    if (!v || item.mix.volume <= 0) return
    const last = v.history[v.history.length - 1]
    if (!force && last && this.time - last.t < 0.5) return
    if (force && last && Math.abs(last.volume - item.mix.volume) < 0.25 && this.time - last.t < 0.25) return
    const now: Trace = { t: this.time, volume: item.mix.volume, pH: pHOf(item.mix), T: item.mix.temperature, cu: concentration(item.mix, 'Cu') }
    if (!force && last && Math.abs(last.T - now.T) < 0.02 && Math.abs(last.pH - now.pH) < 0.02) return
    v.history.push(now)
    if (v.history.length > 1500) v.history = v.history.filter((_, i) => i % 2 === 0)
  }

  update(dt: number) {
    this.time += dt
    const p = this.pour
    this.flowing = 0
    if (p) {
      if (this.keys.has('Space')) p.tilt = Math.min(0.8, p.tilt + dt * 0.5)
      else if (this.keys.has('KeyQ')) p.tilt = Math.max(0, p.tilt - dt * 0.8)
      const open = clamp((p.tilt - 0.3) / 0.7, 0, 1)
      if (open > 0 && p.from.kind !== 'indicator') {
        const rate = p.from.kind === 'jar' ? 0.2 + 3 * open ** 1.5 : 0.4 + 26 * open ** 1.7
        this.flowing = this.transfer(p.from, p.to, rate * dt) / dt
        if (this.flowing === 0 && p.tilt > 0) { this.say(p.from.mix.volume <= 0.01 ? `${p.from.name} is empty` : `${p.to.name} is full`, 'warn'); p.tilt = 0 }
      }
    }
    for (const i of this.items) if (i.kind === 'vessel') {
      const stirred = this.items.some((r) => r.kind === 'rod' && r.host === i)
      if (react(i.mix, dt, stirred)) this.record(i)
    }
    const k = (code: string) => Number(this.keys.has(code))
    const fx = clamp(this.walk.x + k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), -1, 1), fz = clamp(this.walk.z + k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), -1, 1)
    if (fx || fz) {
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw)
      const nx = clamp(this.foot.x + (fx * c - fz * s) * 1.9 * dt, -ROOM_SIZE.x + 0.5, ROOM_SIZE.x - 0.5), nz = clamp(this.foot.z + (-fx * s - fz * c) * 1.9 * dt, -ROOM_SIZE.z + 0.95, ROOM_SIZE.z - 0.45)
      const inside = (x: number, z: number) => Math.abs(x) < BENCH.x + 0.42 && Math.abs(z) < BENCH.z + 0.4
      if (!inside(nx, this.foot.z)) this.foot.x = nx
      if (!inside(this.foot.x, nz)) this.foot.z = nz
    }
  }

  finish() {
    if (this.finished) return
    this.finished = true
    if (this.pour) this.putDown()
    play('finish')
    this.options.onDone(this.experiment.score(this.vessels(), this.options.setup, this.time))
  }
  private vessels = () => this.items.flatMap((i) => (i.vessel ? [i.vessel] : []))

  // ---- Drawing -------------------------------------------------------------------------------------------------

  render(dt: number) {
    const { camera } = this.stage
    const p = this.pour
    for (const item of this.items) {
      const { group } = item
      const lifting = this.held?.item === item && this.held.moved >= 0.02
      let want = item.at.clone(), tilt = 0, side = 1
      if (lifting) { want.y = BENCH.y + 0.12; if (this.target) want.set(this.target.at.x + (item.at.x < this.target.at.x ? -0.09 : 0.09), this.target.at.y + this.target.height + 0.04, this.target.at.z) }
      if (item.host) {
        const h = item.host.group.position
        const lean = item.kind === 'rod' ? 0.16 : item.kind === 'probe' ? -0.12 : 0.05, off = item.kind === 'rod' ? -0.4 : item.kind === 'probe' ? 0.45 : 0.05
        const swirl = item.kind === 'rod' ? this.time * 7 : 0
        want = new THREE.Vector3(h.x + item.host.glass!.mouth * off * (item.kind === 'rod' ? Math.cos(swirl) : 1), h.y + 0.02, h.z + (item.kind === 'rod' ? item.host.glass!.mouth * off * Math.sin(swirl) : 0))
        group.rotation.z = item.kind === 'rod' ? lean * Math.cos(swirl) : lean
        group.position.copy(want)
        item.group.getObjectByName('stand')!.visible = false
        continue
      }
      if (p?.from === item) {
        side = p.side
        tilt = p.tilt * 1.85
        const lip = new THREE.Vector2((item.glass?.mouth ?? 0.01), item.height), mouthY = p.to.group.position.y + p.to.height
        const [s, c] = [Math.sin(tilt), Math.cos(tilt)]
        const x = lip.x * c + lip.y * s, y = -lip.x * s + lip.y * c
        want.set(p.to.at.x - side * (x + 0.004), mouthY + 0.05 - Math.min(y, 0.02) , p.to.at.z)
        want.y = mouthY + 0.035 - y
      }
      const rate = p?.from === item ? 16 : lifting ? 26 : 12
      if (dt) group.position.set(damp(group.position.x, want.x, rate, dt), damp(group.position.y, want.y, rate, dt), damp(group.position.z, want.z, rate, dt)); else group.position.copy(want)
      const body = item.glass?.body ?? group
      const angle = -side * tilt
      body.rotation.z = p?.from === item ? angle : damp(body.rotation.z, 0, 12, dt)
      if (item.glass) item.glass.update(item.mix, dt, Math.abs(body.rotation.z))
    }

    // Aim: the vessel under the hand, or the one that is selected.
    const mark = this.target ?? (p ? p.to : null)
    this.ring.visible = !!mark
    if (mark) { this.ring.position.set(mark.group.position.x, mark.group.position.y + 0.004, mark.group.position.z); const r = mark.radius + 0.03 + 0.004 * Math.sin(this.time * 6); this.ring.scale.set(r, r, r) }

    this.drawPour(dt)
    this.drawGas(dt)
    this.weigh()

    // Lean in while pouring, so the level is easy to read on a small screen.
    const tall = camera.aspect < 0.9
    let yaw = this.yaw, pitch = this.pitch, fov = (tall ? 66 : 43) / this.zoom
    if (p) {
      const d = p.to.group.position.clone().add(new THREE.Vector3(0, 0.17, 0)).sub(this.foot)
      yaw = Math.atan2(-d.x, -d.z); pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); fov = Math.min(fov, tall ? 44 : 27)
    }
    const now = camera.userData as { yaw?: number; pitch?: number; fov?: number }
    now.yaw = now.yaw === undefined ? yaw : damp(now.yaw, yaw, p ? 4 : 14, dt); now.pitch = now.pitch === undefined ? pitch : damp(now.pitch, pitch, p ? 4 : 14, dt); now.fov = now.fov === undefined ? fov : damp(now.fov, fov, 5, dt)
    camera.position.lerp(this.foot, dt ? 1 - Math.exp(-dt * 12) : 1)
    camera.rotation.set(now.pitch, now.yaw, 0, 'YXZ')
    camera.near = 0.03
    camera.fov = now.fov
    camera.updateProjectionMatrix()
    this.room.update(this.time)
    this.sounds.room.set(0.1)
    this.stage.render(dt)
  }

  private drawPour(dt: number) {
    const p = this.pour, flow = p ? this.flowing : 0
    const solid = p?.from.kind === 'jar'
    this.stream.visible = !!p && flow > 0 && !solid
    if (p && flow > 0) {
      const mouth = p.to.group.position
      const x = mouth.x, y = mouth.y + p.to.height + 0.03, z = mouth.z
      if (solid) for (let i = 0; i < 3; i++) this.grains.emit(x + (Math.random() - 0.5) * 0.02, y, z + (Math.random() - 0.5) * 0.02, 0, -0.3, 0, 0.007, 0.28)
      else {
        const c = look(p.from.mix), mat = this.stream.material as THREE.MeshStandardMaterial
        mat.color.setRGB(c.color[0] / 255, c.color[1] / 255, c.color[2] / 255, THREE.SRGBColorSpace)
        mat.opacity = Math.max(0.55, c.opacity)
        const r = 0.0022 + 0.0011 * Math.sqrt(flow)
        this.stream.position.set(x, y, z)
        this.stream.scale.set(r, p.to.height + 0.03 - 0.02 - 0.12 * Math.min(1, p.to.glass!.level), r)
      }
    }
    this.sounds.pour.set(flow > 0 ? (solid ? 0.12 : 0.16 + flow * 0.01) : 0, solid ? 1.8 : 0.8 + (p?.to.glass?.level ?? 0) * 0.8)
    this.grains.update(dt, 1)
  }

  private drawGas(dt: number) {
    let busy = 0
    for (const i of this.items) if (i.vessel) {
      const gas = i.mix.gas.CO2 + i.mix.gas.H2, rate = dt > 0 ? (gas - i.lastGas) / dt : 0
      i.lastGas = gas
      if (rate > 1e-6) {
        busy = Math.min(1, busy + rate * 400)
        for (let k = 0; k < 1 + rate * 1500 && k < 5; k++) { const b = this.bubbleState.find((x) => x.on <= 0); if (b) { const a = Math.random() * 6.3, r = Math.random() * i.radius * 0.75; Object.assign(b, { on: 1, item: i, x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.015, r: 0.0016 + Math.random() * 0.0032 }) } }
      }
      if (i.mix.temperature > 38 && Math.random() < dt * 10) this.steam.emit(i.group.position.x + (Math.random() - 0.5) * 0.05, i.group.position.y + i.height, i.group.position.z, 0, 0.09, 0, 0.05, 1.8)
    }
    const m = new THREE.Matrix4(), hide = new THREE.Matrix4().makeScale(0, 0, 0)
    this.bubbleState.forEach((b, n) => {
      if (b.on > 0 && b.item) {
        b.y += dt * (0.09 + b.r * 14)
        const top = b.item.group.position.y + 0.006 + 0.16 * b.item.glass!.level
        if (b.item.group.position.y + b.y > top) { b.on -= dt * 4; b.y = top - b.item.group.position.y }
        this.bubbles.setMatrixAt(n, m.makeScale(b.r, b.r, b.r).setPosition(b.item.group.position.x + b.x + Math.sin(b.y * 60 + n) * 0.002, b.item.group.position.y + b.y, b.item.group.position.z + b.z))
      } else this.bubbles.setMatrixAt(n, hide)
    })
    this.bubbles.instanceMatrix.needsUpdate = true
    this.steam.update(dt, 0.22)
    this.sounds.fizz.set(busy * 0.5)
  }

  private mass(i: Item) { return (i.vessel ? TARE[i.vessel.kind] : i.kind === 'bottle' ? 210 : i.kind === 'jar' ? 180 : 20) + i.mix.volume + Object.values(i.mix.weighed).reduce((s, g) => s + g, 0) - (i.mix.gas.CO2 * 44.01 + i.mix.gas.H2 * 2.016) }
  private weigh() {
    const on = this.items.find((i) => i.at.y > BENCH.y + 0.01 && !i.host && this.held?.item !== i)
    const text = `${on ? f2(this.mass(on)) : '0.00'} g`
    if (text === this.display.shown) return
    this.display.shown = text
    const mat = this.display.mesh.material as THREE.MeshBasicMaterial
    mat.map?.dispose()
    mat.map = readout(text)
  }

  // ---- What the overlay shows ----------------------------------------------------------------------------------

  view(): LabView {
    const { camera } = this.stage, s = this.selected, p = this.pour
    const describe = (i: Item): string[] => {
      const probe = this.items.some((x) => x.kind === 'probe' && x.host === i), warm = this.items.some((x) => x.kind === 'thermometer' && x.host === i)
      return [`${f1(i.mix.volume)} mL`, ...(probe && i.mix.volume > 0 ? [`pH ${f2(pHOf(i.mix))}`] : []), ...(warm ? [`${f1(i.mix.temperature)} °C`] : []), ...(this.experiment.id === 'lab3' && i.mix.volume > 0 ? [`[Cu²⁺] ${concentration(i.mix, 'Cu').toFixed(3)} M`] : []), ...Object.entries(i.mix.weighed).map(([id, g]) => `${f1(g!)} g ${SOLIDS[id as SolidId].formula}`)]
    }
    const tags = this.items.filter((i) => i.vessel && (i.mix.volume > 0.01 || i === p?.to)).map((i) => {
      const v = i.group.position.clone().add(new THREE.Vector3(0, i.height + (p?.to === i ? -i.height * 0.5 : 0.03), 0))
      if (p?.to === i) v.x += (i.radius + 0.06) * p.side
      v.project(camera)
      return { key: i.id, x: (v.x + 1) / 2, y: (1 - v.y) / 2, title: i.name, lines: describe(i) }
    }).filter((t) => t.x > 0 && t.x < 1 && t.y > 0 && t.y < 1)
    const about = (i: Item): string[] => {
      if (i.reagent) return [`${REAGENTS[i.reagent].formula}${i.M ? `, ${i.M.toFixed(2)} M` : ''}`, `${Math.round(i.mix.volume)} mL left`]
      if (i.solid) return [SOLIDS[i.solid].formula, `${f1(SOLIDS[i.solid].molar)} g/mol`]
      if (i.kind === 'probe') return ['Drag it into a vessel to read pH']
      if (i.kind === 'thermometer') return ['Drag it into a vessel to read temperature']
      if (i.kind === 'rod') return ['Drag it into a vessel to stir']
      if (i.kind === 'indicator') return ['Drag it over a vessel, then add a drop']
      return i.mix.volume > 0 ? describe(i) : [`Empty, holds ${i.capacity} mL`]
    }
    return {
      goals: this.experiment.goals(this.vessels(), this.options.setup), flash: this.flash, time: this.time, tags,
      selected: s && !p ? { id: s.id, name: s.name, lines: about(s), canRinse: !!s.vessel && (s.mix.volume > 0 || Object.keys(s.mix.weighed).length > 0), cap: s.glass?.cap ? (s.glass.wantOpen ? 'open' : 'closed') : null } : null,
      pour: p ? { from: p.from.name, to: p.to.name, tilt: p.tilt, unit: p.from.kind === 'jar' ? 'g' : 'mL', given: p.given, drop: p.from.kind === 'jar' ? '+0.1 g' : p.from.kind === 'indicator' ? 'Add a drop' : '+0.1 mL', blocked: p.from.kind === 'indicator' ? 'Indicator comes in drops' : null } : null,
      entries: this.vessels().flatMap((v) => entryFor(this.experiment, v) ?? []),
    }
  }

  /** For the automated tests: the screen position of an item, by name. */
  locate(name: string) { const i = this.items.find((x) => x.name === name)!; const v = i.group.position.clone().add(new THREE.Vector3(0, i.height * 0.5, 0)).project(this.stage.camera); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 } }
  item(name: string) { return this.items.find((x) => x.name === name)! }

  mute() { Object.values(this.sounds).forEach((s) => s.set(0)) }
  dispose() {
    Object.values(this.sounds).forEach((s) => s.stop())
    removeEventListener('keydown', this.key)
    removeEventListener('keyup', this.key)
    this.stage.dispose()
  }
}

const readout = (text: string) => canvasTexture(256, 68, (c) => { c.fillStyle = '#0b1a12'; c.fillRect(0, 0, 256, 68); c.fillStyle = '#7dffb0'; c.font = '700 46px "Hanken Grotesk Variable", monospace'; c.textAlign = 'right'; c.fillText(text, 240, 51) })
const part = (geo: THREE.BufferGeometry, m: THREE.MeshStandardMaterialParameters) => { const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(m)); mesh.castShadow = true; return mesh }
const stand = () => { const m = part(new THREE.CylinderGeometry(0.036, 0.04, 0.012, 24).translate(0, 0.006, 0), { color: '#2a3135', roughness: 0.5 }); m.name = 'stand'; return m }
const rod = () => { const g = new THREE.Group(); g.add(part(new THREE.CapsuleGeometry(0.0052, 0.27, 6, 10).translate(0, 0.15, 0), { color: '#e6f3f1', roughness: 0.05, transparent: true, opacity: 0.6 }), stand()); return g }
const thermometer = () => { const g = new THREE.Group(); g.add(part(new THREE.CapsuleGeometry(0.0062, 0.27, 6, 10).translate(0, 0.15, 0), { color: '#f3f6f4', roughness: 0.05, transparent: true, opacity: 0.55 }), part(new THREE.CylinderGeometry(0.0026, 0.0026, 0.16, 8).translate(0, 0.1, 0), { color: '#c8281c' }), part(new THREE.SphereGeometry(0.0072, 12, 8).translate(0, 0.02, 0), { color: '#c8281c' }), stand()); return g }
const probe = () => { const g = new THREE.Group(); g.add(part(new THREE.CylinderGeometry(0.009, 0.009, 0.17, 14).translate(0, 0.1, 0), { color: '#d9e3e2', roughness: 0.1 }), part(new THREE.CylinderGeometry(0.014, 0.011, 0.1, 14).translate(0, 0.235, 0), { color: '#1d5b86', roughness: 0.4 }), part(new THREE.SphereGeometry(0.0095, 12, 8).translate(0, 0.016, 0), { color: '#9fd3c8', roughness: 0.05 }), stand()); return g }
const dropperBottle = (id: IndicatorId) => {
  const g = new THREE.Group()
  g.add(part(new THREE.CylinderGeometry(0.03, 0.03, 0.075, 24).translate(0, 0.038, 0), { color: id === 'universal' ? '#3c6e3a' : '#a4245e', roughness: 0.15 }), part(new THREE.CylinderGeometry(0.013, 0.028, 0.018, 24).translate(0, 0.084, 0), { color: '#20272b' }), part(new THREE.CylinderGeometry(0.013, 0.013, 0.025, 16).translate(0, 0.102, 0), { color: '#20272b' }), part(new THREE.CapsuleGeometry(0.0085, 0.026, 6, 12).translate(0, 0.135, 0), { color: '#c8281c', roughness: 0.6 }))
  return g
}
