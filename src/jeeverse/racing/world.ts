/** Builds the scenery of a driving mission around its roads. */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Forest, ground, rocks, type Tree, type TreeKind } from '../core/nature'
import { Sky } from '../core/sky'
import type { Stage } from '../core/stage'
import { canvasTexture, normalTexture, puffTexture, roadTexture, signTexture } from '../core/textures'
import { clamp, fbm, noise2, seeded, smoothstep } from '../sim/math'
import type { Road } from '../sim/road'
import type { Gate, Layout } from './layouts'

const at = (road: Road, s: number, lateral: number, lift = 0) => { const p = road.at(s, lateral); return new THREE.Vector3(p.x, p.y + lift, p.z) }

/** A strip that follows the road: `profile` is a list of [lateral, height] across it. */
const strip = (road: Road, profile: [number, number][], tile: number, from = 0, to = road.length, keep: (s: number) => boolean = () => true, step = 4) => {
  const n = Math.max(1, Math.round((to - from) / step)), w = profile.length
  const pos: number[] = [], uv: number[] = [], index: number[] = []
  for (let i = 0; i <= n; i++) {
    const s = from + ((to - from) * i) / n
    profile.forEach(([lat, h], k) => { pos.push(...at(road, s, lat, h)); uv.push(k / (w - 1), s / tile) })
    if (i < n && keep(s)) for (let k = 0; k < w - 1; k++) { const a = i * w + k; index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const scatter = (geo: THREE.BufferGeometry, mat: THREE.Material, places: THREE.Matrix4[], shadow = true) => {
  const m = new THREE.InstancedMesh(geo, mat, places.length)
  places.forEach((p, i) => m.setMatrixAt(i, p))
  m.castShadow = shadow
  m.computeBoundingSphere()
  return m
}
const facing = (road: Road, s: number, lateral: number, lift = 0, turn = 0) => {
  const p = road.at(s, lateral)
  return new THREE.Matrix4().makeRotationY(Math.atan2(p.tx, p.tz) + turn).setPosition(p.x, p.y + lift, p.z)
}

export interface RoadWorld {
  sky: Sky
  update: (eye: THREE.Vector3, focus: THREE.Vector3, time: number) => void
  /** Swing a gate's lights to "passed". */
  pass: (index: number) => void
}

export const buildWorld = async (stage: Stage, layout: Layout): Promise<RoadWorld> => {
  const { scene, tier } = stage
  const { roads, style } = layout
  const sky = new Sky(stage, layout.mood)
  const rnd = seeded(41)
  const night = style === 'city', wet = style === 'rain', coast = style === 'coast', alpine = style === 'alpine'
  const updates: RoadWorld['update'][] = []

  // --- Distance to the nearest road, coarse but cheap: used for terrain and to keep scenery off the asphalt.
  const spots = roads.flatMap((r, k) => r.samples.filter((_, i) => i % 4 === 0).map((p) => ({ ...p, k })))
  const nearest = (x: number, z: number) => {
    let best = spots[0], d = Infinity
    for (const p of spots) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; best = p } }
    return { d: Math.sqrt(d), y: best.y, side: -(x - best.x) * best.tz + (z - best.z) * best.tx }
  }
  const height = (x: number, z: number) => {
    const { d, y, side } = nearest(x, z)
    const away = smoothstep(11, 60, d)
    let h = y - 0.35 - 0.5 * smoothstep(7, 12, d)
    if (coast) h += side > 0 ? -16 * smoothstep(16, 48, d) + 5 * (fbm(x / 22, z / 22) - 0.5) * away : away * (2 + 46 * fbm(x / 90, z / 90) * smoothstep(20, 260, d))
    else if (night) h += away * 1.5 * noise2(x / 40, z / 40)
    else if (wet) h += away * (1 + 20 * fbm(x / 80, z / 80) * smoothstep(20, 200, d))
    else h += away * (1 + 58 * (fbm(x / 95 + 4, z / 95) - 0.22) * smoothstep(14, 190, d))
    return h
  }
  const xs = roads.flatMap((r) => r.samples.map((p) => p.x)), zs = roads.flatMap((r) => r.samples.map((p) => p.z))
  const area = { x0: Math.min(...xs) - 260, x1: Math.max(...xs) + 260, z0: Math.min(...zs) - 260, z1: Math.max(...zs) + 200 }
  scene.add(ground(area, tier === 'low' ? 14 : 9, height, coast ? { low: '#9a9550', high: '#7c8a40', rock: '#a5815c' } : night ? { low: '#1f2a26', high: '#26302c', rock: '#3a3d42' } : wet ? { low: '#4a5b36', high: '#3d5030', rock: '#5d5b52' } : { low: '#5c8a3c', high: '#7a9a48', rock: '#8c8880' }))

  // --- Far mountains: a ring of ridges that fog turns pale.
  if (!night) {
    const [cx, cz] = [(area.x0 + area.x1) / 2, (area.z0 + area.z1) / 2]
    for (const [k, radius, tall] of [[0, 1150, 190], [1, 1550, 330]] as const) {
      const pos: number[] = [], idx: number[] = [], n = 120
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2, x = cx + Math.sin(a) * radius, z = cz + Math.cos(a) * radius
        const sea = coast ? smoothstep(-0.25, 0.25, -Math.sin(a)) : 1
        const h = tall * (0.25 + 1.1 * fbm(Math.sin(a) * 4 + 9 + k * 5, Math.cos(a) * 4 + 9, 5)) * (0.12 + 0.88 * sea)
        pos.push(x, -30, z, x, h - 30 * (1 - sea), z)
        if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setIndex(idx)
      const tint = new THREE.Color(layout.mood.horizon).lerp(new THREE.Color(layout.mood.top), k ? 0.3 : 0.5).multiplyScalar(k ? 0.82 : 0.6)
      scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: tint, side: THREE.DoubleSide, fog: false })))
    }
  }

  // --- Roads.
  const map = roadTexture(wet), grain = normalTexture(256, wet ? 12 : 64, 3, wet ? 2.4 : 2.2)
  grain.repeat.set(wet ? 2 : 5, wet ? 2 : 5)
  const asphalt = new THREE.MeshStandardMaterial({ map, normalMap: grain, roughness: wet ? 0.3 : 0.92, metalness: wet ? 0.1 : 0, envMapIntensity: wet ? 1.4 : 0.6 })
  asphalt.normalScale.setScalar(wet ? 0.28 : 0.5)
  const shoulder = new THREE.MeshStandardMaterial({ color: coast ? '#b09a74' : night ? '#33363c' : '#7d7a6c', roughness: 1 })
  const elsewhere = (k: number, x: number, z: number, margin: number) => roads.some((r, j) => { if (j === k) return false; return r.project(x, z).gap < r.halfWidth + margin })
  const plazas = alpine ? [{ x: 0, z: 0, r: 17 }, { x: 300, z: -400, r: 19 }] : []
  const openAt = (k: number, s: number, lat: number) => { const p = roads[k].at(s, lat); return !elsewhere(k, p.x, p.z, 1.2) && !plazas.some((c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r) }
  roads.forEach((road, k) => {
    const w = road.halfWidth
    const deck = new THREE.Mesh(strip(road, [[-w, 0.02 + k * 0.015], [0, 0.06 + k * 0.015], [w, 0.02 + k * 0.015]], 16), asphalt)
    const edge = new THREE.Mesh(strip(road, [[-w - 4, -0.7], [-w - 1.6, -0.06], [w + 1.6, -0.06], [w + 4, -0.7]], 8), shoulder)
    deck.receiveShadow = edge.receiveShadow = true
    scene.add(edge, deck)

    // Guard rails: a folded steel beam on posts, left out where another road joins.
    const steel = new THREE.MeshStandardMaterial({ color: night ? '#8b93a0' : '#b9bcbd', roughness: 0.42, metalness: 0.75, side: THREE.DoubleSide })
    const posts: THREE.Matrix4[] = []
    for (const side of [-1, 1]) {
      const l = side * (w + 1.1)
      const beam = new THREE.Mesh(strip(road, [[l, 0.45], [l - side * 0.08, 0.53], [l, 0.61], [l - side * 0.08, 0.69], [l, 0.78]], 4, 0, road.length, (s) => openAt(k, s, l)), steel)
      beam.castShadow = tier === 'high'
      scene.add(beam)
      for (let s = 2; s < road.length; s += 4) if (openAt(k, s, l)) posts.push(facing(road, s, l + side * 0.1))
    }
    scene.add(scatter(box(0.1, 0.8, 0.14, 0, 0.35, 0), steel, posts, false))
    const studs: THREE.Matrix4[] = []
    for (let s = 6; s < road.length; s += 12) for (const side of [-1, 1]) if (openAt(k, s, side * (w + 1))) studs.push(facing(road, s, side * (w + 1), 0.86))
    scene.add(scatter(box(0.06, 0.09, 0.05, 0, 0, 0), new THREE.MeshStandardMaterial({ color: '#e2571b', emissive: '#ff6a1a', emissiveIntensity: night || wet ? 2.4 : 0.5 }), studs, false))
  })
  for (const c of plazas) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(c.r, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4c4c4b', roughness: 0.95 }))
    disc.position.set(c.x, 0.1, c.z)
    disc.receiveShadow = true
    const ring = new THREE.Mesh(new THREE.RingGeometry(c.r - 1.6, c.r - 1, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f0ede2' }))
    ring.position.set(c.x, 0.13, c.z)
    scene.add(disc, ring)
  }

  // --- Lamps, with a pool of light under each at night.
  const main = roads[0]
  if (!alpine) {
    const lamps: THREE.Matrix4[] = [], pools: THREE.Matrix4[] = []
    for (let s = 20, i = 0; s < main.length; s += night ? 34 : 46, i++) {
      const side = i % 2 ? 1 : -1
      if (coast && side > 0) continue
      lamps.push(facing(main, s, side * (main.halfWidth + 2), 0, side < 0 ? 0 : Math.PI))
      pools.push(facing(main, s, side * (main.halfWidth - 1.6), 0.09))
    }
    scene.add(scatter(mergeGeometries([new THREE.CylinderGeometry(0.07, 0.12, 8, 8).translate(0, 4, 0), box(2.8, 0.1, 0.12, -1.35, 8, 0)])!, new THREE.MeshStandardMaterial({ color: '#30363c', roughness: 0.5, metalness: 0.7 }), lamps, tier === 'high'))
    const glow = night || wet
    scene.add(scatter(box(0.9, 0.08, 0.3, -2.4, 7.93, 0), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd9a0', emissiveIntensity: glow ? 6 : 0.4 }), lamps, false))
    if (glow) scene.add(scatter(new THREE.PlaneGeometry(17, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: puffTexture(), color: '#ffb869', transparent: true, opacity: night ? 0.3 : 0.13, blending: THREE.AdditiveBlending, depthWrite: false }), pools, false))
  }

  // --- Distance boards. Physics needs a ruler, so the road carries one.
  if (layout.marks) {
    const { from, to, step } = layout.marks
    for (let s = from; s <= to; s += step) {
      const big = step >= 25 || (s - from) % 50 === 0
      const line = new THREE.Mesh(strip(main, [[-main.halfWidth, 0.075], [main.halfWidth, 0.075]], 1, s - (big ? 0.2 : 0.07), s + (big ? 0.2 : 0.07), undefined, 0.2), new THREE.MeshBasicMaterial({ color: '#f4efe0', transparent: true, opacity: big ? 0.6 : 0.3, depthWrite: false }))
      scene.add(line)
      if (!big) continue
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.8), new THREE.MeshBasicMaterial({ map: signTexture([`${s - from} m`], '#14181d', '#f4efe0', 256, 120), side: THREE.FrontSide }))
      board.applyMatrix4(facing(main, s, -(main.halfWidth + 1.8), 1.5, Math.PI))
      scene.add(board)
    }
  }

  // --- Gates.
  const lights: THREE.MeshStandardMaterial[] = []
  layout.gates.forEach((g) => { const { group, light } = gate(main, g); lights.push(light); scene.add(group) })
  if (alpine) for (const [i, [x, z, text]] of ([[0, 0, 'A'], [300, -400, 'B']] as const).entries()) {
    const color = i ? '#e2571b' : '#0d6b6d'
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 90, 32, 1, true).translate(0, 45, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(color) } },
      vertexShader: 'varying float vY; void main(){ vY=position.y/90.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying float vY; uniform vec3 uColor; void main(){ gl_FragColor=vec4(uColor*2.,.4*pow(1.-vY,2.)); }',
    }))
    beam.position.set(x, 0, z)
    const letter = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTexture([text], color, '#fff', 128, 128), fog: false }))
    letter.position.set(x, 12, z)
    letter.scale.setScalar(5)
    if (i) scene.add(beam)                             // the start beam would only tint the camera inside it
    scene.add(letter)
  }

  // --- Style pieces.
  if (coast || alpine) {
    // Sea, or the mountain lake: one flat, rippled mirror.
    const ripple = normalTexture(256, 8, 4, 5)
    ripple.repeat.set(coast ? 190 : 26, coast ? 190 : 26)
    const sea = new THREE.Mesh(coast ? new THREE.PlaneGeometry(3600, 3600) : new THREE.CircleGeometry(95, 48), new THREE.MeshStandardMaterial({ color: coast ? '#0e4a5c' : '#1d6f86', roughness: 0.12, metalness: 0.25, normalMap: ripple, envMapIntensity: 1.3 }))
    sea.material.normalScale.setScalar(0.35)
    sea.rotation.x = -Math.PI / 2
    sea.position.set(coast ? 600 : -10, coast ? -11 : 0.2, coast ? -500 : -250)
    if (coast) scene.add(sea)
    updates.push((_e, _f, t) => ripple.offset.set(t * 0.03, t * 0.021))
  }
  if (night) scene.add(...skyline(main, rnd))
  if (wet) updates.push(rainfall(scene, tier === 'low' ? 500 : 1400))

  // --- Trees and rocks.
  const kinds: TreeKind[] = coast ? ['ash', 'oak', 'bush', 'bush'] : night ? ['ash', 'bush'] : wet ? ['oak', 'ash', 'pine', 'bush'] : ['pine', 'pine', 'pine', 'oak', 'bush']
  const wanted = { low: 380, medium: 800, high: 1300 }[tier] * (night ? 0.35 : 1)
  const trees: Tree[] = [], stones: { x: number; y: number; z: number; r: number }[] = []
  for (let tries = 0; trees.length < wanted && tries < wanted * 6; tries++) {
    const road = roads[Math.floor(rnd() * roads.length)], s = rnd() * road.length
    const reach = 5 + rnd() ** 2.4 * 110, side = rnd() < 0.5 ? -1 : 1
    const p = road.at(s, side * (road.halfWidth + reach))
    const { d, side: which } = nearest(p.x, p.z)
    if (d < 11.5 || (coast && which > 0 && d > 21)) continue
    const kind = kinds[Math.floor(rnd() * kinds.length)]
    const y = height(p.x, p.z) - 0.25
    if (rnd() < 0.05 && !night) stones.push({ x: p.x, y, z: p.z, r: 0.5 + rnd() ** 3 * 3.4 })
    else trees.push({ kind, x: p.x, y, z: p.z, scale: (kind === 'bush' ? 0.8 : 0.75) + rnd() * 0.65, turn: rnd() * 6.28 })
  }
  if (coast) for (let i = 0; i < 40; i++) { const p = main.at(rnd() * main.length, 30 + rnd() * 26); stones.push({ x: p.x, y: height(p.x, p.z), z: p.z, r: 1.5 + rnd() * 4 }) }
  const shade = new THREE.Color(layout.mood.sun).multiplyScalar(night ? 0.12 : 0.16 * layout.mood.sunPower).add(new THREE.Color(layout.mood.horizon).multiplyScalar(night ? 0.35 : 0.5))
  const forest = await Forest.create(stage, trees, shade)
  scene.add(forest.group)
  if (stones.length) scene.add(rocks(stones, coast ? '#a88a68' : '#85827a'))
  updates.push((eye) => forest.update(eye))

  return {
    sky,
    update: (eye, focus, time) => { sky.follow(focus, time); updates.forEach((u) => u(eye, focus, time)) },
    pass: (i) => { lights[i]?.emissive.set('#19d27c') },
  }
}

