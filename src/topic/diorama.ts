/** The studio every topic game is staged in: one block of colour, soft light, and a camera the player can turn. */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Verdict } from '../../shared/games/types'
import type { SubjectId } from '../../shared/syllabus'
import { disposeTree, Stage } from '../jeeverse/core/stage'
import { activeTier } from '../jeeverse/core/settings'
import { canvasTexture } from '../jeeverse/core/textures'

export const SUBJECT_COLORS: Record<SubjectId, string> = { physics: '#17365e', chemistry: '#0d4b46', mathematics: '#4b2d6e', biology: '#5e2238' }
export const HOT = '#ffe66b'
export const GOOD = '#74e3a8'
export const BAD = '#ff8f7a'
export type V = [number, number, number]

export interface View { target: V; yaw: number; pitch: number; dist: number; min?: number; max?: number; span: number }
/** What a scene does. `preview` follows the controls; `run` plays the move out and resolves when the result can be shown. */
export interface Scene {
  preview: (move: number[]) => void
  run: (move: number[], verdict: Verdict) => Promise<void>
  tick?: (dt: number, time: number) => void
  /** The player tapped this object. Return the option it stands for. */
  tap?: (object: THREE.Object3D) => number | null
  /** The verdict is on the screen. Names and answers may appear now. */
  reveal?: (move: number[], verdict: Verdict) => void
}
export type SceneMaker<D> = (d: Diorama, data: D) => Scene

/** High quality draws the background through a tone curve that darkens it. This undoes that in advance. */
const lifted = (color: THREE.Color) => { const low = Math.min(color.r, color.g, color.b), lift = low < 0.04 ? Math.sqrt(low / 6.25) - low : 0.04; return new THREE.Color(color.r + lift, color.g + lift, color.b + lift) }

export class Diorama {
  readonly stage: Stage
  readonly scene: THREE.Scene
  /** Things placed here cast shadows and are removed with the scene. */
  readonly root = new THREE.Group()
  readonly world: THREE.Color
  time = 0
  speed = 1
  private yaw = 0; private pitch = 0.4; private dist = 10; private wantDist = 10
  private readonly target = new THREE.Vector3(); private readonly wantTarget = new THREE.Vector3()
  private view: View = { target: [0, 0, 0], yaw: 0, pitch: 0.4, dist: 10, span: 10 }
  private readonly key = new THREE.DirectionalLight('#ffffff', 2.4)
  private readonly fingers = new Map<number, { x: number; y: number }>()
  private moved = 0; private pinch = 0; private frame = 0; private last = 0
  private readonly jobs = new Set<(dt: number) => boolean>()
  private actor: Scene | null = null
  /** Room at the side or the bottom that the panel covers, as a share of the screen. */
  private inset = { right: 0, bottom: 0 }
  onTap: ((option: number) => void) | null = null

  constructor(readonly canvas: HTMLCanvasElement, subject: SubjectId) {
    this.stage = new Stage(canvas, activeTier(), 0.18, 0.18)
    const { scene, renderer, tier } = this.stage
    this.scene = scene
    this.world = new THREE.Color(SUBJECT_COLORS[subject])
    renderer.toneMapping = THREE.NeutralToneMapping
    scene.background = tier === 'high' ? lifted(this.world) : this.world
    const hall = new THREE.Scene()
    hall.background = this.world.clone().lerp(new THREE.Color('#ffffff'), 0.12)
    for (const [w, h, x, y, z, power] of [[10, 2, 0, 7, 0, 8], [2, 7, -8, 3, 3, 5], [2, 7, 8, 3, 2, 4], [10, 1, 0, 3, -8, 3]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); hall.add(m) }
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(hall, 0.03).texture
    scene.environmentIntensity = 0.75
    pmrem.dispose(); disposeTree(hall)
    this.key.castShadow = tier !== 'low'
    this.key.shadow.mapSize.setScalar(tier === 'high' ? 2048 : 1024)
    this.key.shadow.bias = -0.0005
    const rim = new THREE.DirectionalLight('#ffffff', 1.1)
    rim.position.set(-6, 5, -8)
    scene.add(this.key, this.key.target, rim, this.root)
    canvas.addEventListener('pointerdown', this.down); canvas.addEventListener('pointermove', this.move)
    canvas.addEventListener('pointerup', this.up); canvas.addEventListener('pointercancel', this.up)
    canvas.addEventListener('wheel', this.wheel, { passive: false })
  }

