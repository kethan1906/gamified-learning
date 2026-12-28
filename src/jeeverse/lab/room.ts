/** The laboratory: walls, benches, shelves, safety equipment. Built once; nothing here takes part in the chemistry. */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Stage } from '../core/stage'
import { canvasTexture, grainTexture, puffTexture, signTexture } from '../core/textures'
import { seeded } from '../sim/math'

export const BENCH = { y: 0.94, x: 1.75, z: 0.56 }
export const ROOM_SIZE = { x: 4.6, z: 3.6, h: 3.1 }
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)

/** First 36 elements, laid out as the real table. */
const TABLE = 'H,1,1 He,18,1 Li,1,2 Be,2,2 B,13,2 C,14,2 N,15,2 O,16,2 F,17,2 Ne,18,2 Na,1,3 Mg,2,3 Al,13,3 Si,14,3 P,15,3 S,16,3 Cl,17,3 Ar,18,3 K,1,4 Ca,2,4 Sc,3,4 Ti,4,4 V,5,4 Cr,6,4 Mn,7,4 Fe,8,4 Co,9,4 Ni,10,4 Cu,11,4 Zn,12,4 Ga,13,4 Ge,14,4 As,15,4 Se,16,4 Br,17,4 Kr,18,4'.split(' ').map((s) => s.split(','))
const poster = () => canvasTexture(1024, 480, (c) => {
  c.fillStyle = '#f4efe2'; c.fillRect(0, 0, 1024, 480)
  c.fillStyle = '#14181d'; c.font = '800 40px "Hanken Grotesk Variable", sans-serif'; c.fillText('Periodic table: the first 36', 40, 60)
  TABLE.forEach(([el, col, row], i) => {
    const x = 34 + (Number(col) - 1) * 53, y = 100 + (Number(row) - 1) * 86, k = Number(col)
    c.fillStyle = k <= 2 ? '#e2571b' : k <= 12 ? '#1f7a78' : k === 18 ? '#54406e' : k >= 17 ? '#c79a2e' : '#3f6b3a'
    c.fillRect(x, y, 49, 80)
    c.fillStyle = '#fff'; c.font = '800 27px "Hanken Grotesk Variable", sans-serif'; c.fillText(el, x + 6, y + 54); c.font = '600 15px "Hanken Grotesk Variable", sans-serif'; c.fillText(String(i + 1), x + 6, y + 20)
  })
})