/** An overhead truss with a sign and a light bar. */
const gate = (road: Road, { s, text, color }: Gate) => {
  const w = road.halfWidth + 2.4, group = new THREE.Group(), pieces: THREE.BufferGeometry[] = []
  for (const x of [-w, w]) {
    for (const dx of [-0.25, 0.25]) for (const dz of [-0.25, 0.25]) pieces.push(box(0.09, 7.4, 0.09, x + dx, 3.7, dz))
    for (let y = 0.6; y < 7; y += 0.8) pieces.push(new THREE.BoxGeometry(0.72, 0.05, 0.05).rotateZ(0.9 * (Math.round(y / 0.8) % 2 ? 1 : -1)).translate(x, y, 0.25), box(0.5, 0.05, 0.05, x, y + 0.35, -0.25))
    pieces.push(box(1.1, 0.5, 1.1, x, 0.1, 0))
  }
  for (const [y, z] of [[7.4, -0.25], [7.4, 0.25], [5.6, -0.25], [5.6, 0.25]]) pieces.push(box(w * 2 + 0.5, 0.1, 0.1, 0, y, z))
  for (let x = -w; x < w; x += 1.2) pieces.push(new THREE.BoxGeometry(0.05, 2.1, 0.05).rotateZ(Math.round((x + w) / 1.2) % 2 ? 0.55 : -0.55).translate(x + 0.6, 6.5, -0.25))
  const truss = new THREE.Mesh(mergeGeometries(pieces)!, new THREE.MeshStandardMaterial({ color: '#2a2e33', roughness: 0.5, metalness: 0.7 }))
  truss.castShadow = true
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 2.2), new THREE.MeshBasicMaterial({ map: signTexture(text, color, '#fff7ea', 1024, 214) }))
  sign.position.set(0, 6.5, -0.36)
  sign.rotation.y = Math.PI
  const light = new THREE.MeshStandardMaterial({ color: '#222', emissive: '#ff6a1a', emissiveIntensity: 3 })
  const bar = new THREE.Mesh(mergeGeometries([box(w * 2 - 1, 0.1, 0.12, 0, 5.32, -0.3), box(0.1, 5, 0.12, -w + 0.5, 2.9, -0.3), box(0.1, 5, 0.12, w - 0.5, 2.9, -0.3)])!, light)
  group.add(truss, sign, bar)
  group.applyMatrix4(facing(road, s, 0))
  return { group, light }
}

