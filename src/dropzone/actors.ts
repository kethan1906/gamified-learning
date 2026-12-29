/** The cartoon people, their parachutes, and the plane. All built from simple shapes. */
import * as THREE from 'three'
import { disposeTree } from '../jeeverse/core/stage'
import { bake, clear, mat } from '../topic/diorama'

export const SUITS = ['#ff6b35', '#3fa7d6', '#59cd90', '#fac05e', '#ee6352', '#a06cd5', '#ff8fab', '#2ec4b6', '#c5d86d', '#7b8cde']
export class Fighter {
  readonly group = new THREE.Group()
  private readonly body = new THREE.Group()
  private readonly arms: THREE.Group[] = []; private readonly legs: THREE.Group[] = []
  private readonly canopy = new THREE.Group(); private readonly lines: THREE.LineSegments
  readonly bubble: THREE.Mesh
  readonly blaster = new THREE.Group()
  private stride = 0

  constructor(color: string, bubble: boolean) {
    const suit = mat(color, { roughness: 0.6 }), dark = mat('#2b3440', { roughness: 0.6 }), skin = mat('#f0bd94', { roughness: 0.6 }), white = mat('#fbfaf5'), part = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o }
    const still = new THREE.Group()
    part(new THREE.CapsuleGeometry(0.29, 0.42, 6, 18), suit, 0, 1.08, 0, still); part(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 20), dark, 0, 0.86, 0, still)
    part(new THREE.SphereGeometry(0.25, 24, 18), skin, 0, 1.62, 0, still); part(new THREE.SphereGeometry(0.29, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), suit, 0, 1.66, 0.02, still)
    part(new THREE.BoxGeometry(0.4, 0.14, 0.12), dark, 0, 1.64, -0.2, still); for (const s of [-1, 1]) part(new THREE.BoxGeometry(0.15, 0.09, 0.02), mat('#9fe3ff', { roughness: 0.1 }), s * 0.1, 1.64, -0.265, still)
    part(new THREE.BoxGeometry(0.42, 0.52, 0.22), white, 0, 1.14, 0.32, still); part(new THREE.BoxGeometry(0.3, 0.16, 0.05), suit, 0, 1.2, 0.45, still)
    bake(still); this.body.add(still)
    for (const s of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(s * 0.33, 1.32, 0); part(new THREE.CapsuleGeometry(0.09, 0.4, 4, 12), suit, 0, -0.24, 0, arm); part(new THREE.SphereGeometry(0.1, 12, 10), white, 0, -0.52, 0, arm); this.body.add(arm); this.arms.push(arm)
      const leg = new THREE.Group(); leg.position.set(s * 0.15, 0.82, 0); part(new THREE.CapsuleGeometry(0.11, 0.42, 4, 12), dark, 0, -0.3, 0, leg); part(new THREE.BoxGeometry(0.2, 0.14, 0.34), white, 0, -0.72, -0.06, leg); this.body.add(leg); this.legs.push(leg)
    }
    part(new THREE.CylinderGeometry(0.1, 0.12, 0.75, 16).rotateX(Math.PI / 2), dark, 0, 0, -0.35, this.blaster); part(new THREE.CylinderGeometry(0.17, 0.12, 0.25, 18).rotateX(Math.PI / 2), mat('#ffd43b'), 0, 0, -0.78, this.blaster); part(new THREE.SphereGeometry(0.17, 16, 12), clear('#9fe3ff', 0.7), 0, 0.17, -0.2, this.blaster)
    this.blaster.position.set(0.3, 1.25, -0.25); this.body.add(this.blaster); this.group.add(this.body)
    // The canopy: ten gores in two colours, pulled to a dome.
    for (let k = 0; k < 10; k++) { const gore = new THREE.Mesh(new THREE.SphereGeometry(4.3, 5, 9, k * Math.PI / 5, Math.PI / 5, 0, Math.PI * 0.4), new THREE.MeshStandardMaterial({ color: k % 2 ? '#fffaf0' : color, side: THREE.DoubleSide, roughness: 0.75 })); gore.castShadow = true; this.canopy.add(gore) }
    this.canopy.scale.setScalar(0.01); this.group.add(this.canopy)
    this.lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(60), 3)), new THREE.LineBasicMaterial({ color: '#fdfdf5', transparent: true, opacity: 0.8 })); this.lines.frustumCulled = false; this.group.add(this.lines)
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.15, 28, 20), clear('#8fd8ff', 0.2, { roughness: 0.05, metalness: 0.3 })); this.bubble.position.y = 1; this.bubble.visible = bubble; this.group.add(this.bubble)
  }

  /** `open` is how far the canopy has filled, `air` how much the body lies flat in the wind. */
  pose(dt: number, o: { speed: number; air: number; open: number; aim: number | null; sway: number; time: number }) {
    this.stride += o.speed * dt * 1.9
    const swing = Math.sin(this.stride) * Math.min(1, o.speed / 4), k = 1 - Math.exp(-dt * 9), to = (v: number, x: number) => v + (x - v) * k
    this.body.rotation.x = to(this.body.rotation.x, -1.25 * o.air); this.body.position.y = to(this.body.position.y, o.air * 0.9)
    this.legs.forEach((l, i) => { l.rotation.x = to(l.rotation.x, (i ? 1 : -1) * swing * 0.9 + o.air * 0.5); l.rotation.z = to(l.rotation.z, (i ? 1 : -1) * o.air * 0.35) })
    this.arms.forEach((a, i) => { a.rotation.x = to(a.rotation.x, o.open > 0.1 ? Math.PI * 0.92 : o.aim !== null ? 1.45 + o.aim : (i ? -1 : 1) * swing * 0.8); a.rotation.z = to(a.rotation.z, (i ? 1 : -1) * (o.air * 1.25 + (o.aim !== null && !o.open ? -0.35 : 0.08))) })
    this.blaster.visible = o.aim !== null && !o.open; this.blaster.rotation.x = o.aim ?? 0
    const s = Math.max(0.01, o.open), wide = Math.max(0.01, o.open ** 1.4); this.canopy.visible = this.lines.visible = o.open > 0.02
    this.canopy.scale.set(wide, 0.35 + s * 0.45, wide); this.canopy.position.set(0, 1.4 + 3.9 * s, 0); this.canopy.rotation.z = Math.sin(o.time * 1.3) * 0.04; this.group.rotation.z = o.open > 0.1 ? o.sway * 0.35 : 0
    if (this.lines.visible) { const p = this.lines.geometry.attributes.position as THREE.BufferAttribute, r = 4.3 * Math.sin(Math.PI * 0.4) * wide, y = this.canopy.position.y + 4.3 * Math.cos(Math.PI * 0.4) * this.canopy.scale.y; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; p.setXYZ(i * 2, (i % 2 ? 0.2 : -0.2), 1.5, 0.15); p.setXYZ(i * 2 + 1, Math.cos(a) * r, y, Math.sin(a) * r) } p.needsUpdate = true }
  }
  dispose() { this.group.removeFromParent(); disposeTree(this.group) }
}