export const buildRoom = (stage: Stage) => {
  const { scene, renderer, tier } = stage
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.42
  pmrem.dispose()
  scene.background = new THREE.Color('#0e1a1c')
  renderer.toneMappingExposure = 1.0

  const grain = grainTexture(256, 24, 0.93)
  const planks = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 512)
    const r = seeded(77)
    for (let i = 0; i < 420; i++) { c.strokeStyle = `rgba(90,50,20,${0.03 + r() * 0.1})`; c.lineWidth = 0.6 + r() * 2.4; const y = r() * 512, bend = (r() - 0.5) * 16; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + bend, 340, y - bend, 512, y); c.stroke() }
  }, true)
  const add = (geo: THREE.BufferGeometry, m: THREE.MeshStandardMaterialParameters, shadow = true) => { const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8, ...m })); mesh.castShadow = shadow; mesh.receiveShadow = true; scene.add(mesh); return mesh }
  const { x: X, z: Z, h: H } = ROOM_SIZE

  // Shell: terrazzo floor, two-tone walls, slatted ceiling with light panels.
  const terrazzo = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#b9b3a4'; c.fillRect(0, 0, 512, 512)
    const r = seeded(5)
    for (let i = 0; i < 900; i++) { c.fillStyle = ['#8d8678', '#d8d2c2', '#6f7f78', '#a5653f', '#4c5450'][Math.floor(r() * 5)]; c.beginPath(); c.ellipse(r() * 512, r() * 512, 1 + r() * 6, 1 + r() * 4, r() * 3, 0, 7); c.fill() }
    c.strokeStyle = '#8f8878'; c.lineWidth = 3; c.strokeRect(0, 0, 512, 512)
  }, true)
  terrazzo.repeat.set(8, 6)
  add(new THREE.PlaneGeometry(X * 2, Z * 2).rotateX(-Math.PI / 2), { map: terrazzo, roughness: 0.35 }, false)
  const wall = (w: number, h: number, y: number, color: string, at: [number, number], turn: number, rough = 0.9) => { const m = add(new THREE.PlaneGeometry(w, h).translate(0, y, 0), { color, map: grain, roughness: rough }, false); m.position.set(at[0], 0, at[1]); m.rotation.y = turn }
  for (const [w, at, turn] of [[X * 2, [0, -Z], 0], [X * 2, [0, Z], Math.PI], [Z * 2, [-X, 0], Math.PI / 2], [Z * 2, [X, 0], -Math.PI / 2]] as [number, [number, number], number][]) {
    wall(w, H - 1.25, 1.25 + (H - 1.25) / 2, '#dcd9cb', at, turn)
    wall(w, 1.25, 0.625, '#1f4f52', at, turn, 0.45)
  }
  add(new THREE.PlaneGeometry(X * 2, Z * 2).rotateX(Math.PI / 2).translate(0, H, 0), { color: '#e9e6da' }, false)
  const panels = [-2.6, 0, 2.6].flatMap((x) => [-1.5, 1.2].map((z) => box(1.7, 0.03, 0.32, x, H - 0.02, z)))
  add(mergeGeometries(panels)!, { color: '#fff', emissive: '#fff4de', emissiveIntensity: 2.4 }, false)

  // Window on the left wall, with a garden outside.
  const view = canvasTexture(512, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#7fb6d9'); g.addColorStop(0.6, '#e8efe4'); g.addColorStop(1, '#7fa05a'); c.fillStyle = g; c.fillRect(0, 0, 512, 256)
    const r = seeded(9)
    for (let i = 0; i < 260; i++) { c.fillStyle = `hsl(${90 + r() * 40} ${30 + r() * 20}% ${22 + r() * 26}%)`; c.beginPath(); c.arc(r() * 512, 165 + r() * 70, 8 + r() * 24, 0, 7); c.fill() }
  })
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.35), new THREE.MeshBasicMaterial({ map: view }))
  pane.position.set(-X + 0.02, 1.95, -0.6); pane.rotation.y = Math.PI / 2
  scene.add(pane)
  add(mergeGeometries([box(0.08, 0.08, 3.56, -X + 0.04, 2.66, -0.6), box(0.16, 0.06, 3.7, -X + 0.08, 1.24, -0.6), ...[-2.33, -1.46, -0.6, 0.27, 1.13].map((z) => box(0.07, 1.4, 0.06, -X + 0.04, 1.95, z))])!, { color: '#f1eee2', roughness: 0.5 })

  // The island bench: resin top, wood front, steel feet.
  const { x: bx, z: bz, y: by } = BENCH
  add(box(bx * 2 + 0.1, 0.045, bz * 2 + 0.1, 0, by - 0.0225, 0), { color: '#66716d', roughness: 0.3 })
  const wood = { color: '#9c6a3e', roughness: 0.55, map: planks }
  add(mergeGeometries([box(bx * 2 - 0.1, by - 0.16, bz * 2 - 0.16, 0, (by - 0.045 + 0.11) / 2, 0)])!, wood)
  add(mergeGeometries(Array.from({ length: 5 }, (_, i) => box(0.62, 0.66, 0.02, -1.36 + i * 0.68, 0.5, bz - 0.07)))!, { ...wood, color: '#a9764a' })
  add(mergeGeometries(Array.from({ length: 5 }, (_, i) => box(0.2, 0.018, 0.03, -1.36 + i * 0.68, 0.74, bz - 0.045)))!, { color: '#c9cdce', metalness: 0.9, roughness: 0.25 })

  // Back bench, cupboards and open shelves full of stock bottles.
  add(box(X * 2 - 0.2, 0.045, 0.62, 0, by - 0.02, -Z + 0.33), { color: '#22282b', roughness: 0.3 })
  add(box(X * 2 - 0.3, by - 0.12, 0.54, 0, (by - 0.05) / 2 + 0.04, -Z + 0.3), wood)
  add(mergeGeometries([1.5, 1.92, 2.34].map((y) => box(4.6, 0.03, 0.26, 1.9, y, -Z + 0.15)).concat([-0.4, 1.9, 4.2].map((x) => box(0.03, 1.1, 0.26, x, 1.95, -Z + 0.15))))!, { ...wood, color: '#a5723f' })
  const rnd = seeded(12), stock: THREE.BufferGeometry[] = [], caps: THREE.BufferGeometry[] = [], tint = new THREE.Color()
  for (const y of [1.515, 1.935, 2.355]) for (let x = -0.25; x < 4.05; x += 0.13 + rnd() * 0.05) {
    if (rnd() < 0.1) continue
    const h = 0.15 + rnd() * 0.11, r = 0.036 + rnd() * 0.016
    const g = new THREE.CylinderGeometry(r, r, h, 12).translate(x, y + h / 2, -Z + 0.14).toNonIndexed()
    tint.set(['#7a3b1a', '#8a4a20', '#dfe7e2', '#c9d6cf', '#3b5a78', '#d9cda8'][Math.floor(rnd() * 6)])
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => tint.toArray()).flat(), 3))
    stock.push(g)
    caps.push(new THREE.CylinderGeometry(r * 0.6, r * 0.62, 0.035, 10).translate(x, y + h + 0.018, -Z + 0.14))
  }
  add(mergeGeometries(stock)!, { vertexColors: true, roughness: 0.2 })
  add(mergeGeometries(caps)!, { color: '#20272b' })
  const chart = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.27), new THREE.MeshStandardMaterial({ map: poster(), roughness: 0.8 }))
  chart.position.set(-2.4, 2.0, -Z + 0.02)
  scene.add(chart)

  // Back bench clutter: microscope, rack of tubes, sink and tap, balance.
  add(mergeGeometries([box(0.2, 0.03, 0.26, -3.5, by + 0.015, -Z + 0.34), box(0.05, 0.3, 0.06, -3.5, by + 0.17, -Z + 0.25), box(0.16, 0.012, 0.16, -3.5, by + 0.14, -Z + 0.36), new THREE.CylinderGeometry(0.028, 0.022, 0.24, 16).rotateX(0.45).translate(-3.5, by + 0.35, -Z + 0.36)])!, { color: '#e4e2d8', roughness: 0.35 })
  add(mergeGeometries([box(0.5, 0.02, 0.1, -2.4, by + 0.12, -Z + 0.35), box(0.5, 0.02, 0.1, -2.4, by + 0.02, -Z + 0.35), box(0.02, 0.13, 0.1, -2.65, by + 0.065, -Z + 0.35), box(0.02, 0.13, 0.1, -2.15, by + 0.065, -Z + 0.35)])!, wood)
  ;['#e2571b', '#2f8fbd', '#4a9a4a', '#c79a2e', '#8a3f7d', '#d8d8d0'].forEach((color, i) => add(new THREE.CylinderGeometry(0.018, 0.018, 0.11, 12).translate(-2.6 + i * 0.08, by + 0.085, -Z + 0.35), { color, roughness: 0.15, transparent: true, opacity: 0.85 }))
  add(mergeGeometries([box(0.7, 0.02, 0.42, -0.9, by + 0.006, -Z + 0.34)])!, { color: '#aeb4b5', metalness: 0.9, roughness: 0.3 })
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.3, 0], [0, 0.38, 0.08], [0, 0.34, 0.19], [0, 0.28, 0.19]].map(([x, y, z]) => new THREE.Vector3(x - 0.9, by + y, -Z + 0.14 + z))), 24, 0.014, 8), { color: '#d6dadb', metalness: 1, roughness: 0.15 })

  // Safety: goggles, extinguisher, fire blanket, eyewash, exit, rules.
  add(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 20).translate(X - 0.14, 0.95, -1.9), { color: '#c8281c', roughness: 0.3 })
  add(mergeGeometries([new THREE.CylinderGeometry(0.03, 0.05, 0.1, 12).translate(X - 0.14, 1.21, -1.9), box(0.03, 0.03, 0.14, X - 0.14, 1.27, -1.86)])!, { color: '#1b1f22' })
  const plate = (lines: string[], color: string, w: number, h: number, at: [number, number, number], turn: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTexture(lines, color, '#fff', 512, Math.round((512 * h) / w)), roughness: 0.6 })); m.position.set(...at); m.rotation.y = turn; scene.add(m) }
  plate(['FIRE', 'EXTINGUISHER'], '#c8281c', 0.5, 0.22, [X - 0.02, 1.6, -1.9], -Math.PI / 2)
  plate(['EYEWASH'], '#1c7a45', 0.5, 0.18, [X - 0.02, 1.75, -0.6], -Math.PI / 2)
  plate(['GOGGLES ON', 'LONG HAIR TIED', 'NEVER TASTE'], '#1d5b86', 0.95, 0.62, [X - 0.02, 1.95, 0.8], -Math.PI / 2)
  add(mergeGeometries([new THREE.CylinderGeometry(0.2, 0.1, 0.09, 24).translate(X - 0.28, 1.05, -0.6), new THREE.CylinderGeometry(0.03, 0.03, 1.05, 10).translate(X - 0.28, 0.5, -0.6)])!, { color: '#d9e4da', roughness: 0.3 })
  add(mergeGeometries([0, 1, 2].flatMap((i) => [new THREE.TorusGeometry(0.055, 0.014, 8, 20).translate(2.6 + i * 0.36, by + 0.075, -Z + 0.42), new THREE.TorusGeometry(0.055, 0.014, 8, 20).translate(2.73 + i * 0.36, by + 0.075, -Z + 0.42)]))!, { color: '#e2571b', roughness: 0.4 })
  // Door on the wall behind the player.
  add(mergeGeometries([box(1.1, 2.15, 0.06, 2.9, 1.075, Z - 0.03)])!, { ...wood, color: '#8f6238' })

  // Fume cupboard on the right.
  add(mergeGeometries([box(0.66, 1.3, 0.06, X - 0.34, 1.65, 1.62), box(0.66, 1.3, 0.06, X - 0.34, 1.65, 2.98), box(0.66, 0.08, 1.42, X - 0.34, 2.3, 2.3), box(0.66, 0.95, 1.42, X - 0.34, 0.475, 2.3)])!, { color: '#d5d8d2', roughness: 0.5 })
  const sash = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.8), new THREE.MeshStandardMaterial({ color: '#cfe6e6', transparent: true, opacity: 0.22, roughness: 0.05 }))
  sash.position.set(X - 0.68, 1.85, 2.3); sash.rotation.y = -Math.PI / 2
  scene.add(sash)

  // Light: a warm sun through the window, a soft key over the bench.
  const sun = new THREE.DirectionalLight('#ffd9a6', 1.7)
  sun.position.set(-6, 5, 1.5)
  const key = new THREE.SpotLight('#fff3e0', 34, 7, 0.8, 0.7, 1.6)
  key.position.set(-1.1, 2.9, 0.9)
  key.target.position.set(0, by, 0)
  if (tier !== 'low') { key.castShadow = true; key.shadow.mapSize.setScalar(tier === 'high' ? 2048 : 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.01; key.shadow.radius = 4 }
  scene.add(sun, key, key.target, new THREE.HemisphereLight('#eef4f0', '#5a4a3a', 0.3))
  // Dust in the window light.
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 360 }, (_, i) => (i % 3 === 0 ? -4 + rnd() * 6 : i % 3 === 1 ? 0.8 + rnd() * 1.8 : -2 + rnd() * 3)), 3)), new THREE.PointsMaterial({ map: puffTexture(), size: 0.012, transparent: true, opacity: 0.35, depthWrite: false, color: '#fff2d8' }))
  scene.add(motes)
  return { update: (t: number) => { motes.position.set(Math.sin(t * 0.07) * 0.3, Math.sin(t * 0.11) * 0.1, Math.cos(t * 0.05) * 0.2) } }
}