  look(view: View) {
    this.view = view
    this.yaw = view.yaw; this.pitch = view.pitch; this.dist = this.wantDist = view.dist
    this.target.set(...view.target); this.wantTarget.copy(this.target)
    const s = view.span, cam = this.key.shadow.camera
    this.key.position.copy(this.target).add(new THREE.Vector3(0.55, 1.1, 0.75).multiplyScalar(s * 1.4)); this.key.target.position.copy(this.target)
    cam.left = cam.bottom = -s; cam.right = cam.top = s; cam.near = 0.1; cam.far = s * 5
    cam.updateProjectionMatrix()
    this.key.shadow.normalBias = s * 0.003
    this.stage.camera.near = Math.max(0.01, view.dist * 0.01); this.stage.camera.far = view.dist * 40
  }
  /** Move the camera's attention, for example to follow a ball. */
  focus(x: number, y: number, z: number, dist?: number) { this.wantTarget.set(x, y, z); if (dist) this.wantDist = dist }
  home() { this.wantTarget.set(...this.view.target); this.wantDist = this.view.dist }
  cover(right: number, bottom: number) { this.inset = { right, bottom } }

  private down = (e: PointerEvent) => { this.canvas.setPointerCapture(e.pointerId); this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.fingers.size === 1) this.moved = 0; else this.pinch = this.gap() }
  private gap() { const [a, b] = [...this.fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  private move = (e: PointerEvent) => {
    const f = this.fingers.get(e.pointerId)
    if (!f) return
    const dx = e.clientX - f.x, dy = e.clientY - f.y
    f.x = e.clientX; f.y = e.clientY
    this.moved += Math.abs(dx) + Math.abs(dy)
    if (this.fingers.size === 1) { this.yaw -= dx * 0.006; this.pitch = Math.min(1.45, Math.max(-0.35, this.pitch + dy * 0.005)) } else if (this.fingers.size === 2) { const g = this.gap(); this.zoom(this.pinch / g); this.pinch = g }
  }
  private up = (e: PointerEvent) => {
    const single = this.fingers.size === 1
    this.fingers.delete(e.pointerId)
    if (e.type !== 'pointerup' || !single || this.moved > 9 || !this.actor?.tap || !this.onTap) return
    const box = this.canvas.getBoundingClientRect(), ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), this.stage.camera)
    for (const hit of ray.intersectObjects(this.root.children, true)) {
      let o: THREE.Object3D | null = hit.object
      while (o && !o.userData.tap) o = o.parent
      const option = o ? this.actor.tap(o) : null
      if (option !== null) return this.onTap(option)
      if (!hit.object.userData.clear) return
    }
  }
  private wheel = (e: WheelEvent) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.001)) }
  private zoom(k: number) { this.wantDist = Math.min(this.view.max ?? this.view.dist * 2, Math.max(this.view.min ?? this.view.dist * 0.35, this.wantDist * k)) }

  /** Run `work` each frame with its progress from 0 to 1. Resolves at the end. */
  play(seconds: number, work: (t: number, dt: number) => void): Promise<void> {
    let t = 0
    return new Promise((done) => { const job = (dt: number) => { t = Math.min(1, t + dt / seconds); work(t, dt); if (t >= 1) done(); return t >= 1 }; this.jobs.add(job) })
  }
  wait(seconds: number) { return this.play(seconds, () => {}) }

  /** Turn slowly by itself, behind a menu. */
  drift = 0
  start(actor: Scene) { this.actor = actor; this.last = performance.now(); cancelAnimationFrame(this.frame); this.frame = requestAnimationFrame(this.loop) }
  /** On a slow device the first frame can carry a time from before `start`, so a step is never negative. */
  private loop = (now: number) => { this.frame = requestAnimationFrame(this.loop); this.step(Math.min(0.05, Math.max(0, (now - this.last) / 1000))); this.last = now }
  step(dt: number) {
    const t = dt * this.speed
    this.time += t
    this.yaw += this.drift * dt
    for (const job of [...this.jobs]) if (job(t)) this.jobs.delete(job)
    this.actor?.tick?.(t, this.time)
    const { camera, canvas } = this.stage, k = 1 - Math.exp(-dt * 5)
    this.dist += (this.wantDist - this.dist) * k; this.target.lerp(this.wantTarget, k)
    // Stand back on narrow screens so that the whole set stays in view, and shift the picture out from under the panel.
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, free = (w * (1 - this.inset.right)) / (h * (1 - this.inset.bottom)), d = this.dist * Math.max(1, 1.45 / free) / Math.max(0.55, 1 - this.inset.bottom * 0.75)
    camera.position.set(this.target.x + d * Math.sin(this.yaw) * Math.cos(this.pitch), this.target.y + d * Math.sin(this.pitch), this.target.z + d * Math.cos(this.yaw) * Math.cos(this.pitch))
    camera.fov = 38
    camera.lookAt(this.target)
    camera.setViewOffset(w, h, w * this.inset.right / 2, h * this.inset.bottom / 2, w, h)
    this.stage.render(dt)
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.canvas.removeEventListener('wheel', this.wheel)
    this.jobs.clear()
    this.stage.dispose()
  }

  /* ---------- building blocks ---------- */
  add<T extends THREE.Object3D>(object: T, at?: V, parent: THREE.Object3D = this.root): T { if (at) object.position.set(...at); parent.add(object); return object }
  mesh(geometry: THREE.BufferGeometry, material: THREE.Material, at?: V, parent?: THREE.Object3D) { const m = new THREE.Mesh(geometry, material); m.castShadow = !material.transparent; m.receiveShadow = true; return this.add(m, at, parent) }
  /** A lighter shade of the world colour, for floors and stands. */
  tone(white: number) { return `#${this.world.clone().lerp(new THREE.Color('#ffffff'), white).getHexString()}` }
  /** The stand the scene rests on. */
  plate(radius: number, y = 0, thick = radius * 0.05) { return this.mesh(new THREE.CylinderGeometry(radius, radius, thick, 96), mat(this.tone(0.1), { roughness: 0.85 }), [0, y - thick / 2, 0]) }
  label(text: string, size: number, at: V, options: { color?: string; ink?: string; parent?: THREE.Object3D } = {}) { const l = new Label(size, options.color, options.ink); l.set(text); this.add(l.sprite, at, options.parent); return l }
}