/** City blocks on both sides, one draw call per facade. */
const skyline = (road: Road, rnd: () => number) => [0, 1, 2].map((kind) => {
  const windows = canvasTexture(256, 512, (c) => {
    c.fillStyle = '#05070b'; c.fillRect(0, 0, 256, 512)
    for (let y = 6; y < 512; y += 16) for (let x = 6; x < 250; x += kind === 1 ? 32 : 16) {
      if (rnd() < 0.55) continue
      c.fillStyle = rnd() < 0.7 ? `rgba(255,${190 + rnd() * 40},${120 + rnd() * 60},${0.25 + rnd() * 0.75})` : `rgba(150,200,255,${0.3 + rnd() * 0.6})`
      c.fillRect(x, y, kind === 1 ? 26 : 9, kind === 2 ? 5 : 10)
    }
  })
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), uv = geo.attributes.uv
  for (let i = 8; i < 12; i++) uv.setXY(i, 0.001, 0.001)      // no windows on the roof
  const places: THREE.Matrix4[] = []
  for (let i = 0; i < 46; i++) {
    const near = i < 24, p = road.at(rnd() * (road.length + 60) - 20, (rnd() < 0.5 ? -1 : 1) * (near ? 34 + rnd() * 30 : 90 + rnd() * 130))
    places.push(new THREE.Matrix4().makeScale(14 + rnd() * 14, near ? 12 + rnd() * 34 : 40 + rnd() * 100, 14 + rnd() * 16).setPosition(p.x, -1, p.z))
  }
  for (let i = 0; i < 16; i++) places.push(new THREE.Matrix4().makeScale(26 + rnd() * 20, 60 + rnd() * 150, 30).setPosition((i - 8) * 48 + rnd() * 20, -1, road.at(road.length).z - 220 - rnd() * 90))
  return scatter(geo, new THREE.MeshStandardMaterial({ color: '#141a24', emissive: '#fff', emissiveMap: windows, emissiveIntensity: 1.5, roughness: 0.6, envMapIntensity: 0.6 }), places, false)
})

const rainfall = (scene: THREE.Scene, count: number): RoadWorld['update'] => {
  const seeds = new Float32Array(count * 6)
  for (let i = 0; i < count; i++) { const v = [Math.random(), Math.random(), Math.random()]; seeds.set([...v, ...v], i * 6) }
  const end = new Float32Array(count * 2).map((_, i) => i % 2)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(seeds, 3))
  geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1))
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uEye: { value: new THREE.Vector3() }, uTime: { value: 0 } },
    vertexShader: `attribute float aEnd; uniform vec3 uEye; uniform float uTime; varying float vA;
      void main(){ vec3 size=vec3(26.,15.,26.); vec3 p=position*size; p.y-=uTime*24.; p=mod(p-uEye,size)-size*.5+uEye; p.y+=2.+aEnd*.75; p.x+=aEnd*.05; vA=.12+.18*aEnd; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: 'varying float vA; void main(){ gl_FragColor=vec4(.8,.87,.92,vA); }',
  })
  const lines = new THREE.LineSegments(geo, mat)
  lines.frustumCulled = false
  scene.add(lines)
  return (eye, _f, time) => { mat.uniforms.uEye.value.copy(eye); mat.uniforms.uTime.value = clamp(time, 0, 1e5) }
}
