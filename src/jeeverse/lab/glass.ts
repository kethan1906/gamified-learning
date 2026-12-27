/** Glassware and the liquid inside it. A vessel is a profile (radius against height); the liquid is cut from the same profile. */
import * as THREE from 'three'
import { canvasTexture, signTexture } from '../core/textures'
import { look, precipitates, REAGENTS, SOLIDS, type Mix, type ReagentId, type SolidId } from '../sim/chemistry'
import { clamp, damp, lerp } from '../sim/math'
import type { VesselKind } from './experiments'

type Shape = VesselKind | 'bottle' | 'jar'
/** Inner profile, bottom to top, in metres. Slightly larger than life, so fingers can hit it. */
const PROFILES: Record<Shape, [r: number, y: number][]> = {
  beaker: [[0, 0.006], [0.07, 0.006], [0.076, 0.014], [0.077, 0.185]],
  flask: [[0, 0.006], [0.085, 0.006], [0.092, 0.018], [0.086, 0.04], [0.034, 0.165], [0.03, 0.18], [0.03, 0.225]],
  cylinder: [[0, 0.02], [0.031, 0.02], [0.033, 0.026], [0.033, 0.3]],
  tube: [[0, 0.02], [0.018, 0.024], [0.027, 0.036], [0.03, 0.055], [0.03, 0.21]],
  bottle: [[0, 0.006], [0.052, 0.006], [0.056, 0.012], [0.056, 0.135], [0.05, 0.152], [0.022, 0.172], [0.021, 0.2]],
  jar: [[0, 0.006], [0.058, 0.006], [0.06, 0.012], [0.06, 0.115], [0.052, 0.125], [0.052, 0.135]],
}
const radiusAt = (p: [number, number][], y: number) => {
  for (let i = 1; i < p.length; i++) if (y <= p[i][1]) { const [a, b] = [p[i - 1], p[i]]; return b[1] === a[1] ? b[0] : lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])) }
  return p[p.length - 1][0]
}
const FULL: Record<Shape, number> = { beaker: 0.16, flask: 0.15, cylinder: 0.275, tube: 0.19, bottle: 0.135, jar: 0.1 }

/** Height of liquid for a filled fraction, from the profile's own volume. */
const levels = new Map<Shape, number[]>()
const levelFor = (shape: Shape, fraction: number) => {
  let table = levels.get(shape)
  if (!table) {
    const p = PROFILES[shape], y0 = p[1][1], top = FULL[shape], n = 60
    let sum = 0
    const at = [0]
    for (let i = 0; i < n; i++) { sum += radiusAt(p, y0 + ((i + 0.5) / n) * (top - y0)) ** 2; at.push(sum) }
    table = at.map((v) => v / sum)
    levels.set(shape, table)
  }
  const f = clamp(fraction, 0, 1.12), y0 = PROFILES[shape][1][1], n = table.length - 1
  if (f >= 1) return y0 + (FULL[shape] - y0) * f
  const i = table.findIndex((v) => v >= f)
  return i <= 0 ? y0 : y0 + ((i - 1 + (f - table[i - 1]) / (table[i] - table[i - 1])) / n) * (FULL[shape] - y0)
}

const GLASS = () => new THREE.MeshPhysicalMaterial({ color: '#bfd8d6', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6, specularIntensity: 1 })
const lathe = (points: [number, number][], segments = 40) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments)

const gradations = (capacity: number, every: number) => canvasTexture(256, 512, (c) => {
  c.clearRect(0, 0, 256, 512)
  c.fillStyle = c.strokeStyle = 'rgba(24,52,58,.9)'
  c.lineWidth = 5
  c.font = '700 34px "Saira Variable", "Arial Narrow", sans-serif'
  const n = capacity / every
  for (let i = 1; i <= n; i++) { const y = 512 - (i / n) * 505, big = i % 2 === 0 || n <= 5; c.beginPath(); c.moveTo(20, y); c.lineTo(big ? 90 : 60, y); c.stroke(); if (big) c.fillText(String(i * every), 100, y + 12) }
})

const LIQUID_VERT = 'varying vec3 vN,vV; varying float vY; void main(){ vec4 w=modelMatrix*vec4(position,1.); vec4 p=viewMatrix*w; vN=normalize(normalMatrix*normal); vV=normalize(-p.xyz); vY=w.y; gl_Position=projectionMatrix*p; }'

export class Glass {
  readonly group = new THREE.Group()
  /** Everything that tilts. */
  readonly body = new THREE.Group()
  readonly height: number
  readonly radius: number
  readonly mouth: number
  private readonly liquid: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly bed: THREE.Mesh
  private readonly frost: THREE.Mesh
  readonly cap: THREE.Group | null = null
  open = 0
  level = 0
  private cloud = 0
  private settled = 0

