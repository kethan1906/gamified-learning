/** The motorboat, lofted from hull sections, and the arrows that show its velocities. */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { size, type Vec } from '../sim/river'
import { signTexture } from '../core/textures'

const LENGTH = 6.4
/** Hull sections from stern (0) to bow (1): half beam, chine half beam, chine height, keel height, gunwale height. */
const section = (t: number) => {
  const taper = 1 - Math.max(0, (t - 0.45) / 0.55) ** 2.3
  return { beam: 1.18 * taper + 0.02, chine: 0.92 * taper * (1 - 0.25 * t) + 0.01, chineY: -0.12 + 0.62 * Math.max(0, t - 0.45) ** 1.5 * 2, keelY: -0.42 + 1.02 * Math.max(0, (t - 0.55) / 0.45) ** 2.2, topY: 0.62 + 0.34 * t * t }
}
const loft = (rows: THREE.Vector3[][], flip = false) => {
  const pos: number[] = [], idx: number[] = [], w = rows[0].length
  rows.forEach((r) => r.forEach((p) => pos.push(p.x, p.y, p.z)))
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < w - 1; k++) { const a = i * w + k; idx.push(...(flip ? [a, a + w, a + 1, a + 1, a + w, a + w + 1] : [a, a + 1, a + w, a + 1, a + w + 1, a + w])) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  return flat
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const plain = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n }

export const buildBoat = () => {
  const group = new THREE.Group()
  const ts = Array.from({ length: 25 }, (_, i) => i / 24)
  const z = (t: number) => (t - 0.5) * LENGTH
  const add = (geo: THREE.BufferGeometry, m: THREE.MeshStandardMaterialParameters) => { const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...m })); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh }

  const side = (from: number, to: number) => mergeGeometries([-1, 1].map((s) => loft(ts.map((t) => { const c = section(t); const at = (k: number) => v(s * THREE.MathUtils.lerp(c.chine, c.beam, k), THREE.MathUtils.lerp(c.chineY, c.topY, k), z(t)); return [at(from), at((from + to) / 2), at(to)] }), s > 0)))!
  add(side(0, 0.42), { color: '#12333f', roughness: 0.3, metalness: 0.1 })
  add(side(0.42, 0.56), { color: '#f2ede0', roughness: 0.3 })
  add(side(0.56, 1), { color: '#e2571b', roughness: 0.22, metalness: 0.15 })
  add(mergeGeometries([-1, 1].map((s) => loft(ts.map((t) => { const c = section(t); return [v(0, c.keelY, z(t)), v(s * c.chine, c.chineY, z(t))] }), s < 0)))!, { color: '#e9e4d6', roughness: 0.5 })
  const stern = section(0)
  add(loft([[v(-stern.beam, stern.topY, z(0)), v(stern.beam, stern.topY, z(0))], [v(-stern.chine, stern.chineY, z(0)), v(stern.chine, stern.chineY, z(0))], [v(0, stern.keelY, z(0)), v(0, stern.keelY, z(0))]]), { color: '#12333f', roughness: 0.35 })
  // Foredeck, cockpit sides and teak floor.
  const front = ts.filter((t) => t >= 0.56)
  add(loft(front.map((t) => { const c = section(t); return [-1, -0.5, 0, 0.5, 1].map((k) => v(k * c.beam, c.topY + 0.07 * (1 - k * k), z(t))) }), true), { color: '#f2ede0', roughness: 0.4 })
  const rear = ts.filter((t) => t <= 0.585)
  add(mergeGeometries([-1, 1].map((s) => loft(rear.map((t) => { const c = section(t); return [v(s * c.beam, c.topY, z(t)), v(s * (c.beam - 0.17), c.topY + 0.02, z(t)), v(s * (c.beam - 0.2), 0.1, z(t))] }), s < 0)))!, { color: '#f2ede0', roughness: 0.45 })
  const planks = signTexture([''], '#8a5a34', '#000', 128, 128)
  add(new THREE.PlaneGeometry(1.95, 3.7).rotateX(-Math.PI / 2).translate(0, 0.12, z(0.29)), { map: planks, roughness: 0.75 })
  // Windscreen, seats, console, wheel and outboard.
  add(loft([0, 1].map((h) => [-0.95, -0.6, 0, 0.6, 0.95].map((x) => v(x * (1 - 0.12 * h), 0.78 + 0.48 * h, z(0.585) + 0.42 * (1 - (x / 0.95) ** 2) - 0.32 * h)))), { color: '#0d1a20', roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.55 })
  const block = (w: number, h: number, d: number, x: number, y: number, zz: number, tilt = 0) => plain(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, zz))
  add(mergeGeometries([-0.5, 0.5].flatMap((x) => [block(0.6, 0.22, 0.6, x, 0.4, -0.35), block(0.6, 0.62, 0.14, x, 0.76, -0.68, -0.18)]).concat(block(1.7, 0.24, 0.5, 0, 0.4, -2.0), block(1.7, 0.42, 0.14, 0, 0.68, -2.3, -0.15)))!, { color: '#d8cbb0', roughness: 0.8 })
  add(mergeGeometries([block(1.7, 0.5, 0.3, 0, 0.55, 0.42), plain(new THREE.TorusGeometry(0.17, 0.025, 8, 24).rotateX(-0.5).translate(0.5, 0.92, 0.2))])!, { color: '#1b2226', roughness: 0.6 })
  const motor = add(mergeGeometries([block(0.46, 0.55, 0.62, 0, 0.86, -3.48), block(0.36, 0.14, 0.5, 0, 1.2, -3.48), block(0.18, 1.1, 0.26, 0, 0.1, -3.5), block(0.34, 0.3, 0.3, 0, 0.5, -3.25)])!, { color: '#23292d', roughness: 0.35, metalness: 0.3 })
  const rail = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(-0.95, 0.95, 0.9), v(-0.7, 1.12, 1.9), v(0, 1.2, 2.75), v(0.7, 1.12, 1.9), v(0.95, 0.95, 0.9)]), 30, 0.022, 6), { color: '#cfd4d6', roughness: 0.2, metalness: 0.9 })
  rail.receiveShadow = false
  return { group, motor }
}

