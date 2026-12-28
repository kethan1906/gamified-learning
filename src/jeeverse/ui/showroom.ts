/** The 3D stage behind the menus: a lit platform that shows the machine for the selected game. */
import * as THREE from 'three'
import type { GameKey } from '../../../shared/jeeverse'
import { settings, type Tier } from '../core/settings'
import { Stage } from '../core/stage'
import { normalTexture } from '../core/textures'
import { Glass } from '../lab/glass'
import { Vehicle } from '../racing/vehicle'
import { buildBoat } from '../river/boat'
import { newCar } from '../sim/car'
import { emptyMix, pourInto, solution } from '../sim/chemistry'
import { damp } from '../sim/math'

/** Each world floods the studio and the menus with one of the portfolio's block colours. */
export const WORLD_COLORS: Record<GameKey, string> = { velocity: '#123c3f', acceleration: '#22304a', river: '#005c42', lab: '#2b2f36' }

const WHITE = new THREE.Color('#ffffff')
/** Neutral tone mapping darkens deep colours. This undoes it in advance, so the studio matches the menus exactly.
 *  Without post effects the background is not tone mapped, so it takes the plain colour. */
const studio = (game: GameKey) => {
  const c = new THREE.Color(WORLD_COLORS[game]), low = Math.min(c.r, c.g, c.b)
  const lift = low < 0.04 ? Math.sqrt(low / 6.25) - low : 0.04
  return c.setRGB(c.r + lift, c.g + lift, c.b + lift, THREE.LinearSRGBColorSpace)
}

export class Showroom {
  private readonly stage: Stage
  private readonly show = new Map<GameKey, THREE.Object3D>()
  private readonly plate = new THREE.Group()
  private readonly dial = new THREE.Group()
  private readonly disc = new THREE.MeshBasicMaterial()
  private readonly tint = new THREE.Color()
  private readonly sky = new THREE.Color()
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
    this.stage = new Stage(canvas, tier, 0.08, 0)
    const { scene, renderer, camera } = this.stage
    // Neutral mapping keeps the flat background the same colour as the menus around it.
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.toneMappingExposure = 1
    this.tint.copy(studio(game))
    scene.background = this.sky.copy(tier === 'high' ? this.tint : new THREE.Color(WORLD_COLORS[game]))

    // Reflections come from soft studio light strips.
    const hall = new THREE.Scene()
    hall.background = new THREE.Color('#2a2f33')
    const strip = (w: number, h: number, at: [number, number, number], color: string, power: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(...at); m.lookAt(0, 0, 0); hall.add(m) }
    strip(9, 1.2, [0, 7, 0], '#ffffff', 9); strip(2, 6, [-8, 3, 3], '#ffffff', 6); strip(2, 6, [8, 3, 2], '#ffffff', 5); strip(10, 1, [0, 3, -8], '#ffffff', 4)
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(hall, 0.03).texture
    pmrem.dispose()
    scene.environmentIntensity = 0.9

    // A seamless studio: the floor only catches the shadow. The turntable is marked like a speedometer.
    const shadow = (size: number, y: number, opacity: number) => { const m = new THREE.Mesh(new THREE.CircleGeometry(size, 72).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity })); m.position.y = y; m.receiveShadow = true; return m }
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 0.24, 96).translate(0, 0.12, 0), this.disc)
    const marks = (every: number, long: number, wide: number, color: string) => {
      const list = Array.from({ length: 72 }, (_, i) => i).filter((i) => (every === 6 ? i % 6 === 0 : i % 6 !== 0))
      const m = new THREE.InstancedMesh(new THREE.BoxGeometry(long, 0.01, wide), new THREE.MeshBasicMaterial({ color }), list.length)
      list.forEach((i, k) => { const a = (i / 72) * Math.PI * 2; m.setMatrixAt(k, new THREE.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * (4.12 - long / 2), 0.245, Math.sin(a) * (4.12 - long / 2))) })
      return m
    }
    this.dial.add(marks(6, 0.42, 0.06, '#ffe66b'), marks(1, 0.2, 0.03, '#ffffff'))
    scene.add(shadow(14, 0.001, 0.3), plate, shadow(4.3, 0.243, 0.42), this.dial)

    const key = new THREE.SpotLight('#ffffff', 420, 26, 0.62, 0.6, 1.8)
    key.position.set(5, 9, 6)
    if (tier !== 'low') { key.castShadow = true; key.shadow.mapSize.setScalar(1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03 }
    const rim = new THREE.DirectionalLight('#ffffff', 1.6)
    rim.position.set(-6, 5, -7)
    scene.add(key, rim, this.plate)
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
    this.dial.rotation.y = this.turn
    const flow = 1 - Math.exp(-dt * 7)
    this.tint.lerp(studio(this.game), flow)
    this.sky.lerp(this.stage.tier === 'high' ? studio(this.game) : new THREE.Color(WORLD_COLORS[this.game]), flow)
    this.disc.color.copy(this.tint).lerp(WHITE, 0.07)
    const tall = camera.aspect < 0.95, wide = camera.aspect > 2
    camera.position.set(damp(camera.position.x, Math.sin(this.time * 0.12) * 0.7 - (tall ? 0 : wide ? 0.5 : 1.6), 3, dt || 1), 2.6 + Math.sin(this.time * 0.17) * 0.15, tall ? 17 : wide ? 13 : 11.6)
    camera.lookAt(tall ? 0 : wide ? -0.6 : -1.9, tall ? -1.9 : 0.95, 0)
    this.stage.render(dt)
  }

  dispose() { this.dead = true; cancelAnimationFrame(this.frame); this.stage.dispose() }
}