export const mat = (color: THREE.ColorRepresentation, extra: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, ...extra })
/** See-through material that does not hide what is inside it. */
export const clear = (color: THREE.ColorRepresentation, opacity: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.2, depthWrite: false, ...extra })
export const glow = (color: THREE.ColorRepresentation, power = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power, roughness: 0.5 })

/** Text that faces the camera. It is drawn over the scene, so it can always be read. */
export class Label {
  readonly sprite: THREE.Sprite
  private text = ''
  constructor(private readonly size: number, private readonly color = 'rgba(23,25,28,.82)', private readonly ink = '#fff') { this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, toneMapped: false })); this.sprite.renderOrder = 20; this.sprite.userData.clear = true }
  set(text: string) {
    if (text === this.text) return
    this.text = text
    const material = this.sprite.material, font = '700 44px "Hanken Grotesk Variable", sans-serif', ruler = document.createElement('canvas').getContext('2d')!
    ruler.font = font
    const w = Math.max(72, Math.ceil(ruler.measureText(text).width) + 40)
    material.map?.dispose()
    material.map = canvasTexture(w, 72, (c) => { c.fillStyle = this.color; c.beginPath(); c.roundRect(0, 0, w, 72, 36); c.fill(); c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = this.ink; c.fillText(text, w / 2, 38) })
    material.needsUpdate = true
    this.sprite.scale.set(this.size * w / 72, this.size, 1)
  }
  show(on: boolean) { this.sprite.visible = on }
}