/** A flat-shaded arrow lying over the water. Its length is the size of the velocity. */
class Arrow {
  readonly group = new THREE.Group()
  private readonly shaft: THREE.Mesh
  private readonly head: THREE.Mesh
  constructor(color: string, order: number) {
    const mat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.95, fog: false, toneMapped: false })
    this.shaft = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 1).translate(0, 0, 0.5), mat)
    this.head = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.1, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1, 0.18, 1).translate(0, 0, 0.55), mat)
    this.group.add(this.shaft, this.head)
    this.group.traverse((o) => { o.renderOrder = order })
  }
  set(x: number, y: number, z: number, dx: number, dz: number) {
    const l = Math.hypot(dx, dz)
    this.group.visible = l > 0.4
    this.group.position.set(x, y, z)
    this.group.rotation.y = Math.atan2(dx, dz)
    this.shaft.scale.z = Math.max(0.05, l - 1)
    this.head.position.z = Math.max(0, l - 1.1)
  }
}

export const VECTOR_COLORS = { water: '#ff8a3c', current: '#46b8ff', ground: '#fff3c9' }
/** Boat over water, then water over ground, tip to tail; the resultant closes the triangle. */
export class VectorTriangle {
  readonly group = new THREE.Group()
  private readonly arrows = [new Arrow(VECTOR_COLORS.water, 21), new Arrow(VECTOR_COLORS.current, 22), new Arrow(VECTOR_COLORS.ground, 23)]
  constructor() { this.arrows.forEach((a) => this.group.add(a.group)) }
  update(x: number, y: number, z: number, water: Vec, current: Vec) {
    const k = 1.25, [wx, wz, cx, cz] = [water[0] * k, -water[1] * k, current[0] * k, -current[1] * k]
    this.arrows[0].set(x, y, z, wx, wz)
    this.arrows[1].set(x + wx, y, z + wz, cx, cz)
    this.arrows[2].set(x, y, z, wx + cx, wz + cz)
    this.group.visible = size(water) + size(current) > 0.5
  }
}