  constructor(readonly shape: Shape, readonly capacity: number, label?: { id: ReagentId | SolidId; M: number; solid: boolean }) {
    const p = PROFILES[shape]
    this.height = p[p.length - 1][1]
    this.radius = Math.max(...p.map(([r]) => r))
    this.mouth = p[p.length - 1][0]
    this.group.add(this.body)
    const wall = 0.003, stock = shape === 'bottle' || shape === 'jar'
    const outer: [number, number][] = [[0, 0], ...p.slice(1).map(([r, y]) => [r + wall, y === p[1][1] ? 0 : y] as [number, number])]
    if (!stock) outer.push([this.mouth + wall + 0.004, this.height + 0.003], [this.mouth, this.height + 0.001])
    const shell = new THREE.Mesh(lathe(outer), GLASS())
    shell.renderOrder = 6
    this.body.add(shell)
    if (shape === 'cylinder') this.body.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.064, 0.014, 6).translate(0, 0.007, 0), new THREE.MeshStandardMaterial({ color: '#24505c', roughness: 0.4 })))
    if (shape === 'tube') {
      const wood = new THREE.MeshStandardMaterial({ color: '#b98b5a', roughness: 0.8 })
      this.group.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.018, 0.1).translate(0, 0.009, 0), wood), new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 8, 30).rotateX(Math.PI / 2).translate(0, 0.11, 0), new THREE.MeshStandardMaterial({ color: '#6b7378', metalness: 0.8, roughness: 0.3 })), new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.11).translate(0.042, 0.06, 0), new THREE.MeshStandardMaterial({ color: '#6b7378', metalness: 0.8, roughness: 0.3 })))
    }
    if (!stock) {
      const from = p[1][1], to = FULL[shape], r = shape === 'flask' ? 0 : this.radius + wall + 0.0006
      if (r) {
        const marks = new THREE.Mesh(new THREE.CylinderGeometry(r, r, to - from, 32, 1, true, -0.55, 1.1).translate(0, (from + to) / 2, 0), new THREE.MeshBasicMaterial({ map: gradations(capacity, shape === 'cylinder' ? 10 : capacity / 5), transparent: true, depthWrite: false }))
        marks.renderOrder = 7
        this.body.add(marks)
      }
    }
    if (label) {
      const sub = label.solid ? SOLIDS[label.id as SolidId] : REAGENTS[label.id as ReagentId]
      const color = label.solid ? '#5a4632' : { acid: '#a8321f', base: '#1d5b86', salt: '#2e5d4a', water: '#3d6f7d' }[(sub as (typeof REAGENTS)[ReagentId]).kind]
      const r = this.radius + wall + 0.001, h = shape === 'jar' ? 0.07 : 0.078
      const paper = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32, 1, true, -1.15, 2.3).translate(0, shape === 'jar' ? 0.058 : 0.07, 0), new THREE.MeshStandardMaterial({ map: signTexture([sub.formula, label.solid ? 'solid' : label.M ? `${label.M.toFixed(2)} M` : 'distilled'], color, '#fff8ea', 512, 256), roughness: 0.7 }))
      paper.renderOrder = 8
      this.body.add(paper)
      this.cap = new THREE.Group()
      const top = new THREE.Mesh(lathe([[0, 0.034], [this.mouth + 0.006, 0.034], [this.mouth + 0.008, 0.03], [this.mouth + 0.008, 0], [this.mouth + 0.004, 0]], 24), new THREE.MeshStandardMaterial({ color: '#20272b', roughness: 0.5, side: THREE.DoubleSide }))
      this.cap.add(top)
      this.group.add(this.cap)
    }
    // The liquid mesh fills the whole inside and is cut at the water line in world space, so it stays level when the glass tilts.
    this.liquid = new THREE.Mesh(lathe(p.map(([r, y]) => [Math.max(0, r - 0.0012), y + 0.0004] as [number, number]), 36), new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 0.5 }, uTop: { value: 0 }, uMilk: { value: new THREE.Color() }, uCloud: { value: 0 } },
      vertexShader: LIQUID_VERT,
      fragmentShader: `varying vec3 vN,vV; varying float vY; uniform vec3 uColor,uMilk; uniform float uAlpha,uTop,uCloud;
        void main(){ if(vY>uTop) discard; float f=gl_FrontFacing?abs(dot(normalize(vN),vV)):1.; vec3 c=uColor*(gl_FrontFacing?.62+.5*f:1.12); c=mix(c,uMilk*(.7+.38*f),uCloud); c+=.16*pow(1.-f,3.); c+=smoothstep(uTop-.004,uTop,vY)*.10; float a=mix(uAlpha+.25*(1.-f),1.,uCloud*.96); gl_FragColor=vec4(c,clamp(a,0.,1.));
          #include <colorspace_fragment>
        }`,
    }))
    this.liquid.renderOrder = 3
    this.bed = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 1 }))
    this.bed.renderOrder = 2
    this.frost = new THREE.Mesh(lathe(p.slice(1).map(([r, y]) => [r + wall + 0.0014, y])), new THREE.MeshStandardMaterial({ color: '#f2fbff', roughness: 1, transparent: true, opacity: 0, depthWrite: false }))
    this.frost.renderOrder = 9
    this.body.add(this.bed, this.liquid, this.frost)
    this.group.traverse((o) => { if (o !== shell && o !== this.liquid && o !== this.frost) o.castShadow = true })
  }

  /** Height of the liquid surface above the base. */
  update(mix: Mix, dt: number, tilt: number) {
    this.open = damp(this.open, this.wantOpen ? 1 : 0, 9, dt)
    if (this.cap) {
      this.cap.visible = tilt < 0.05 || this.open < 0.5
      this.cap.position.set(lerp(0, this.radius + 0.045, this.open), lerp(this.height - 0.022, 0.002, this.open ** 2) + Math.sin(this.open * Math.PI) * 0.07, lerp(0, 0.03, this.open))
    }
    const p = PROFILES[this.shape], y0 = p[1][1]
    const powder = this.shape === 'jar' ? 0.85 : 0
    const want = powder || (mix.volume > 0.02 ? mix.volume / this.capacity : 0)
    this.level = dt ? damp(this.level, want, 14, dt) : want
    this.group.updateWorldMatrix(true, false)
    const top = this.group.getWorldPosition(new THREE.Vector3()).y + this.group.getWorldScale(new THREE.Vector3()).y * (tilt > 0.02 ? this.tiltedTop(this.level) : levelFor(this.shape, this.level))
    this.liquid.visible = this.level > 0.002
    const u = this.liquid.material.uniforms
    u.uTop.value = top

    if (powder) { const c = new THREE.Color(SOLIDS[this.solid!].color); u.uColor.value.copy(c); u.uMilk.value.copy(c); u.uCloud.value = 1; return top }
    const { color, opacity } = look(mix)
    u.uColor.value.setRGB(color[0] / 255, color[1] / 255, color[2] / 255, THREE.SRGBColorSpace)
    u.uAlpha.value = opacity
    // A precipitate first clouds the liquid, then sinks to a bed. Undissolved solid lies on the bottom from the start.
    const solids = precipitates(mix), L = Math.max(0.001, mix.volume / 1000)
    const amount = solids.reduce((s, x) => s + (mix.salts[x.id] ?? 0), 0)
    const dense = clamp((amount / L) * 90, 0, 1)
    if (amount * 1.0001 > this.settledFor) { this.cloud = Math.max(this.cloud, dense); this.settledFor = amount } else this.settledFor = amount
    this.cloud = Math.min(dense, Math.max(dense * 0.22, this.cloud - dt * 0.05))
    u.uCloud.value = damp(u.uCloud.value, this.cloud, 5, dt)
    if (solids.length) u.uMilk.value.set(solids.reduce((a, b) => ((mix.salts[a.id] ?? 0) > (mix.salts[b.id] ?? 0) ? a : b)).color)
    const loose = (Object.keys(mix.solids) as SolidId[]).reduce((s, id) => s + (mix.solids[id] ?? 0), 0)
    const bedWant = clamp((dense > 0 ? (dense - this.cloud) * 0.014 : 0) + loose * 0.0021, 0, 0.06)
    if (Math.abs(bedWant - this.settled) > 0.0003) {
      this.settled = bedWant
      this.bed.geometry.dispose()
      const r = radiusAt(p, y0 + 0.008)
      this.bed.geometry = bedWant > 0.0005 ? lathe([[r - 0.002, y0], [r - 0.002, y0 + bedWant * 0.8], [r * 0.5, y0 + bedWant], [0, y0 + bedWant * 1.05]], 28) : new THREE.BufferGeometry()
      const top2 = (Object.keys(mix.solids) as SolidId[]).find((id) => (mix.solids[id] ?? 0) > 0.05)
      ;(this.bed.material as THREE.MeshStandardMaterial).color.set(top2 ? SOLIDS[top2].color : solids[0]?.color ?? '#fff')
    }
    this.bed.visible = this.settled > 0.0005
    ;(this.frost.material as THREE.MeshStandardMaterial).opacity = damp((this.frost.material as THREE.MeshStandardMaterial).opacity, clamp((18 - mix.temperature) / 14, 0, 0.55), 3, dt)
    return top
  }
  /** Water line of a tilted vessel: the height below which the right share of the inside lies. */
  private tiltedTop(fraction: number) {
    const p = PROFILES[this.shape], full = FULL[this.shape], y0 = p[1][1], v = new THREE.Vector3(), heights: number[] = []
    for (let i = 0; i < 14; i++) for (let k = 0; k < 7; k++) for (let j = 0; j < 8; j++) {
      const y = y0 + ((i + 0.5) / 14) * (full - y0), r = radiusAt(p, y), q = Math.sqrt((k + 0.5) / 7) * r
      if (((i * 5 + k * 3 + j) % 11) / 11 > (r / this.radius) ** 2) continue
      heights.push(v.set(Math.cos(j * 0.785) * q, y, Math.sin(j * 0.785) * q).applyEuler(this.body.rotation).y)
    }
    heights.sort((a, b) => a - b)
    return heights[clamp(Math.floor(fraction * heights.length), 0, heights.length - 1)]
  }
  private settledFor = 0
  wantOpen = false
  solid: SolidId | null = null
  /** After rinsing, nothing may linger. */
  reset() { this.cloud = this.settledFor = 0; this.settled = -1; this.liquid.material.uniforms.uCloud.value = 0 }
}
