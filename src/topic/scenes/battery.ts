import * as THREE from 'three'
import { PLATES, type Battery } from '../../../shared/games/reactions'
import { play } from '../../jeeverse/core/audio'
import { clear, glow, HOT, mat, pipe, tube, vec, type SceneMaker } from '../diorama'

const METAL = ['#c9ced6', '#dfe4ea', '#9fb0c0', '#7b7f86', '#b8b29c', '#d9824a', '#f1f3f6'], WATER = ['#d5ecf5', '#d5ecf5', '#cfe6f2', '#a9d8a4', '#79cf95', '#3f8fe0', '#dfe7ee']
export const batteryScene: SceneMaker<Battery> = (d, data) => {
  d.mesh(new THREE.BoxGeometry(13, 0.4, 6), mat('#8a6a4c', { roughness: 0.75 }), [0, -0.2, 0])
  const side = (x: number) => {
    const water = clear('#ffffff', 0.62, { roughness: 0.05 }), metal = mat('#ffffff', { metalness: 0.75, roughness: 0.3 })
    const jar = d.mesh(new THREE.CylinderGeometry(1.75, 1.75, 3.4, 48, 1, true), clear('#e6f4ff', 0.2, { side: THREE.DoubleSide, roughness: 0.02 }), [x, 1.7, 0]); jar.castShadow = false
    d.mesh(new THREE.TorusGeometry(1.75, 0.05, 10, 56).rotateX(Math.PI / 2), clear('#ffffff', 0.6), [x, 3.4, 0]); d.mesh(new THREE.CylinderGeometry(1.68, 1.68, 2.5, 48), water, [x, 1.27, 0])
    const plate = d.mesh(new THREE.BoxGeometry(0.9, 3.5, 0.2), metal, [x - Math.sign(x) * -0.5, 2.3, 0])
    return { water, metal, plate, tag: d.label('', 0.55, [x + Math.sign(x) * 0.6, 4.75, 0]), ions: Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, r = 0.4 + (i % 5) * 0.24; return { s: d.mesh(new THREE.SphereGeometry(0.1, 12, 10), metal, [x + Math.cos(a) * r, 0.4 + (i * 0.37) % 1 * 1.9, Math.sin(a) * r]), a, r } }) }
  }
  const L = side(-3), R = side(3), copper = mat('#d98b52', { metalness: 0.7, roughness: 0.3 })
  const bridge = tube([vec(-2, 0.9, 0.7), vec(-2, 3.2, 0.7), vec(-1.2, 4.1, 0.7), vec(1.2, 4.1, 0.7), vec(2, 3.2, 0.7), vec(2, 0.9, 0.7)], 0.3, clear('#fff2c9', 0.6)); d.add(bridge); d.label('salt bridge', 0.42, [0, 3.4, 1])
  const path = [vec(-3.5, 4, 0), vec(-3.5, 6.2, 0), vec(-0.95, 6.2, 0), vec(0.95, 6.2, 0), vec(3.5, 6.2, 0), vec(3.5, 4, 0)]
  d.add(pipe(path.slice(0, 3), 0.06, copper)); d.add(pipe(path.slice(3), 0.06, copper))
  d.mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.9, 40).rotateX(Math.PI / 2), mat('#2a323c'), [0, 6.2, 0]); const fan = d.add(new THREE.Group(), [0, 6.2, 0.62]); d.mesh(new THREE.SphereGeometry(0.2, 18, 14), mat(HOT), [0, 0, 0], fan)
  for (let i = 0; i < 3; i++) { const g = d.add(new THREE.Group(), [0, 0, 0], fan); g.rotation.z = i * Math.PI * 2 / 3; const b = d.mesh(new THREE.BoxGeometry(0.42, 1.15, 0.05), mat('#ff6a4d'), [0, 0.7, 0], g); b.rotation.y = 0.5 }
  const meter = d.label('', 0.62, [0, 7.75, 0], { color: HOT, ink: '#17191c' }), N = 18, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 12, 8), glow('#7fd0ff', 1.6), N), m = new THREE.Matrix4(); dots.frustumCulled = false; dots.visible = false; d.add(dots)
  const long = path.map((p, i) => (i ? p.distanceTo(path[i - 1]) : 0)), total = long.reduce((s, x) => s + x, 0), on = (s: number) => { for (let i = 1; i < path.length; i++) { if (s <= long[i]) return path[i - 1].clone().lerp(path[i], s / long[i]); s -= long[i] } return path.at(-1)!.clone() }
  let speed = 0, shift = 0
  const read = (move: number[]) => { let k = 0; return { a: data.anode ?? move[k++], c: data.cathode ?? move[k], conc: data.nernst ? move[0] : 1 } }
  d.look({ target: [0, 3.7, 0], yaw: 0.16, pitch: 0.14, dist: 20, span: 9 })
  return {
    preview(move) {
      const { a, c, conc } = read(move); speed = 0; dots.visible = false; meter.set(`needs ${data.target.toFixed(data.nernst ? 3 : 2)} V`)
      for (const [s, i, strong] of [[L, a, 1], [R, c, conc]] as const) { s.metal.color.set(METAL[i]); s.water.color.set(WATER[i]); s.water.opacity = 0.3 + 0.35 * Math.min(1, 1 + Math.log10(strong) / 3); s.tag.set(`${PLATES[i][0]} in ${PLATES[i][1]}${data.nernst && s === R ? `, ${Number(conc.toPrecision(3))} M` : ''}`); s.ions.forEach((q, n) => { q.s.visible = n < Math.max(1, 14 * Math.min(1, 1 + Math.log10(strong) / 3)) }); s.plate.scale.set(1, 1, 1) }
    },
    async run(move, verdict) {
      const { a, c, conc } = read(move), volts = PLATES[c][2] - PLATES[a][2] - (data.nernst ? 0.02955 * Math.log10(1 / conc) : 0)
      play('gate'); meter.set(`${volts.toFixed(data.nernst ? 3 : 2)} V`); speed = Math.max(-3, Math.min(3.4, volts * 1.6)); dots.visible = Math.abs(volts) > 0.01
      await d.play(2.8, (t, dt) => {
        fan.rotation.z -= speed * dt * 5
        if (speed > 0) { L.plate.scale.x = 1 - t * 0.35; R.plate.scale.x = 1 + t * 0.35 }
        for (const s of [L, R]) s.ions.forEach((q, i) => { q.s.position.y = 0.3 + ((q.s.position.y - 0.3 + dt * 0.25 * (1 + i % 3)) % 2.1) })
      })
      play(verdict.solved ? 'finish' : 'bad'); await d.wait(0.3); if (!verdict.solved) speed *= 0.3
    },
    tick(dt) { if (!dots.visible) return; shift = (shift + speed * dt * 1.4 + total) % total; for (let i = 0; i < N; i++) dots.setMatrixAt(i, m.makeTranslation(on((shift + i * total / N) % total))); dots.instanceMatrix.needsUpdate = true; fan.rotation.z -= speed * dt * 2 },
  }
}
