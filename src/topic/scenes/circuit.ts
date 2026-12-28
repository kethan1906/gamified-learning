import * as THREE from 'three'
import { circuitResistors, solveCircuit, type Circuit } from '../../../shared/games/physics'
import { play } from '../../jeeverse/core/audio'
import { ease, glow, HOT, mat, pipe, vec, type SceneMaker } from '../diorama'

const BANDS = ['#111111', '#7a4a21', '#d5382c', '#f08a24', '#f5d63a', '#3f9e52', '#3568c4', '#8b52b8', '#8a8f96', '#ffffff']
/** The real colour code: two digits and a multiplier. */
const bands = (ohm: number) => (ohm >= 10 ? [Math.floor(ohm / 10), ohm % 10].map((n) => BANDS[n]).concat(BANDS[0]) : [BANDS[ohm], BANDS[0], '#c9a24b'])
interface Wire { points: THREE.Vector3[]; share: (I: ReturnType<typeof solveCircuit>) => number }

export const circuitScene: SceneMaker<Circuit> = (d, data) => {
  const { layout } = data, v = (x: number, z: number) => vec(x, 0.45, z)
  d.mesh(new THREE.BoxGeometry(13, 0.5, 9), mat('#0e5a4c', { roughness: 0.6 }), [0, -0.25, 0])
  for (const x of [-6, 6]) for (const z of [-4, 4]) d.mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 20), mat('#c9a24b', { metalness: 0.8, roughness: 0.3 }), [x, 0.02, z])

  // The path of the wires, and which current each carries.
  const all = (s: { I: number }) => s.I, branch = (n: number) => (s: { currents: number[] }) => s.currents[n]
  let wires: Wire[], sockets: { at: THREE.Vector3; turn: number }[]
  const left = [v(-0.9, 3), v(-5, 3), v(-5, -2.6)], right = (from: THREE.Vector3) => [from, v(5, from.z), v(5, 3), v(0.9, 3)]
  if (layout === 'series') { wires = [{ points: [...left, v(5, -2.6), v(5, 3), v(0.9, 3)], share: all }]; sockets = [{ at: v(-2.3, -2.6), turn: 0 }, { at: v(2.3, -2.6), turn: 0 }] }
  else if (layout === 'parallel') { wires = [{ points: [...left.slice(0, 2), v(-5, -1.2), v(-3, -1.2)], share: all }, { points: [v(-3, -1.2), v(-3, -2.9), v(3, -2.9), v(3, -1.2)], share: branch(0) }, { points: [v(-3, -1.2), v(-3, 0.5), v(3, 0.5), v(3, -1.2)], share: branch(1) }, { points: right(v(3, -1.2)), share: all }]; sockets = [{ at: v(0, -2.9), turn: 0 }, { at: v(0, 0.5), turn: 0 }] }
  else if (layout === 'mixed') { wires = [{ points: [...left.slice(0, 2), v(-5, -1.2), v(-1, -1.2)], share: branch(0) }, { points: [v(-1, -1.2), v(-1, -2.9), v(4, -2.9), v(4, -1.2)], share: branch(1) }, { points: [v(-1, -1.2), v(-1, 0.5), v(4, 0.5), v(4, -1.2)], share: branch(2) }, { points: [v(4, -1.2), v(5.4, -1.2), v(5.4, 3), v(0.9, 3)], share: branch(0) }]; sockets = [{ at: v(-3.1, -1.2), turn: 0 }, { at: v(1.5, -2.9), turn: 0 }, { at: v(1.5, 0.5), turn: 0 }] }
  else { const a = v(-3.6, -1), b = v(0, -3.4), c = v(0, 1.4), e = v(3.6, -1); wires = [{ points: [...left.slice(0, 2), v(-5, -1), a], share: all }, { points: [a, b], share: branch(0) }, { points: [b, e], share: branch(1) }, { points: [a, c], share: branch(2) }, { points: [c, e], share: branch(3) }, { points: right(e), share: all }]; const lean = Math.atan2(2.4, 3.6); sockets = [{ at: a.clone().lerp(b, 0.5), turn: lean }, { at: b.clone().lerp(e, 0.5), turn: -lean }, { at: a.clone().lerp(c, 0.5), turn: -lean }, { at: c.clone().lerp(e, 0.5), turn: lean }] }
  const copper = mat('#d98b52', { metalness: 0.75, roughness: 0.3 })
  for (const w of wires) d.add(pipe(w.points, 0.09, copper))

  // Battery, with its positive end on the left: current runs clockwise from there.
  d.mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.5, 32).rotateZ(Math.PI / 2), mat('#2a323c', { roughness: 0.35 }), [0.15, 0.62, 3])
  d.mesh(new THREE.CylinderGeometry(0.625, 0.625, 0.5, 32).rotateZ(Math.PI / 2), mat(HOT, { metalness: 0.3 }), [-0.62, 0.62, 3])
  d.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 20).rotateZ(Math.PI / 2), mat('#d6dbe1', { metalness: 0.8 }), [-0.95, 0.62, 3])
  d.label(`${data.emf} V${data.r ? `, r = ${data.r} Ω` : ''}`, 0.6, [0, 1.75, 3])
  // Switch in the left wire
  const lever = d.add(new THREE.Group(), [-5, 0.5, 2.2])
  d.mesh(new THREE.BoxGeometry(0.2, 0.12, 1.5).translate(0, 0, -0.7), mat('#d6dbe1', { metalness: 0.8, roughness: 0.25 }), [0, 0, 0], lever)
  d.mesh(new THREE.SphereGeometry(0.17, 16, 12), mat('#e8522e'), [0, 0.1, -1.4], lever)
  lever.rotation.x = 0.7

  const names = { series: ['R₁', 'R₂'], parallel: ['R₁', 'R₂'], mixed: ['R₁', 'R₂', 'R₃'], bridge: ['P', 'Q', 'R', 'S'] }[layout]
  const parts = sockets.map((s, i) => {
    const g = d.add(new THREE.Group(), [s.at.x, s.at.y, s.at.z]); g.rotation.y = s.turn
    const body = mat('#e7d3ae', { roughness: 0.6, emissive: '#ff3b00', emissiveIntensity: 0 })
    d.mesh(new THREE.CapsuleGeometry(0.34, 1.05, 10, 24).rotateZ(Math.PI / 2), body, [0, 0.05, 0], g)
    const rings = [-0.42, -0.14, 0.18].map((x) => { const m = mat('#000'); d.mesh(new THREE.CylinderGeometry(0.352, 0.352, 0.14, 28).rotateZ(Math.PI / 2), m, [x, 0.05, 0], g); return m })
    d.mesh(new THREE.CylinderGeometry(0.352, 0.352, 0.09, 28).rotateZ(Math.PI / 2), mat('#c9a24b', { metalness: 0.6 }), [0.5, 0.05, 0], g)
    const tag = d.label('', 0.58, [s.at.x, s.at.y + 1.05, s.at.z])
    return { rings, tag, body, name: names[i], given: data.fixed[i] !== null }
  })
  let needle: THREE.Object3D | null = null
  if (layout === 'bridge') {
    d.add(pipe([v(0, -3.4), v(0, 1.4)], 0.06, mat('#8a94a0', { metalness: 0.7 })))
    d.mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.35, 40), mat('#f4f6f8'), [0, 0.6, -1])
    needle = d.add(new THREE.Group(), [0, 0.8, -0.6]); d.mesh(new THREE.BoxGeometry(0.06, 0.03, 0.95).translate(0, 0, -0.42), mat('#d5382c'), [0, 0, 0], needle)
    d.label('G', 0.45, [0, 1.35, -1])
  }

  // Moving charges. Each wire has its own, evenly spaced, and they run as fast as its current.
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 12, 8), glow(HOT, 1.2), 160), o = new THREE.Matrix4()
  dots.count = 0; dots.frustumCulled = false; d.add(dots)
  const runs = wires.map((w) => { const lengths = w.points.map((p, i) => (i ? p.distanceTo(w.points[i - 1]) : 0)), total = lengths.reduce((s, x) => s + x, 0); return { ...w, lengths, total, n: Math.max(2, Math.round(total / 0.85)), shift: 0 } })
  const place = (w: (typeof runs)[number], s: number) => { for (let i = 1; i < w.points.length; i++) { if (s <= w.lengths[i]) return w.points[i - 1].clone().lerp(w.points[i], s / w.lengths[i]); s -= w.lengths[i] } return w.points.at(-1)!.clone() }
  let flow: ReturnType<typeof solveCircuit> | null = null, live = 0
  const meter = d.label('', 0.8, [-3, 2.3, 3], { color: HOT, ink: '#17191c' })
  meter.show(false)
  d.look({ target: [0, 0.2, 0], yaw: 0.12, pitch: 0.95, dist: 17.5, span: 9 })

  return {
    preview(move) {
      const R = circuitResistors(data, move)
      parts.forEach((p, i) => { bands(R[i]).forEach((c, k) => p.rings[k].color.set(c)); p.tag.set(`${p.name} = ${R[i]} Ω`); p.body.emissiveIntensity = 0 })
      flow = null; dots.count = 0; meter.show(false); lever.rotation.x = 0.7
      if (needle) needle.rotation.y = 0
    },
    async run(move, verdict) {
      const R = circuitResistors(data, move), s = solveCircuit(data, R)
      play('tap')
      await d.play(0.35, (t) => { lever.rotation.x = 0.7 * (1 - ease(t)) })
      play('gate'); flow = s
      meter.set(data.want === 'balance' ? (verdict.solved ? 'Balanced' : `${Math.abs(s.gap).toFixed(2)} V across G`) : data.want === 'power' ? `${(s.currents[2] ** 2 * R[2]).toFixed(1)} W in R₃` : `${s.I.toFixed(2)} A`)
      meter.show(true)
      await d.play(2.4, (t) => {
        live = Math.min(1, t * 3)
        parts.forEach((p, i) => { p.body.emissiveIntensity = Math.min(1.3, s.currents[i] ** 2 * R[i] / 22) * live })
        if (needle) needle.rotation.y = -Math.max(-0.9, Math.min(0.9, s.gap * 0.9)) * live + Math.sin(t * 40) * 0.05 * (1 - t)
      })
      play(verdict.solved ? 'finish' : 'bad')
      await d.wait(0.5)
    },
    tick(dt) {
      if (!flow) return
      let n = 0
      for (const w of runs) { w.shift = (w.shift + w.share(flow) * dt * 1.05) % (w.total / w.n); for (let i = 0; i < w.n; i++) dots.setMatrixAt(n++, o.makeScale(1, 1, 1).setPosition(place(w, w.shift + i * w.total / w.n))) }
      dots.count = n; dots.instanceMatrix.needsUpdate = true
    },
  }
}