export const buildPlane = () => {
  const g = new THREE.Group(), hull = mat('#f4f1e8', { roughness: 0.4 }), red = mat('#e8532f', { roughness: 0.4 }), dark = mat('#2b3440'), props: THREE.Object3D[] = [], still = new THREE.Group()
  const part = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = still) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; to.add(o); return o }
  part(new THREE.CapsuleGeometry(1.7, 10, 8, 28).rotateX(Math.PI / 2), hull, 0, 0, 0); part(new THREE.CylinderGeometry(1.72, 1.72, 1.2, 28).rotateX(Math.PI / 2), red, 0, 0, 1.5); part(new THREE.SphereGeometry(1.3, 24, 16), mat('#7fc4e8', { roughness: 0.1 }), 0, 0.75, -5.2)
  part(new THREE.BoxGeometry(24, 0.32, 3), hull, 0, 1.6, -0.5); for (const s of [-1, 1]) { part(new THREE.BoxGeometry(3, 0.36, 3.05), red, s * 10.6, 1.6, -0.5); part(new THREE.CapsuleGeometry(0.6, 1.8, 6, 18).rotateX(Math.PI / 2), dark, s * 5, 1.2, -1.6); const prop = new THREE.Group(); prop.position.set(s * 5, 1.2, -3.2); for (let k = 0; k < 3; k++) { const b = part(new THREE.BoxGeometry(0.2, 3.2, 0.06), dark, 0, 0, 0, prop); b.rotation.z = k * Math.PI / 3 } g.add(prop); props.push(prop) }
  part(new THREE.BoxGeometry(9, 0.26, 1.9), hull, 0, 0.9, 6.2); part(new THREE.BoxGeometry(0.28, 3.4, 2.2), red, 0, 2.2, 6.3); part(new THREE.BoxGeometry(0.1, 2.3, 1.7), dark, 1.7, 0.05, 2.9)
  bake(still); g.add(still)
  return { group: g, spin: (dt: number) => props.forEach((p) => { p.rotation.z += dt * 34 }) }
}
