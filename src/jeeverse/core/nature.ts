/** Ground, trees and rocks, shared by the roads and the river. */
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { fbm, noise2, seeded, smoothstep } from '../sim/math'
import { model, treeAtlas } from './assets'
import type { Stage } from './stage'
import { grainTexture } from './textures'

export type Height = (x: number, z: number) => number
export interface GroundColors { low: string; high: string; rock: string; path?: string }

/** A height field over a rectangle. Colour comes from height, slope and noise. */
export const ground = (box: { x0: number; x1: number; z0: number; z1: number }, cell: number, height: Height, colors: GroundColors) => {
  const w = box.x1 - box.x0, d = box.z1 - box.z0
  const geo = new THREE.PlaneGeometry(w, d, Math.round(w / cell), Math.round(d / cell))
  geo.rotateX(-Math.PI / 2)
  geo.translate((box.x0 + box.x1) / 2, 0, (box.z0 + box.z1) / 2)
  const p = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)))
  geo.computeVertexNormals()
  const n = geo.attributes.normal, tint = new Float32Array(p.count * 3), uv = geo.attributes.uv as THREE.BufferAttribute
  const [low, high, rock] = [colors.low, colors.high, colors.rock].map((c) => new THREE.Color(c))
  const c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    c.copy(low).lerp(high, smoothstep(0.3, 0.7, fbm(x / 38, z / 38)))
    c.lerp(rock, smoothstep(0.9, 0.72, n.getY(i) + (noise2(x / 7, z / 7) - 0.5) * 0.12))
    c.multiplyScalar(0.8 + 0.4 * noise2(x / 13, z / 13))
    c.toArray(tint, i * 3)
    uv.setXY(i, x / 9, z / 9)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: grainTexture(256, 16, 0.45), roughness: 1, envMapIntensity: 0.5 }))
  mesh.receiveShadow = true
  return mesh
}

const KINDS = ['pine', 'oak', 'ash', 'bush'] as const
export type TreeKind = (typeof KINDS)[number]
export interface Tree { kind: TreeKind; x: number; y: number; z: number; scale: number; turn: number }
const CARD: Record<TreeKind, number> = { pine: 9, oak: 8, ash: 10.374, bush: 2.049 }
const FULL = { low: 5, medium: 12, high: 26 }

/** Trees: the nearest few per kind are full models, the rest are one draw call of camera-facing pictures of the same models. */
export class Forest {
  readonly group = new THREE.Group()
  private readonly near = new Map<TreeKind, THREE.InstancedMesh[]>()
  private readonly cards: THREE.InstancedMesh
  private readonly full: number
  private readonly last = new THREE.Vector3(1e9, 0, 0)

  static async create(stage: Stage, trees: Tree[], light: THREE.Color) {
    const [scene, atlas] = await Promise.all([model('trees'), treeAtlas()])
    return new Forest(stage, trees, light, scene, atlas)
  }

  private constructor(stage: Stage, private readonly trees: Tree[], light: THREE.Color, source: THREE.Group, atlas: THREE.Texture) {
    this.full = FULL[stage.tier]
    for (const kind of KINDS) {
      if (!trees.some((t) => t.kind === kind)) continue
      const parts: THREE.InstancedMesh[] = []
      source.getObjectByName(kind)!.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        const mesh = new THREE.InstancedMesh(m.geometry, m.material, this.full)
        mesh.castShadow = stage.tier !== 'low'
        mesh.frustumCulled = false
        mesh.count = 0
        parts.push(mesh)
        this.group.add(mesh)
      })
      this.near.set(kind, parts)
    }
    const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)
    const slot = new Float32Array(trees.length * 2)
    trees.forEach((t, i) => { const k = KINDS.indexOf(t.kind); slot[i * 2] = (k % 2) * 0.5; slot[i * 2 + 1] = k < 2 ? 0.5 : 0 })
    quad.setAttribute('aSlot', new THREE.InstancedBufferAttribute(slot, 2))
    const paint = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uMap: { value: null }, uLight: { value: light } }]),
      vertexShader: `attribute vec2 aSlot; varying vec2 vUv; varying float vY;
        #include <fog_pars_vertex>
        void main(){ vUv=aSlot+uv*.5; vY=uv.y; vec3 at=(modelMatrix*instanceMatrix*vec4(0,0,0,1)).xyz; float s=length(instanceMatrix[1].xyz);
          vec3 to=normalize(vec3(cameraPosition.x-at.x,0.,cameraPosition.z-at.z)); vec3 side=vec3(to.z,0.,-to.x);
          vec4 mvPosition=viewMatrix*vec4(at+side*position.x*s+vec3(0.,position.y*s,0.),1.); gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uLight; varying vec2 vUv; varying float vY;
        #include <fog_pars_fragment>
        void main(){ vec4 c=texture2D(uMap,vUv); if(c.a<.5) discard; gl_FragColor=vec4(c.rgb*uLight*(.55+.6*vY),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    })
    paint.uniforms.uMap.value = atlas
    this.cards = new THREE.InstancedMesh(quad, paint, trees.length)
    this.cards.frustumCulled = false
    this.group.add(this.cards)
  }

  update(eye: THREE.Vector3) {
    if (this.last.distanceToSquared(eye) < 16) return
    this.last.copy(eye)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
    const order = this.trees.map((t, i) => ({ t, i, d: (t.x - eye.x) ** 2 + (t.z - eye.z) ** 2 })).sort((a, b) => a.d - b.d)
    const used = new Map<TreeKind, number>()
    for (const { t, i, d } of order) {
      const k = used.get(t.kind) ?? 0
      const close = k < this.full && d < 95 * 95
      if (close) {
        m.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromAxisAngle(up, t.turn), new THREE.Vector3(t.scale, t.scale, t.scale))
        this.near.get(t.kind)!.forEach((mesh) => mesh.setMatrixAt(k, m))
        used.set(t.kind, k + 1)
      }
      const s = close ? 0 : t.scale * CARD[t.kind]
      this.cards.setMatrixAt(i, m.makeScale(s, s, s).setPosition(t.x, t.y, t.z))
    }
    this.near.forEach((meshes, kind) => meshes.forEach((mesh) => { mesh.count = used.get(kind) ?? 0; mesh.instanceMatrix.needsUpdate = true }))
    this.cards.instanceMatrix.needsUpdate = true
  }
}

/** One lumpy boulder shape, instanced. */
export const rocks = (at: { x: number; y: number; z: number; r: number }[], color: string) => {
  const geo = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute('uv').deleteAttribute('normal'))
  const p = geo.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const k = 0.62 + 0.55 * fbm(v.x * 1.4 + v.z + 5, v.y * 1.6 + v.z * 0.7 + 9, 4) + 0.12 * Math.round(noise2(v.x * 3 + 8, v.y * 3 + v.z * 3 + 4) * 3) / 3
    p.setXYZ(i, v.x * k, v.y * k * 0.78, v.z * k)
  }
  geo.computeVertexNormals()
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true }), at.length)
  const rnd = seeded(at.length + 3), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
  at.forEach((r, i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(r.x, r.y, r.z), q.setFromEuler(e.set(rnd() * 0.5, rnd() * 6.3, rnd() * 0.5)), new THREE.Vector3(r.r * (0.85 + rnd() * 0.4), r.r * (0.8 + rnd() * 0.3), r.r))))
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  return mesh
}
