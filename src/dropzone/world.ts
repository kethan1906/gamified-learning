/** Everything on the DropZone island that does not move by itself. Shapes come from shared/dropzone/island.ts. */
import * as THREE from 'three'
import { BLOCKS, BRIDGE, height, place, PLACES } from '../../shared/dropzone/island'
import type { Mission } from '../../shared/dropzone/sim'
import { rng } from '../../shared/random'
import { Forest, rocks, type Tree } from '../jeeverse/core/nature'
import { Sky, type Mood } from '../jeeverse/core/sky'
import type { Stage } from '../jeeverse/core/stage'
import { canvasTexture, grainTexture, normalTexture } from '../jeeverse/core/textures'
import { fbm, noise2, smoothstep } from '../jeeverse/sim/math'
import { bake, mat } from '../topic/diorama'

const MOOD: Mood = { top: '#1c74cf', horizon: '#cfe8f5', ground: '#5d9fc0', sun: '#fff1d6', sunAt: [-42, 46], sunPower: 3.9, ambient: 0.8, fog: 0.00075, exposure: 0.92, clouds: 0.42, fogColor: '#bcdcec' }

const land = (stage: Stage) => {
  const cell = stage.tier === 'low' ? 9 : 5, size = 860, n = Math.round(size / cell), geo = new THREE.PlaneGeometry(size, size, n, n)
  geo.rotateX(-Math.PI / 2)
  const p = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)))
  geo.computeVertexNormals()
  const up = geo.attributes.normal, uv = geo.attributes.uv as THREE.BufferAttribute, tint = new Float32Array(p.count * 3), c = new THREE.Color()
  const [sand, light, dark, rock, snow, bed, path] = ['#e8d3a0', '#93c25a', '#5c9a45', '#8a8378', '#f4f8fb', '#3f7f8c', '#cdb68a'].map((x) => new THREE.Color(x))
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rough = noise2(x / 9, z / 9)
    c.copy(light).lerp(dark, smoothstep(0.32, 0.62, fbm(x / 46, z / 46)))
    for (const s of PLACES) if (s.id === 'camp' || s.id === 'range' || s.id === 'town') c.lerp(path, 0.75 * smoothstep(s.flat * 0.75, s.flat * 0.35, Math.hypot(x - s.x, z - s.z) + rough * 14))
    c.lerp(rock, Math.max(smoothstep(0.86, 0.7, up.getY(i)), smoothstep(26, 44, y + rough * 8)))
    c.lerp(snow, smoothstep(62, 76, y + rough * 12) * smoothstep(0.45, 0.7, up.getY(i)))
    c.lerp(sand, smoothstep(3.6, 1.8, y + rough)); c.lerp(bed, smoothstep(-0.4, -3, y))
    c.multiplyScalar(0.9 + 0.2 * rough); c.toArray(tint, i * 3); uv.setXY(i, x / 8, z / 8)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: grainTexture(256, 16, 0.6), roughness: 1, envMapIntensity: 0.55 })); m.receiveShadow = true
  return m
}
const windows = (cols: number, rows: number, wall: string, glass: string) => canvasTexture(256, 256, (c) => {
  c.fillStyle = wall; c.fillRect(0, 0, 256, 256)
  const w = 256 / cols, h = 256 / rows
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(i * w + w * 0.2, j * h + h * 0.2, w * 0.6, h * 0.62); c.fillStyle = glass; c.fillRect(i * w + w * 0.23, j * h + h * 0.23, w * 0.54, h * 0.54); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(i * w + w * 0.26, j * h + h * 0.26, w * 0.12, h * 0.48) }
})
const WALLS = ['#f2a65a', '#e86a5c', '#f4d35e', '#5fb3b3', '#f7ede2', '#c08bd0', '#f08a7a']

