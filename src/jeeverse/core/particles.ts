import * as THREE from 'three'
import { puffTexture } from './textures'

/** A fixed pool of soft sprites in one draw call. The oldest is reused, so the count can never run away. */
export class Particles {
  readonly points: THREE.Points
  private readonly velocity: Float32Array
  private readonly life: Float32Array
  private readonly span: Float32Array
  private readonly data: { position: THREE.BufferAttribute; aSize: THREE.BufferAttribute; aAlpha: THREE.BufferAttribute }
  private readonly base: Float32Array
  private next = 0

  constructor(private readonly count: number, color: string, private readonly gravity = 0, private readonly grow = 1, additive = false) {
    this.velocity = new Float32Array(count * 3); this.life = new Float32Array(count); this.span = new Float32Array(count).fill(1); this.base = new Float32Array(count)
    const attr = (n: number) => new THREE.BufferAttribute(new Float32Array(count * n), n).setUsage(THREE.DynamicDrawUsage)
    this.data = { position: attr(3), aSize: attr(1), aAlpha: attr(1) }
    const geo = new THREE.BufferGeometry()
    Object.entries(this.data).forEach(([k, a]) => geo.setAttribute(k, a))
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uMap: { value: puffTexture() }, uColor: { value: new THREE.Color(color) }, uScale: { value: 600 } },
      vertexShader: 'attribute float aSize,aAlpha; varying float vA; uniform float uScale; void main(){ vA=aAlpha; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=aSize*uScale/max(.1,-p.z); gl_Position=projectionMatrix*p; }',
      fragmentShader: 'uniform sampler2D uMap; uniform vec3 uColor; varying float vA; void main(){ float a=texture2D(uMap,gl_PointCoord).a*vA; if(a<.01) discard; gl_FragColor=vec4(uColor,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }))
    this.points.frustumCulled = false
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number) {
    const i = this.next
    this.next = (i + 1) % this.count
    this.data.position.setXYZ(i, x, y, z)
    this.velocity.set([vx, vy, vz], i * 3)
    this.base[i] = size
    this.life[i] = this.span[i] = life
  }

  update(dt: number, strength = 1) {
    const p = this.data.position.array as Float32Array
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] <= 0) { this.data.aAlpha.setX(i, 0); continue }
      this.life[i] -= dt
      this.velocity[i * 3 + 1] -= this.gravity * dt
      for (let k = 0; k < 3; k++) p[i * 3 + k] += this.velocity[i * 3 + k] * dt
      const t = 1 - this.life[i] / this.span[i]
      this.data.aSize.setX(i, this.base[i] * (1 + t * this.grow))
      this.data.aAlpha.setX(i, Math.max(0, 1 - t) * Math.min(1, t * 12) * strength)
    }
    Object.values(this.data).forEach((a) => { a.needsUpdate = true })
  }
}
