import * as THREE from 'three'
import { loopSpeed2, type Loop } from '../../../shared/games/motion'
import { play } from '../../jeeverse/core/audio'
import { BAD, burst, GOOD, HOT, mat, tube, vec, type SceneMaker } from '../diorama'

const START = -10, END = 9, SIDE = 1.5       // the loop is a slight corkscrew, so the rails do not cross
export const loopScene: SceneMaker<Loop> = (d, data) => {
  const k = 2.6 / data.R, R = 2.6, steel = mat('#ff6a4d', { metalness: 0.35, roughness: 0.35 }), post = mat(d.tone(0.45)), sleeper = mat('#dfe6ee')
  d.mesh(new THREE.BoxGeometry(24, 0.4, 7), mat(d.tone(0.12), { roughness: 0.9 }), [0, -0.5, 0.6])
  for (let i = 0; i < 9; i++) { const x = -9 + i * 2.3, z = i % 2 ? 3.3 : -2.2; d.mesh(new THREE.ConeGeometry(0.42, 1.2, 10), mat('#3f9e6a', { roughness: 0.8 }), [x, 0.3, z]); d.mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 8), mat('#7a5236'), [x, -0.2, z]) }
  // Path: down the hill, round the loop, and away. `up` is the side the cart rides on.
  let at: THREE.Vector3[] = [], up: THREE.Vector3[] = [], arc: number[] = [], h = 0, firstLoop = 0
  const track = d.add(new THREE.Group()), height = d.label('', 0.62, [START, 2, 0], { color: HOT, ink: '#17191c' })
  const lay = (meters: number) => {
    h = meters; at = []; up = []
    const top = h * k, n = 60
    for (let i = 0; i <= n; i++) { const t = i / n; at.push(vec(START + (0 - START) * t, top * (0.5 + 0.5 * Math.cos(Math.min(1, Math.max(0, (t - 0.08) / 0.8)) * Math.PI)), 0)) }
    firstLoop = at.length
    for (let i = 1; i <= 72; i++) { const a = i / 72 * Math.PI * 2; at.push(vec(Math.sin(a) * R, R - Math.cos(a) * R, SIDE * i / 72)) }
    for (let i = 1; i <= 24; i++) at.push(vec(END * i / 24, 0, SIDE))
    at.forEach((p, i) => { const loop = i >= firstLoop && i < firstLoop + 72; if (loop) up.push(vec(-p.x, R - p.y, 0).normalize()); else { const a = at[Math.max(0, i - 1)], b = at[Math.min(at.length - 1, i + 1)]; up.push(vec(a.y - b.y, b.x - a.x, 0).normalize()) } })
    arc = [0]; at.forEach((p, i) => { if (i) arc.push(arc[i - 1] + p.distanceTo(at[i - 1])) })
    track.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.InstancedMesh) o.geometry.dispose() }); track.clear()
    for (const z of [-0.26, 0.26]) { const rail = tube(at.filter((_, i) => i % 2 === 0 || i === at.length - 1).map((p) => vec(p.x, p.y, p.z + z)), 0.055, steel); rail.castShadow = true; track.add(rail) }
    const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.05, 0.62), sleeper, Math.ceil(at.length / 2)), m = new THREE.Matrix4(), q = new THREE.Quaternion()
    for (let i = 0, n2 = 0; i < at.length; i += 2) { q.setFromUnitVectors(vec(0, 1, 0), up[i]); ties.setMatrixAt(n2++, m.compose(at[i].clone().addScaledVector(up[i], -0.06), q, vec(1, 1, 1))) }
    track.add(ties)
    for (const i of [0, 6, 14, 22, 30]) { const p = at[i]; if (p.y > 0.4) for (const z of [-0.5, 0.5]) d.mesh(new THREE.CylinderGeometry(0.07, 0.09, p.y + 0.3, 10), post, [p.x, p.y / 2 - 0.2, z], track) }
    height.set(`${h.toFixed(1)} m`); height.sprite.position.set(START, top + 1.3, 0)
  }
  d.label(`R = ${data.R} m`, 0.5, [0, R, SIDE / 2])
  const cart = d.add(new THREE.Group()), wheel = mat('#22262c')
  d.mesh(new THREE.BoxGeometry(0.85, 0.34, 0.56), mat('#ffd23f', { metalness: 0.2 }), [0, 0.32, 0], cart); d.mesh(new THREE.BoxGeometry(0.14, 0.34, 0.5), mat('#ffb81f'), [-0.34, 0.6, 0], cart)
  for (const x of [-0.05]) { d.mesh(new THREE.SphereGeometry(0.15, 18, 14), mat('#f0c39a'), [x, 0.78, 0], cart); d.mesh(new THREE.CapsuleGeometry(0.14, 0.12, 6, 12), mat('#3568c4'), [x, 0.55, 0], cart) }
  for (const x of [-0.27, 0.27]) for (const z of [-0.26, 0.26]) d.mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16).rotateX(Math.PI / 2), wheel, [x, 0.13, z], cart)
  const basis = new THREE.Matrix4()
  const seat = (s: number) => {
    let i = 1; while (i < arc.length - 1 && arc[i] < s) i++
    const t = Math.min(1, Math.max(0, (s - arc[i - 1]) / (arc[i] - arc[i - 1]))), p = at[i - 1].clone().lerp(at[i], t), n = up[i - 1].clone().lerp(up[i], t).normalize(), along = at[i].clone().sub(at[i - 1]).normalize()
    n.addScaledVector(along, -n.dot(along)).normalize()
    cart.position.copy(p); cart.quaternion.setFromRotationMatrix(basis.makeBasis(along, n, along.clone().cross(n)))
    return { p, n, along, i }
  }
  d.look({ target: [0, 3.2, 0.4], yaw: 0.28, pitch: 0.16, dist: 24, span: 11 })
  return {
    preview([x]) { lay(x); seat(0.4); d.focus(-0.5, Math.max(3, h * k * 0.42), 0.4, Math.max(21, h * k * 1.75 + 9)) },
    async run([x], verdict) {
      lay(x); play('gate')
      const total = arc.at(-1)!, tempo = 1.25 / Math.sqrt(k)
      let s = 0.4, off: { p: THREE.Vector3; v: THREE.Vector3 } | null = null, done = false, stuck = 0
      while (!done) await d.play(1 / 60, (_t, dt) => {
        if (off) { off.v.y -= 9.8 * k * dt * tempo * tempo; off.p.addScaledVector(off.v, dt); cart.position.copy(off.p); cart.rotation.z -= dt * 3; if (off.p.y < 0.1) { done = true; burst(d, off.p, BAD, 2) } return }
        const { p, n, along, i } = seat(s), round = i >= firstLoop && i < firstLoop + 72, v2 = loopSpeed2(data, h, p.y / k), v = Math.sqrt(Math.max(i < firstLoop ? 3 : 0, v2)) * k * tempo
        if (round && p.y > R && v2 / data.R - 9.8 * (p.y / k / data.R - 1) < -0.02) { off = { p: cart.position.clone().addScaledVector(n, 0.05), v: along.clone().multiplyScalar(v) }; play('bad'); return }
        if (round && v2 <= 0.01 && ++stuck > 4) { off = { p: cart.position.clone(), v: vec(0, 0, 0) }; play('bad'); return }
        s += Math.max(v, 0.15) * dt
        if (s >= total) done = true
      })
      if (!off) { play(verdict.solved ? 'finish' : 'bad'); burst(d, cart.position, verdict.solved ? GOOD : BAD, 2) }
      await d.wait(0.5)
    },
  }
}
