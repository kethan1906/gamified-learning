/** The car you see: body roll, spinning and steering wheels, brake lights. It only follows the simulation. */
import * as THREE from 'three'
import { PAINTS } from '../../../shared/jeeverse'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { model } from '../core/assets'
import { settings, type Tier } from '../core/settings'
import { puffTexture } from '../core/textures'
import type { CarState } from '../sim/car'
import { damp } from '../sim/math'

const WHEELS: [number, number, number][] = [[0.976, 0.384, 1.486], [-0.976, 0.384, 1.486], [0.982, 0.384, -1.314], [-0.982, 0.384, -1.314]]
export const paintColor = (id: string) => (PAINTS.find((p) => p.id === id) ?? PAINTS[0]).color

/** Traffic and holograms are baked to two meshes, painted and not, so that a full road stays cheap to draw. */
let baked: { paint: THREE.BufferGeometry; rest: THREE.BufferGeometry } | null = null
const bake = (source: THREE.Group) => {
  if (baked) return baked
  const paint: THREE.BufferGeometry[] = [], rest: THREE.BufferGeometry[] = []
  source.updateMatrixWorld(true)
  const take = (name: string, extra: THREE.Matrix4) => source.getObjectByName(name)!.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const mat = m.material as THREE.MeshStandardMaterial, src = m.geometry, count = src.attributes.position.count
    const g = new THREE.BufferGeometry(), v = new THREE.Vector3()
    const world = extra.clone().multiply(m.matrixWorld), turn = new THREE.Matrix3().getNormalMatrix(world)
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3)
    const c = mat.name === 'headlight' ? new THREE.Color(3, 3, 3.2) : mat.name === 'brakelight' ? new THREE.Color(2.2, 0.05, 0.03) : mat.color
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(world).toArray(pos, i * 3)
      v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(turn).normalize().toArray(nor, i * 3)
      c.toArray(col, i * 3)
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setIndex([...src.index!.array])
    ;(mat.name === 'paint' ? paint : rest).push(g)
  })
  take('body', new THREE.Matrix4())
  for (const [x, y, z] of WHEELS) take('wheel', new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(x < 0 ? Math.PI : 0)))
  baked = { paint: mergeGeometries(paint)!, rest: mergeGeometries(rest)! }
  baked.paint.userData.shared = baked.rest.userData.shared = true
  return baked
}

export class Vehicle {
  readonly group = new THREE.Group()
  private readonly chassis = new THREE.Group()
  private readonly wheels: { steer: THREE.Group; spin: THREE.Group; front: boolean }[] = []
  private readonly brakes: THREE.MeshStandardMaterial
  private readonly paint: THREE.MeshStandardMaterial
  private pitch = 0
  private roll = 0
  private spin = 0

  static async create(tier: Tier, options: { ghost?: string; color?: string; low?: boolean } = {}) {
    return new Vehicle(await model(options.low || tier === 'low' ? 'carLow' : 'carHigh'), tier, options)
  }

  private constructor(source: THREE.Group, tier: Tier, { ghost, color, low }: { ghost?: string; color?: string; low?: boolean }) {
    const tint = new THREE.Color(color ?? paintColor(settings.get().paint))
    this.paint = tier === 'high' && !low
      ? new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.38, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 })
      : new THREE.MeshStandardMaterial({ color: tint, roughness: 0.2, metalness: 0.3 })
    this.brakes = new THREE.MeshStandardMaterial({ color: '#400', emissive: '#ff1a0a', emissiveIntensity: 0.4 })
    const special: Record<string, THREE.Material> = {
      paint: this.paint, brakelight: this.brakes,
      headlight: new THREE.MeshStandardMaterial({ color: '#dfe8ff', emissive: '#e8f0ff', emissiveIntensity: 2.2 }),
      signal: new THREE.MeshStandardMaterial({ color: '#7a2a00', emissive: '#ff7a10', emissiveIntensity: 0.25 }),
      glass: new THREE.MeshStandardMaterial({ color: '#0a0d10', roughness: 0.04, metalness: 0.6 }),
    }
    const hologram = ghost ? new THREE.MeshBasicMaterial({ color: ghost, transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }) : null
    const dress = (o: THREE.Object3D) => {
      o.traverse((c) => {
        const m = c as THREE.Mesh
        if (!m.isMesh) return
        m.material = hologram ?? special[(m.material as THREE.Material).name] ?? m.material
        m.castShadow = !ghost && tier !== 'low'
        m.receiveShadow = false
      })
      return o
    }
    if (ghost || low) {
      const { paint, rest } = bake(source)
      const plain = hologram ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 })
      for (const [geo, mat] of [[paint, hologram ?? this.paint], [rest, plain]] as const) {
        const m = new THREE.Mesh(geo, mat)
        m.castShadow = !ghost && tier !== 'low'
        this.chassis.add(m)
      }
    }
    const part = (name: string) => dress(source.getObjectByName(name)!.clone())
    if (!ghost && !low) this.chassis.add(part('body'))
    this.group.add(this.chassis)
    if (!ghost && !low) WHEELS.forEach(([x, y, z], i) => {
      const steer = new THREE.Group(), spin = new THREE.Group()
      steer.position.set(x, y, z)
      const flip = new THREE.Group()
      if (x < 0) flip.rotation.y = Math.PI
      flip.add(part('wheel'))
      spin.add(flip)
      steer.add(spin)
      { const c = part('caliper'); if (x < 0) c.rotation.y = Math.PI; steer.add(c) }
      this.group.add(steer)
      this.wheels.push({ steer, spin, front: i < 2 })
    })
    if (!ghost) {
      // A light bar across the tail, so that braking reads from the chase camera.
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.035, 0.05), this.brakes)
      bar.position.set(0, 0.79, -1.93)
      this.chassis.add(bar)
      const shade = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6), new THREE.MeshBasicMaterial({ map: puffTexture(), color: '#000', transparent: true, opacity: 0.75, depthWrite: false }))
      shade.rotation.x = -Math.PI / 2
      shade.position.y = 0.03
      shade.renderOrder = 1
      this.group.add(shade)
    }
  }

  setPaint(id: string) { this.paint.color.set(paintColor(id)) }

  update(car: CarState, y: number, slope: number, braking: boolean, dt: number) {
    this.group.position.set(car.x, y, car.z)
    this.group.rotation.set(0, 0, 0)
    this.group.rotateY(car.heading - car.drift)
    this.group.rotateX(-Math.atan(slope))
    this.pitch = damp(this.pitch, -car.a * 0.0065, 7, dt)
    this.roll = damp(this.roll, car.yaw * car.v * 0.0055, 7, dt)
    this.chassis.rotation.set(this.pitch, 0, -this.roll)
    this.chassis.position.y = Math.sin(car.x * 1.7 + car.z * 2.3) * 0.004 * Math.min(1, car.v / 15)
    this.spin += (car.v / 0.384) * dt
    for (const w of this.wheels) { w.spin.rotation.x = this.spin; if (w.front) w.steer.rotation.y = -car.steer * 1.1 }
    this.brakes.emissiveIntensity = damp(this.brakes.emissiveIntensity, braking ? 5 : 0.4, 20, dt)
  }
}
