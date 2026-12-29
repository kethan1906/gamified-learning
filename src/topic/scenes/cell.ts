import * as THREE from 'three'
import { cellNumbers, PARTS, type CellTask, type PartId } from '../../../shared/games/biology'
import { play } from '../../jeeverse/core/audio'
import { BAD, bake, burst, clear, GOOD, HOT, mat, tube, vec, type SceneMaker, type V } from '../diorama'

export const cellScene: SceneMaker<CellTask> = (d, data) => {
  const plant = data.kind === 'plant', numbers = cellNumbers(data), where = new Map<PartId, { group: THREE.Group; label: ReturnType<typeof d.label>; at: THREE.Vector3 }>()
  const soft = { roughness: 0.55 }
  /** `anchor` is where its number floats, measured from the part. */
  const part = (id: PartId, at: V, anchor: V, build: (g: THREE.Group) => void) => { const g = d.add(new THREE.Group(), at); g.userData.tap = id; build(g); const label = d.label('', 0.62, [at[0] + anchor[0], at[1] + anchor[1], at[2] + anchor[2]], { color: HOT, ink: '#17191c' }); where.set(id, { group: g, label, at: vec(...at) }) }
  const slice = { from: Math.PI * 0.86, sweep: Math.PI * 1.28 }      // a wedge is cut out towards the viewer
  const R = 5.4

  if (plant) {
    const box = (w: number, h: number, t: number, m: THREE.Material, g: THREE.Object3D) => { d.mesh(new THREE.BoxGeometry(w, h, t), m, [0, 0, -4.1], g); for (const x of [-1, 1]) d.mesh(new THREE.BoxGeometry(t, h, 7.4), m, [x * w / 2, 0, -0.6], g); d.mesh(new THREE.BoxGeometry(w, t, 7.4), m, [0, -h / 2, -0.6], g) }
    part('wall', [0, 0, 0], [6.4, 4.4, 2.6], (g) => box(13, 8.4, 0.55, mat('#7fae5a', { roughness: 0.85 }), g))
    const skin = new THREE.Group(); d.add(skin); box(12.2, 7.6, 0.12, clear('#f0c8a0', 0.75), skin)
    d.mesh(new THREE.BoxGeometry(11.9, 7.4, 7), clear('#d9f2c4', 0.1), [0, 0, -0.5]).userData.clear = true
    part('vacuole', [0.7, 0.3, -1.2], [0, 1.4, 2.2], (g) => { const m = d.mesh(new THREE.SphereGeometry(1, 48, 32), clear('#6fc3f2', 0.42, { roughness: 0.08 }), [0, 0, 0], g); m.scale.set(3.1, 2.4, 1.9) })
  } else {
    part('membrane', [0, 0, 0], [-3.2, 3.5, 2.6], (g) => {
      for (const [r, c, o] of [[R, '#ff9fb2', 0.5], [R - 0.2, '#ffd0d8', 0.55]] as const) { const m = d.mesh(new THREE.SphereGeometry(r, 72, 48, slice.from, slice.sweep), clear(c, o, { side: THREE.DoubleSide, depthWrite: true }), [0, 0, 0], g); m.castShadow = false; m.scale.y = 0.82 }
      for (let i = 0; i < 60; i++) { const y = 1 - 2 * (i + 0.5) / 60, a = i * 2.4; const phi = slice.from + 0.1 + ((a / (Math.PI * 2)) % 1) * (slice.sweep - 0.2); const s = Math.sqrt(1 - y * y); d.mesh(new THREE.CapsuleGeometry(0.13, 0.3, 4, 10), mat('#c05c9e', soft), [-Math.cos(phi) * s * R, y * R * 0.82, Math.sin(phi) * s * R], g).lookAt(0, 0, 0) }
    })
    d.mesh(new THREE.SphereGeometry(R - 0.35, 48, 32, slice.from, slice.sweep), clear('#ffb6c4', 0.09)).userData.clear = true
  }

  const nucleusAt: V = plant ? [-3.7, 1.2, -1.2] : [-0.6, 0.6, -0.9], nr = plant ? 1.35 : 1.75
  part('nucleus', nucleusAt, [0, nr + 0.45, 0.9], (g) => {
    d.mesh(new THREE.SphereGeometry(nr, 56, 40, slice.from - 0.35, slice.sweep + 0.7), mat('#8a6bd1', { ...soft, side: THREE.DoubleSide }), [0, 0, 0], g)
    d.mesh(new THREE.SphereGeometry(nr * 0.93, 48, 32), clear('#b79cf0', 0.35), [0, 0, 0], g)
    d.mesh(new THREE.SphereGeometry(nr * 0.36, 32, 24), mat('#4b2f94', soft), [nr * 0.15, 0.1, nr * 0.3], g)
    const thread = Array.from({ length: 34 }, (_, i) => { const a = i * 1.9, r = nr * (0.45 + 0.35 * Math.abs(Math.sin(i * 1.3))); return vec(Math.cos(a) * r, Math.sin(i * 0.83) * nr * 0.62, Math.sin(a) * r) }); const m = tube(thread, 0.045, mat('#f3c14f', soft)); g.add(m)
    for (let i = 0; i < 46; i++) { const y = 1 - 2 * (i + 0.5) / 46, a = i * 2.4, s = Math.sqrt(1 - y * y); d.mesh(new THREE.TorusGeometry(0.085, 0.03, 6, 12), mat('#5b3fa8', soft), [Math.cos(a) * s * nr, y * nr, Math.sin(a) * s * nr], g).lookAt(vec(...nucleusAt)) }
  })
  part('rough', [nucleusAt[0], nucleusAt[1], nucleusAt[2]], plant ? [-0.4, -2.4, 1.6] : [-2.6, -0.9, 1.6], (g) => {
    for (let k = 0; k < 4; k++) {
      const r = nr + 0.42 + k * 0.3, from = plant ? 3.55 : 2.6, sweep = plant ? 1.5 : 1.75, pts = Array.from({ length: 16 }, (_, i) => { const a = from + sweep * i / 15; return vec(Math.cos(a) * r, 0, Math.sin(-a) * r * 0.9) })
      const sheet = tube(pts, 0.09, mat('#5aa6d6', soft)); sheet.scale.y = plant ? 7 : 9; sheet.castShadow = true; sheet.position.y = plant ? -0.5 : -0.2; g.add(sheet)
      for (let i = 0; i < 28; i++) { const a = from + sweep * ((i * 0.618) % 1); d.mesh(new THREE.SphereGeometry(0.07, 8, 6), mat('#e23b5a', soft), [Math.cos(a) * (r + 0.1), (plant ? -0.5 : -0.2) + ((i * 0.37) % 1 - 0.5) * (plant ? 1.1 : 1.4), Math.sin(-a) * (r + 0.1) * 0.9], g) }
    }
  })
  const golgiAt: V = plant ? [4.6, -2.4, 0.6] : [2.3, 1.7, -0.2]
  part('golgi', golgiAt, [0, 1.2, 0.5], (g) => {
    for (let k = 0; k < 5; k++) { const w = 1.05 - Math.abs(k - 2) * 0.13, pts = Array.from({ length: 12 }, (_, i) => { const t = i / 11 * 2 - 1; return vec(t * w, k * 0.24 - 0.5 + t * t * 0.34, 0) }), m = tube(pts, 0.095, mat(['#f0b64a', '#f2c063', '#f4ca7c'][k % 3], soft)); m.scale.z = 5; m.castShadow = true; g.add(m) }
    for (const [x, y, z] of [[1.25, 0.5, 0.2], [-1.25, 0.35, -0.2], [0.95, 0.95, 0.3], [-0.8, 0.95, 0.1], [1.4, -0.1, 0.3]]) d.mesh(new THREE.SphereGeometry(0.15, 18, 12), mat('#f7d695', soft), [x, y, z], g)
  })
  const bean = (g: THREE.Object3D, at: V, turn: V) => {
    const b = d.add(new THREE.Group(), at, g); b.rotation.set(...turn)
    d.mesh(new THREE.CapsuleGeometry(0.48, 1.05, 14, 32).rotateZ(Math.PI / 2), clear('#ff7a4d', 0.45), [0, 0, 0], b)
    const folds = Array.from({ length: 27 }, (_, i) => vec(-0.78 + i * 0.06, (i % 4 < 2 ? 1 : -1) * 0.31, 0)), m = tube(folds, 0.05, mat('#ffd9a0', soft), false, 0.2); m.scale.z = 4.4; b.add(m)
  }
  part('mitochondrion', plant ? [-2.9, -2.5, 1.2] : [2.6, -1.9, 0.6], [0, 0.95, 0.4], (g) => { bean(g, [0, 0, 0], [0, 0.4, 0.2]) })
  const more = d.add(new THREE.Group()); more.userData.tap = 'mitochondrion'
  bean(more, plant ? [4.4, 2.6, -1.4] : [-3, -2.2, -0.5], [0.2, -0.5, -0.4]); if (!plant) bean(more, [0.7, -3, -1.5], [0, 0.9, 0.1])

  if (plant) {
    const leaf = (g: THREE.Object3D, at: V, turn: V) => { const c = d.add(new THREE.Group(), at, g); c.rotation.set(...turn); const shell = d.mesh(new THREE.SphereGeometry(1, 40, 28), clear('#5fce5a', 0.42), [0, 0, 0], c); shell.scale.set(1.15, 0.55, 0.75); for (const [x, z] of [[-0.62, 0], [-0.2, 0.25], [-0.2, -0.28], [0.25, 0.1], [0.62, -0.05]]) for (let k = 0; k < 5; k++) d.mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.055, 20), mat('#1f7a34', soft), [x, -0.17 + k * 0.085, z], c) }
    part('chloroplast', [1.4, -2.7, 1.8], [0, 0.95, 0.3], (g) => leaf(g, [0, 0, 0], [0.5, 0.2, 0.1]))
    const others = d.add(new THREE.Group()); others.userData.tap = 'chloroplast'; leaf(others, [-0.8, 2.9, 0.2], [0.5, 0.5, -0.1]); leaf(others, [4.9, 0.4, 0.9], [0.4, -0.3, 0.5]); leaf(others, [2.4, 2.9, 0.6], [0.6, 0, 0.1])
  } else {
    const sac = (g: THREE.Object3D, at: V, r: number) => { d.mesh(new THREE.SphereGeometry(r, 28, 20), clear('#6fd6b0', 0.55), at, g); for (let i = 0; i < 9; i++) { const a = i * 2.4; d.mesh(new THREE.DodecahedronGeometry(r * 0.17), mat('#24705a', soft), [at[0] + Math.cos(a) * r * 0.5, at[1] + (i / 9 - 0.45) * r, at[2] + Math.sin(a) * r * 0.5], g) } }
    part('lysosome', [0.7, -1.6, 2.2], [0, 0.85, 0.2], (g) => { sac(g, [0, 0, 0], 0.5); sac(g, [0.95, -0.55, -0.2], 0.36) })
    part('centriole', [-2.2, -2, 1.9], [0, 0.95, 0.2], (g) => { for (const [at, turn] of [[[0, 0, 0], [0, 0, 0]], [[0.62, -0.05, 0], [0, 0, Math.PI / 2]]] as [V, V][]) { const c = d.add(new THREE.Group(), at, g); c.rotation.set(...turn); for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) { const a = i / 9 * Math.PI * 2 + k * 0.17, r = 0.25 + k * 0.045; d.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 8), mat('#7fd4ff', soft), [Math.cos(a) * r, 0, Math.sin(a) * r], c) } } })
  }
  d.plate(plant ? 8.4 : 6.6, plant ? -4.9 : -5.1)
  d.look({ target: [0, -0.2, 0], yaw: plant ? 0.15 : 0.1, pitch: 0.24, dist: plant ? 23 : 20, span: 8.5, min: 5 })
  // Hundreds of ribosomes, pores and proteins: one mesh for each kind.
  for (const g of [...d.root.children]) if (g.userData.tap) bake(g)
  const names = (on: boolean) => numbers.forEach((id, i) => where.get(id)!.label.set(on ? `${i + 1}. ${PARTS[id][0]}` : String(i + 1)))
  names(false)

  return {
    preview() {},
    tap: (o) => { const i = numbers.indexOf(o.userData.tap as PartId); if (i < 0) return null; play('tap'); const g = where.get(numbers[i])!; const s = g.group.scale; void d.play(0.35, (t) => s.setScalar(1 + Math.sin(t * Math.PI) * 0.1)); return i },
    async run(move) {
      // Each job travels to the place it was sent.
      for (const [i, job] of data.jobs.entries()) {
        const id = numbers[move[i]], to = where.get(id)!.at.clone(), ok = id === job.part, from = vec(0, 5.5, 5), ball = d.mesh(new THREE.SphereGeometry(0.17, 18, 12), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), [0, 5.5, 5])
        if (id === 'membrane') to.set(-3.4, 3, 2.2); if (id === 'wall') to.set(6.4, 3, 2)
        await d.play(0.65, (t) => { ball.position.lerpVectors(from, to, t); ball.position.y += Math.sin(t * Math.PI) * 1.2 })
        ball.removeFromParent(); play(ok ? 'good' : 'bad'); burst(d, to, ok ? GOOD : BAD, 1.5)
        await d.wait(0.15)
      }
      await d.wait(0.4)
    },
    reveal(_move, verdict) { if (verdict.lines.length) names(true) },
    tick(_dt, t) { d.root.position.y = Math.sin(t * 0.9) * 0.06 },
  }
}
