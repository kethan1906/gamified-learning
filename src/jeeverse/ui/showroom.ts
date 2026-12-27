/** The 3D stage behind the menus: a lit platform that shows the machine for the selected game. */
import * as THREE from 'three'
import type { GameKey } from '../../../shared/jeeverse'
import { settings, type Tier } from '../core/settings'
import { Stage } from '../core/stage'
import { canvasTexture, grainTexture, normalTexture } from '../core/textures'
import { Glass } from '../lab/glass'
import { Vehicle } from '../racing/vehicle'
import { buildBoat } from '../river/boat'
import { newCar } from '../sim/car'
import { emptyMix, pourInto, solution } from '../sim/chemistry'
import { damp } from '../sim/math'

const TINT: Record<GameKey, string> = { velocity: '#ff6a2b', acceleration: '#f2b632', river: '#19a99b', lab: '#5fbf5a' }

export class Showroom {
  private readonly stage: Stage
  private readonly show = new Map<GameKey, THREE.Object3D>()
  private readonly plate = new THREE.Group()
  private readonly glow: THREE.MeshStandardMaterial
  private readonly wash: THREE.PointLight
  private readonly tint = new THREE.Color(TINT.velocity)
  private car: Vehicle | null = null
  private game: GameKey
  private turn = 0.6
  private swing = 0
  private lift = 1
  private time = 0
  private frame = 0
  private last = 0
  private readonly glasses: { glass: Glass; mix: ReturnType<typeof emptyMix> }[] = []
  private readonly water: THREE.Mesh
  private dead = false