const buildings = () => {
  const g = new THREE.Group(), add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o }
  const trim = mat('#fbf7ee'), dark = mat('#3c4650', { roughness: 0.8 }), wood = mat('#b27a45', { roughness: 0.85 }), slat = mat('#8f5d32', { roughness: 0.85 }), roofing = mat('#59636e', { roughness: 0.9 })
  BLOCKS.forEach((b, i) => {
    const y = b.base + b.h / 2
    if (b.kind === 'crate') { add(new THREE.BoxGeometry(b.w, b.h, b.d), wood, b.x, y, b.z); for (const s of [-1, 1]) for (const [w, h, d, dx, dy, dz] of [[b.w + 0.12, 0.35, b.d + 0.12, 0, s * (b.h / 2 - 0.17), 0], [0.35, b.h, b.d + 0.12, s * (b.w / 2 - 0.17), 0, 0], [b.w + 0.12, b.h, 0.35, 0, 0, s * (b.d / 2 - 0.17)]]) add(new THREE.BoxGeometry(w, h, d), slat, b.x + dx, y + dy, b.z + dz); return }
    const tower = b.kind === 'tower', hangar = b.kind === 'hangar', wall = tower ? '#dfe9ef' : hangar ? '#c9d3d8' : WALLS[i % WALLS.length], side = new THREE.MeshStandardMaterial({ map: windows(tower ? 5 : hangar ? 6 : 3, tower ? 8 : hangar ? 2 : 2, wall, tower ? '#4f8fb8' : '#38566b'), roughness: 0.6 }), top = roofing
    const body = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), [side, side, top, top, side, side]); body.position.set(b.x, y, b.z); body.castShadow = body.receiveShadow = true; g.add(body)
    // A low rim around the flat roof, and a door.
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(b.w + 0.5, 0.55, 0.4), trim, b.x, b.base + b.h + 0.1, b.z + s * (b.d / 2 + 0.05)); add(new THREE.BoxGeometry(0.4, 0.55, b.d + 0.5), trim, b.x + s * (b.w / 2 + 0.05), b.base + b.h + 0.1, b.z) }
    add(new THREE.BoxGeometry(hangar ? 14 : 2, hangar ? 7 : 2.7, 0.3), dark, b.x, b.base + (hangar ? 3.7 : 1.6), b.z - b.d / 2 - 0.05); if (!hangar) add(new THREE.BoxGeometry(3.2, 0.25, 1.5), trim, b.x, b.base + 3.2, b.z - b.d / 2 - 0.7)
  })
  const deck = mat('#a86f43', { roughness: 0.85 }), rail = mat('#e85d3f'), stone = mat('#9b958a', { roughness: 0.95 }), B = BRIDGE
  add(new THREE.BoxGeometry(B.w, 0.6, B.d), deck, B.x, B.top - 0.3, B.z)
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.25, 0.25, B.d), rail, B.x + s * (B.w / 2 - 0.2), B.top + 1.2, B.z)
    for (let k = -5; k <= 5; k++) add(new THREE.BoxGeometry(0.22, 1.3, 0.22), rail, B.x + s * (B.w / 2 - 0.2), B.top + 0.6, B.z + k * B.d / 10.4)
    for (const k of [-1, 1]) add(new THREE.BoxGeometry(1.5, 13, 2), stone, B.x + s * 3, B.top - 7, B.z + k * 9)
  }
  // Training gear: jump tower, hoops and a windsock mast on the camp.
  const c = place('camp')
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.5, x = c.x + Math.cos(a) * 32, z = c.z + Math.sin(a) * 26; add(new THREE.TorusGeometry(2.2, 0.22, 10, 32), rail, x, height(x, z) + 2.6, z).rotation.y = a; add(new THREE.CylinderGeometry(0.12, 0.12, 1, 8), dark, x, height(x, z) + 0.3, z) }
  g.updateMatrixWorld(true); bake(g)
  return g
}
const flatDisc = (r: number, color: string, opacity: number, y: number, inner = 0) => { const m = new THREE.Mesh(new THREE.RingGeometry(inner, r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.y = y; return m }

export interface World { sky: Sky; update: (dt: number, time: number, eye: THREE.Vector3) => void }
export const buildWorld = async (stage: Stage, m: Mission): Promise<World> => {
  const { scene } = stage, sky = new Sky(stage, MOOD), r = rng('island')
  scene.add(land(stage), buildings())
  const ripple = normalTexture(256, 8, 3, 1.2); ripple.repeat.set(250, 250)
  const sea = new THREE.Mesh(new THREE.CircleGeometry(6800, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2a94b8', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.86, normalMap: ripple, normalScale: new THREE.Vector2(0.35, 0.35) })); sea.receiveShadow = true; const bed = new THREE.Mesh(new THREE.CircleGeometry(6800, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3a7480', roughness: 1, envMapIntensity: 0.55 })); bed.position.y = -13.6; scene.add(sea, bed)
  const lake = place('lake'), ice = new THREE.Mesh(new THREE.CircleGeometry(40, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d9f2fb', roughness: 0.08, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: -2 })); ice.position.set(lake.x, lake.y + 0.04, lake.z); ice.receiveShadow = true; scene.add(ice)
  const cracks = new THREE.MeshBasicMaterial({ color: '#9fd3e6', transparent: true, opacity: 0.6, depthWrite: false })
  for (let k = 0; k < 16; k++) { const line = new THREE.Mesh(new THREE.PlaneGeometry(6 + r.next() * 16, 0.12).rotateX(-Math.PI / 2), cracks), a = r.next() * 6.28, d = r.next() * 28; line.position.set(lake.x + Math.cos(a) * d, lake.y + 0.07, lake.z + Math.sin(a) * d); line.rotation.y = r.next() * 3.1; scene.add(line) }

  const clearOf = (x: number, z: number) => PLACES.every((s) => !s.flat || Math.hypot(x - s.x, z - s.z) > s.flat * (s.id === 'town' ? 1.05 : 0.95)) && BLOCKS.every((b) => Math.hypot(x - b.x, z - b.z) > Math.max(b.w, b.d)) && Math.hypot(x - BRIDGE.x, z - BRIDGE.z) > 30
  const trees: Tree[] = [], stones: { x: number; y: number; z: number; r: number }[] = []
  for (let k = 0; k < 5000 && trees.length < (stage.tier === 'low' ? 260 : 460); k++) { const x = (r.next() - 0.5) * 640, z = (r.next() - 0.5) * 640, y = height(x, z); if (y < 3.5 || y > 52 || !clearOf(x, z) || fbm(x / 60 + 3, z / 60) < 0.4) continue; const kind = y > 24 ? 'pine' : r.pick(['oak', 'ash', 'pine', 'bush'] as const); trees.push({ kind, x, y: y - 0.15, z, scale: 0.8 + r.next() * 0.6, turn: r.next() * 6.3 }) }
  for (let k = 0; k < 800 && stones.length < 70; k++) { const x = (r.next() - 0.5) * 680, z = (r.next() - 0.5) * 680, y = height(x, z); if (y < -1.5 || (y > 5 && y < 20) || !clearOf(x, z)) continue; stones.push({ x, y, z, r: 0.8 + r.next() * 2.4 }) }
  const wood = await Forest.create(stage, trees, new THREE.Color(1.15, 1.1, 1)); scene.add(wood.group, rocks(stones, '#96908a'))

  // The goal: rings on the ground and a beam that can be seen from the plane.
  const spin: THREE.Object3D[] = []; let glare: { m: THREE.MeshBasicMaterial; at: THREE.Vector3 } | null = null
  if (m.land) {
    const g = new THREE.Group(), y = m.land.above ? m.land.above + 1.15 : height(m.land.x, m.land.z) + 0.12, R = m.land.above ? 7 : Math.max(8, m.land.full)
    g.position.set(m.land.x, y, m.land.z); g.add(flatDisc(R, '#ffd43b', 0.95, 0), flatDisc(R * 0.72, '#17365e', 1, 0.02), flatDisc(R * 0.44, '#ffd43b', 1, 0.04), flatDisc(R * 0.16, '#e8532f', 1, 0.06))
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 260, 24, 1, true).translate(0, 130, 0), new THREE.MeshBasicMaterial({ color: '#ffe66b', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, fog: false })); g.add(beam); glare = { m: beam.material as THREE.MeshBasicMaterial, at: g.position }
    scene.add(g)
  }
  if (m.ring) { const f = height(m.ring.x, m.ring.z) + 0.12, g = new THREE.Group(); g.position.set(m.ring.x, f, m.ring.z); g.add(flatDisc(m.ring.r, '#e8532f', 1, 0, m.ring.r - 0.5), flatDisc(1.2, '#e8532f', 0.7, 0, 0.9)); scene.add(g) }
  // Windsock: it points where the wind goes.
  const w = m.wind[0], mast = m.land ?? m.stand ?? { x: 0, z: 0 }
  if (Math.hypot(w.x, w.z) > 0.5) {
    const x = mast.x + 20, z = mast.z - 14, sock = new THREE.Group(); sock.position.set(x, height(x, z), z)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 8, 10).translate(0, 4, 0), mat('#f4f4f0')); sock.add(pole); const arm = new THREE.Group(); arm.position.y = 7.6; arm.rotation.y = -Math.atan2(w.z, w.x)
    for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.75 - k * 0.09, 0.84 - k * 0.09, 1.1, 18, 1, true).rotateZ(Math.PI / 2).translate(0.7 + k * 1.1, 0, 0), new THREE.MeshStandardMaterial({ color: k % 2 ? '#fff' : '#f2602f', side: THREE.DoubleSide, roughness: 0.8 })); s.castShadow = true; arm.add(s) }
    sock.add(arm); scene.add(sock); spin.push(arm)
  }
  return { sky, update: (_dt, time, eye) => { ripple.offset.set(time * 0.006, time * 0.004); wood.update(eye); if (glare) glare.m.opacity = 0.24 * smoothstep(20, 160, Math.hypot(eye.x - glare.at.x, eye.z - glare.at.z)); for (const a of spin) a.rotation.z = Math.sin(time * 2.4) * 0.06 - 0.08 } }
}