/** An arrow between two points that can be moved. */
export class Arrow {
  readonly group = new THREE.Group()
  private readonly shaft: THREE.Mesh; private readonly head: THREE.Mesh
  constructor(color: string, private readonly thick: number, bright = false) {
    const m = bright ? glow(color, 0.7) : mat(color)
    this.shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16).translate(0, 0.5, 0), m); this.head = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24).translate(0, 0.5, 0), m)
    this.shaft.castShadow = this.head.castShadow = true
    this.group.add(this.shaft, this.head)
  }
  set(from: THREE.Vector3, to: THREE.Vector3) {
    const along = to.clone().sub(from), long = along.length()
    this.group.visible = long > this.thick * 0.5
    if (!this.group.visible) return this
    const tip = Math.min(long * 0.6, this.thick * 5)
    this.group.position.copy(from); this.group.quaternion.setFromUnitVectors(UP, along.normalize())
    this.shaft.scale.set(this.thick, long - tip, this.thick); this.head.position.y = long - tip; this.head.scale.set(this.thick * 2.4, tip, this.thick * 2.4)
    return this
  }
}
const UP = new THREE.Vector3(0, 1, 0)
export const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Dots left behind by something that moves. */
export class Trail {
  readonly mesh: THREE.InstancedMesh
  private n = 0; private readonly last = new THREE.Vector3(Infinity, 0, 0); private readonly m = new THREE.Matrix4()
  constructor(color: string, size: number, private readonly gap: number, private readonly max = 700) { this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 8, 6), new THREE.MeshBasicMaterial({ color, toneMapped: false }), max); this.mesh.count = 0; this.mesh.frustumCulled = false }
  add(p: THREE.Vector3) { if (this.n >= this.max || p.distanceTo(this.last) < this.gap) return; this.last.copy(p); this.mesh.setMatrixAt(this.n++, this.m.setPosition(p)); this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true }
  clear() { this.n = this.mesh.count = 0; this.last.set(Infinity, 0, 0) }
}
export const tube = (points: THREE.Vector3[], radius: number, material: THREE.Material, closed = false, tension = 0.5) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, 'catmullrom', tension), Math.max(24, points.length * 12), radius, 14, closed), material)
/** Straight pipes with a ball at every corner. */
export const pipe = (points: THREE.Vector3[], radius: number, material: THREE.Material) => { const g = new THREE.Group(); points.forEach((p, i) => { const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), material); ball.position.copy(p); g.add(ball); if (!i) return; const a = points[i - 1], rod = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, a.distanceTo(p), 12), material); rod.position.copy(a).lerp(p, 0.5); rod.quaternion.setFromUnitVectors(UP, p.clone().sub(a).normalize()); rod.castShadow = true; g.add(rod) }); return g }
/**
 * Join the still parts of a group into one mesh per look, so that a crowded scene is drawn in a few calls. Whatever a
 * scene moves by itself must be left out. The group itself may still move.
 */
export const bake = (group: THREE.Object3D) => {
  group.updateMatrixWorld(true)
  const home = group.matrixWorld.clone().invert(), looks = new Map<string, THREE.Mesh[]>()
  group.traverse((o) => {
    const m = o as THREE.Mesh, look = m.material as THREE.MeshStandardMaterial
    if (!m.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || !look.isMeshStandardMaterial || look.map || look.vertexColors) return
    const key = [look.color.getHexString(), look.roughness, look.metalness, look.opacity, look.transparent, look.side, look.depthWrite, look.emissive.getHexString(), look.emissiveIntensity, m.castShadow, m.userData.clear].join()
    looks.set(key, [...(looks.get(key) ?? []), m])
  })
  for (const list of looks.values()) {
    if (list.length < 2) continue
    const parts = list.map((m) => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name); return g.applyMatrix4(home.clone().multiply(m.matrixWorld)) })
    const joined = new THREE.Mesh(mergeGeometries(parts), list[0].material)
    joined.castShadow = list[0].castShadow; joined.receiveShadow = true; joined.userData = { ...list[0].userData }
    parts.forEach((g) => g.dispose())
    for (const m of list) { m.geometry.dispose(); if (m.material !== joined.material) (m.material as THREE.Material).dispose(); m.removeFromParent() }
    group.add(joined)
  }
}
export const ease = (t: number) => t * t * (3 - 2 * t)
/** A little burst for a hit. */
export const burst = (d: Diorama, at: THREE.Vector3, color: string, size: number) => {
  const n = 26, m = new THREE.InstancedMesh(new THREE.SphereGeometry(size * 0.034, 8, 6), new THREE.MeshBasicMaterial({ color, toneMapped: false }), n), dirs = Array.from({ length: n }, (_, i) => { const a = i * 2.4, y = 0.15 + 0.85 * (i / n); return new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)).multiplyScalar(size * (0.6 + (i % 5) * 0.12)) }), k = new THREE.Matrix4()
  m.frustumCulled = false
  d.add(m)
  void d.play(0.9, (t) => { const out = 1 - (1 - t) ** 3; dirs.forEach((v, i) => m.setMatrixAt(i, k.makeScale(1 - t, 1 - t, 1 - t).setPosition(at.x + v.x * out, at.y + v.y * out - size * 0.5 * t * t, at.z + v.z * out))); m.instanceMatrix.needsUpdate = true }).then(() => { m.removeFromParent(); disposeTree(m) })
}
