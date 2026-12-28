/** The shared 3D arena. Positions come from the server; this file only draws them and sends where the player wants to go. */
import * as THREE from 'three'
import { ARENA, PADS, walk, type RoomPlayer } from '../../shared/match'
import { readAvatar } from '../../shared/progression'
import { disposeTree } from '../jeeverse/core/stage'
import { clear, Diorama, GOOD, glow, HOT, Label, mat, type Scene } from '../topic/diorama'

const PAD_COLORS = ['#ff7a6b', '#5db4ef', '#7ed08a', '#ffc53d']
const LETTERS = ['A', 'B', 'C', 'D']
const TEAMS = ['#ff9d5c', '#7fd4ff']

const buildFigure = (avatar: string, team: number | null) => {
  const { color, hat } = readAvatar(avatar), g = new THREE.Group(), skin = mat(color.color, { roughness: 0.4 }), dark = mat('#17191c', { roughness: 0.3 })
  const put = (geometry: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g) => { const o = new THREE.Mesh(geometry, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o }
  put(new THREE.CapsuleGeometry(0.36, 0.42, 8, 24), skin, 0, 0.78, 0)
  const legs = [-0.17, 0.17].map((x) => { const pivot = new THREE.Group(); pivot.position.set(x, 0.42, 0); g.add(pivot); put(new THREE.CapsuleGeometry(0.11, 0.2, 6, 12), dark, 0, -0.2, 0, pivot); return pivot }), arms = [-0.43, 0.43].map((x) => { const pivot = new THREE.Group(); pivot.position.set(x, 1, 0); g.add(pivot); put(new THREE.CapsuleGeometry(0.085, 0.26, 6, 12), skin, 0, -0.2, 0, pivot); return pivot })
  const head = new THREE.Group(); head.position.y = 1.55; g.add(head)
  put(new THREE.SphereGeometry(0.37, 32, 24), skin, 0, 0, 0, head)
  for (const x of [-0.13, 0.13]) { put(new THREE.SphereGeometry(0.075, 14, 10), mat('#ffffff'), x, 0.05, 0.31, head); put(new THREE.SphereGeometry(0.04, 12, 8), dark, x, 0.05, 0.37, head) }
  if (hat.id === 'cap') { put(new THREE.SphereGeometry(0.39, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), mat('#22304a'), 0, 0.08, 0, head); put(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 28), mat('#22304a'), 0, 0.12, 0.28, head) }
  if (hat.id === 'cone') { put(new THREE.ConeGeometry(0.24, 0.55, 24), mat('#e8522e'), 0, 0.55, 0, head); put(new THREE.SphereGeometry(0.075, 14, 10), mat(HOT), 0, 0.84, 0, head) }
  if (hat.id === 'halo') for (const t of [0.35, -0.35]) put(new THREE.TorusGeometry(0.52, 0.025, 8, 40).rotateX(Math.PI / 2), glow('#7fd4ff', 1.2), 0, 0.25, 0, head).rotation.z = t
  if (hat.id === 'crown') { put(new THREE.CylinderGeometry(0.27, 0.25, 0.16, 24, 1, true), mat('#ffc53d', { metalness: 0.6, roughness: 0.25, side: THREE.DoubleSide }), 0, 0.38, 0, head); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; put(new THREE.ConeGeometry(0.07, 0.2, 8), mat('#ffc53d', { metalness: 0.6, roughness: 0.25 }), Math.cos(a) * 0.26, 0.54, Math.sin(a) * 0.26, head) } }
  if (team !== null) put(new THREE.TorusGeometry(0.62, 0.05, 8, 40).rotateX(Math.PI / 2), glow(TEAMS[team], 0.9), 0, 0.05, 0)
  return { g, legs, arms }
}
interface Figure extends ReturnType<typeof buildFigure> { label: Label; x: number; z: number; tx: number; tz: number; face: number; stride: number; look: string }