  constructor(canvas: HTMLCanvasElement, tier: Tier, game: GameKey) {
    this.game = game
    this.stage = new Stage(canvas, tier, 0.16)
    const { scene, renderer, camera } = this.stage
    scene.background = new THREE.Color('#0d1719')
    scene.fog = new THREE.Fog('#0d1719', 13, 30)
    renderer.toneMappingExposure = 1.05

    // Reflections come from the hangar's own light strips.
    const hall = new THREE.Scene()
    hall.background = new THREE.Color('#10201f')
    const strip = (w: number, h: number, at: [number, number, number], color: string, power: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(...at); m.lookAt(0, 0, 0); hall.add(m) }
    strip(9, 1.2, [0, 7, 0], '#fff3df', 9); strip(2, 6, [-8, 3, 3], '#ffd2ad', 5); strip(2, 6, [8, 3, 2], '#a9e6de', 4); strip(10, 1, [0, 3, -8], '#ffffff', 4)
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(hall, 0.03).texture
    pmrem.dispose()
    scene.environmentIntensity = 0.9

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1b2a2b', roughness: 0.34, metalness: 0.4, map: grainTexture(256, 12, 0.7) }))
    floor.material.map!.repeat.set(14, 14)
    floor.receiveShadow = true
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.45, 0.24, 72).translate(0, 0.12, 0), new THREE.MeshStandardMaterial({ color: '#25383a', roughness: 0.35, metalness: 0.55 }))
    drum.receiveShadow = true
    this.glow = new THREE.MeshStandardMaterial({ color: '#000', emissive: this.tint, emissiveIntensity: 2.2 })
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.38, 0.035, 8, 96).rotateX(Math.PI / 2).translate(0, 0.19, 0), this.glow)
    scene.add(floor, drum, ring)
    // Hangar ribs and a back wall with the name.
    const rib = new THREE.MeshStandardMaterial({ color: '#1d2f31', roughness: 0.6, metalness: 0.4 })
    for (let i = 0; i < 6; i++) { const arch = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.2, 6, 40, Math.PI), rib); arch.position.z = -11 + i * 3.6; scene.add(arch) }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), new THREE.MeshStandardMaterial({ color: '#142325', roughness: 0.8 }))
    back.position.set(0, 6, -12)
    const name = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.4), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTexture(1024, 190, (c) => { c.font = 'italic 900 170px "Saira Variable", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#2b5a59'; c.fillText('JEEVERSE', 512, 150) }) }))
    name.position.set(2.5, 5, -11.9)
    const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.06, 5), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffe9cc', emissiveIntensity: 2.6 }), 10)
    for (let i = 0; i < 10; i++) { const a = Math.PI * (0.14 + 0.72 * (Math.floor(i / 2) / 4)); bars.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.cos(a) * 11.2, Math.sin(a) * 11.2, i % 2 ? -7.5 : 0)) }
    scene.add(back, name, bars)

    const key = new THREE.SpotLight('#fff0dc', 420, 26, 0.62, 0.6, 1.8)
    key.position.set(5, 9, 6)
    if (tier !== 'low') { key.castShadow = true; key.shadow.mapSize.setScalar(1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03 }
    this.wash = new THREE.PointLight(this.tint, 12, 18, 1.8)
    this.wash.position.set(5, 2.2, -8.5)
    scene.add(key, this.wash, this.plate)
    this.plate.position.y = 0.24

    // Boat on a slice of river.
    const river = new THREE.Group(), boat = buildBoat().group, ripple = normalTexture(256, 8, 4, 5)
    ripple.repeat.set(2, 2)
    boat.position.y = 0.45
    boat.scale.setScalar(1.05)
    this.water = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.24, 72).translate(0, 0.13, 0), new THREE.MeshStandardMaterial({ color: '#0d6a74', roughness: 0.08, metalness: 0.2, normalMap: ripple }))
    ;(this.water.material as THREE.MeshStandardMaterial).normalScale.setScalar(0.28)
    this.water.receiveShadow = true
    river.add(boat, this.water)
    // Glassware, blown up to the size of a car.
    const lab = new THREE.Group()
    const put = (shape: 'flask' | 'beaker' | 'cylinder' | 'tube', x: number, z: number, scale: number, fill: (m: ReturnType<typeof emptyMix>) => void, capacity: number) => {
      const glass = new Glass(shape, capacity), mix = emptyMix()
      fill(mix)
      const holder = new THREE.Group()
      holder.add(glass.group)
      holder.scale.setScalar(scale)
      holder.position.set(x, 0, z)
      lab.add(holder)
      glass.update(mix, 0, 0)
      this.glasses.push({ glass, mix })
    }
    put('flask', 0.1, 0.2, 14, (m) => { pourInto(m, solution('PbNO32', 0.1, 50)); pourInto(m, solution('KI', 0.2, 50)) }, 170)
    put('beaker', -2.1, 0.5, 11, (m) => { pourInto(m, solution('CuSO4', 1, 130)) }, 250)
    put('cylinder', 2, -0.7, 10.5, (m) => { pourInto(m, solution('NaOH', 0.1, 70)); m.indicator = 'phenolphthalein' }, 100)
    put('tube', 1.8, 1.5, 9, (m) => { pourInto(m, solution('HCl', 0.1, 40)); m.indicator = 'universal' }, 60)
    this.show.set('river', river)
    this.show.set('lab', lab)
    for (const o of this.show.values()) { o.visible = false; this.plate.add(o) }
    camera.fov = 38
    void Vehicle.create(tier === 'medium' ? 'high' : tier).then((v) => {
      if (this.dead) return
      this.car = v
      v.group.scale.setScalar(1.28)
      this.plate.add(v.group)
      this.show.set('velocity', v.group)
      this.show.set('acceleration', v.group)
    }).catch(() => { /* the menus work without the model */ })
    this.frame = requestAnimationFrame(this.tick)
  }

  select(game: GameKey) { if (game !== this.game) { this.game = game; this.lift = 0 } }
  paint() { this.car?.setPaint(settings.get().paint) }
  spin(dx: number) { this.swing += dx * 0.004 }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    this.draw(Math.min(0.05, (now - this.last) / 1000 || 0))
    this.last = now
  }

  draw(dt: number) {
    const { camera } = this.stage
    this.time += dt
    this.lift = Math.min(1, this.lift + dt * 2.2)
    this.turn += this.swing + dt * 0.16
    this.swing *= Math.exp(-dt * 6)
    const chosen = this.show.get(this.game)
    for (const o of new Set(this.show.values())) o.visible = o === chosen
    const ease = 1 - (1 - this.lift) ** 3
    this.plate.position.y = 0.24 - (1 - ease) * 0.5
    this.plate.scale.setScalar(0.85 + 0.15 * ease)
    this.plate.rotation.y = this.turn
    if (this.car && chosen === this.car.group) { const c = newCar(0, 0, 0); this.car.update(c, 0, 0, this.game === 'acceleration', dt) }
    this.glasses.forEach(({ glass, mix }) => glass.update(mix, Math.min(dt, 0.002), 0))
    ;((this.water.material as THREE.MeshStandardMaterial).normalMap!).offset.set(this.time * 0.05, 0)
    this.tint.lerp(new THREE.Color(TINT[this.game]), 1 - Math.exp(-dt * 4))
    this.glow.emissive.copy(this.tint)
    this.wash.color.copy(this.tint)
    const tall = camera.aspect < 0.95, wide = camera.aspect > 2
    camera.position.set(damp(camera.position.x, Math.sin(this.time * 0.12) * 0.7 - (tall ? 0 : wide ? 0.5 : 1.6), 3, dt || 1), 2.6 + Math.sin(this.time * 0.17) * 0.15, tall ? 17 : wide ? 13 : 11.6)
    camera.lookAt(tall ? 0 : wide ? -0.6 : -1.9, tall ? -1.9 : 0.95, 0)
    this.stage.render(dt)
  }

  dispose() { this.dead = true; cancelAnimationFrame(this.frame); this.stage.dispose() }
}