export class Arena {
  private readonly d: Diorama
  private readonly people = new Map<number, Figure>()
  private readonly pads: { top: THREE.MeshStandardMaterial; wall: THREE.MeshStandardMaterial; letter: Label }[] = []
  private readonly keys = new Set<string>()
  private stick = { x: 0, y: 0 }
  private sent = ''; private wait = 0
  private pinned: number | null = null

  constructor(canvas: HTMLCanvasElement, private readonly you: number, private readonly source: () => { list: [number, number, number][] }, private readonly go: (dx: number, dz: number) => void) {
    const d = this.d = new Diorama(canvas, 'physics'), R = ARENA.radius + 1
    d.mesh(new THREE.CylinderGeometry(R, R * 0.96, 1.2, 96), mat('#2c5488', { roughness: 0.85 }), [0, -0.6, 0])
    d.mesh(new THREE.RingGeometry(ARENA.radius - 0.1, ARENA.radius + 0.1, 96).rotateX(-Math.PI / 2), glow(HOT, 0.5), [0, 0.02, 0])
    d.mesh(new THREE.RingGeometry(3.1, 3.3, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 }), [0, 0.02, 0])
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; d.mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 12), mat('#dfe4ea'), [Math.cos(a) * R * 0.985, 0.45, Math.sin(a) * R * 0.985]) }
    PADS.forEach(([x, z], i) => {
      const top = mat(PAD_COLORS[i], { roughness: 0.6, emissive: PAD_COLORS[i], emissiveIntensity: 0.12 }), wall = clear(PAD_COLORS[i], 0.13, { side: THREE.DoubleSide, emissive: PAD_COLORS[i], emissiveIntensity: 0.6 })
      d.mesh(new THREE.CylinderGeometry(ARENA.pad, ARENA.pad, 0.12, 64), top, [x, 0.06, z]); d.mesh(new THREE.CylinderGeometry(ARENA.pad, ARENA.pad, 1.5, 64, 1, true), wall, [x, 0.8, z]).castShadow = false
      this.pads.push({ top, wall, letter: d.label(LETTERS[i], 1.7, [x, 3.5, z], { color: PAD_COLORS[i], ink: '#17191c' }) })
    })
    d.look({ target: [0, 0.5, 0], yaw: 0, pitch: 0.86, dist: 45, span: 20, min: 18, max: 70 })
    addEventListener('keydown', this.down); addEventListener('keyup', this.up); addEventListener('blur', this.stop)
    const scene: Scene = { preview() {}, run: async () => {}, tick: (dt, t) => this.tick(dt, t) }
    d.start(scene)
    if (import.meta.env.DEV) Object.assign(window, { arena: this, diorama: d })
  }

  private down = (e: KeyboardEvent) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; if (/^(Arrow|Key[WASD]$)/.test(e.code)) { e.preventDefault(); this.keys.add(e.code) } }
  private up = (e: KeyboardEvent) => { this.keys.delete(e.code) }
  private stop = () => this.keys.clear()
  /** From the thumb stick, −1 to 1 each way. */
  steer(x: number, y: number) { this.stick = { x, y } }

  players(list: RoomPlayer[], classroomHost: number | null) {
    const here = new Set<number>()
    for (const p of list) {
      if (p.id === classroomHost) continue
      here.add(p.id)
      const look = `${p.avatar}|${p.team}|${p.name}`, old = this.people.get(p.id)
      if (old?.look === look) { old.g.visible = true; continue }
      if (old) this.remove(p.id)
      const f = buildFigure(p.avatar, p.team), label = new Label(0.95, p.id === this.you ? HOT : undefined, p.id === this.you ? '#17191c' : '#fff')
      label.set(p.id === this.you ? 'You' : p.name); label.sprite.position.y = 2.85; f.g.add(label.sprite); this.d.root.add(f.g)
      this.people.set(p.id, { ...f, label, x: old?.x ?? 0, z: old?.z ?? 0, tx: old?.x ?? 0, tz: old?.z ?? 0, face: 0, stride: 0, look })
    }
    for (const id of [...this.people.keys()]) if (!here.has(id)) this.remove(id)
  }
  private remove(id: number) { const f = this.people.get(id); if (!f) return; f.g.removeFromParent(); disposeTree(f.g); this.people.delete(id) }

  /** After a round: light the right pad and dim the rest. Null puts everything back. */
  show(answer: number | null) {
    this.pinned = answer
    this.pads.forEach((p, i) => { const ok = answer === i; p.top.color.set(answer === null ? PAD_COLORS[i] : ok ? GOOD : '#4c5561'); p.top.emissive.set(answer === null ? PAD_COLORS[i] : ok ? GOOD : '#000'); p.top.emissiveIntensity = ok ? 0.8 : 0.12; p.wall.opacity = answer === null ? 0.13 : ok ? 0.35 : 0.03 })
    for (const [id, f] of this.people) f.label.set(id === this.you ? 'You' : f.look.split('|')[2])
  }
  /** Marks right and wrong above everybody's head. */
  picks(list: [number, number][], answer: number) { for (const [id, pad] of list) { const f = this.people.get(id); f?.label.set(`${pad === answer ? '✓' : '✗'} ${id === this.you ? 'You' : f.look.split('|')[2]}`) } }

  private tick(dt: number, time: number) {
    if (dt <= 0) return
    const k = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b))
    let dx = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA') + this.stick.x, dz = k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW') + this.stick.y
    const n = Math.max(1, Math.hypot(dx, dz)); dx /= n; dz /= n
    const wish = `${dx.toFixed(2)},${dz.toFixed(2)}`
    this.wait -= dt
    // Only changes are sent, at most 20 a second. The server moves the figure.
    if (wish !== this.sent && this.wait <= 0) { this.sent = wish; this.wait = 0.05; this.go(Number(dx.toFixed(2)), Number(dz.toFixed(2))) }
    for (const [id, x, z] of this.source().list) { const f = this.people.get(id); if (f) { if (Math.hypot(f.tx - x, f.tz - z) > 6) { f.x = x; f.z = z } f.tx = x; f.tz = z } }
    for (const [id, f] of this.people) {
      const px = f.x, pz = f.z
      if (id === this.you) {      // walk at once, and let the server's answer pull it straight
        const p = walk({ x: f.x, z: f.z }, dx, dz, dt), pull = 1 - Math.exp(-dt * (dx || dz ? 3.5 : 9)); f.x = p.x + (f.tx - p.x) * pull; f.z = p.z + (f.tz - p.z) * pull
      } else { const s = 1 - Math.exp(-dt * 12); f.x += (f.tx - f.x) * s; f.z += (f.tz - f.z) * s }
      const vx = (f.x - px) / dt, vz = (f.z - pz) / dt, v = Math.hypot(vx, vz)
      if (v > 0.6) { const want = Math.atan2(vx, vz); f.face += Math.atan2(Math.sin(want - f.face), Math.cos(want - f.face)) * Math.min(1, dt * 12) }
      f.stride += v * dt * 1.9
      const swing = Math.min(1, v / 4) * 0.8
      f.legs.forEach((l, i) => { l.rotation.x = Math.sin(f.stride * 2 + i * Math.PI) * swing }); f.arms.forEach((a, i) => { a.rotation.x = Math.sin(f.stride * 2 + (1 - i) * Math.PI) * swing * 0.8 })
      f.g.position.set(f.x, 0.1 + Math.abs(Math.sin(f.stride * 2)) * 0.07 * Math.min(1, v / 4), f.z); f.g.rotation.y = f.face
    }
    const me = this.people.get(this.you)
    this.d.focus(me ? me.x * 0.12 : 0, 0.5, me ? me.z * 0.12 : 0)
    this.pads.forEach((p, i) => { p.letter.sprite.position.y = 3.4 + Math.sin(time * 2 + i) * 0.12; if (this.pinned === i) p.top.emissiveIntensity = 0.6 + Math.sin(time * 6) * 0.25 })
  }
  /** How much of the picture the question covers, at the right or at the bottom. */
  cover(right: number, bottom: number) { this.d.cover(right, bottom) }
  dispose() { removeEventListener('keydown', this.down); removeEventListener('keyup', this.up); removeEventListener('blur', this.stop); this.d.dispose() }
}
