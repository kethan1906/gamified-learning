import * as THREE from 'three'
import { cross, size, type Flight, type V3 } from '../../../shared/games/mathematics'
import { play } from '../../jeeverse/core/audio'
import { Arrow, BAD, burst, clear, ease, GOOD, glow, HOT, mat, Trail, vec, type SceneMaker } from '../diorama'

/** i to the right, k up, j away from the viewer: a right-handed set. */
const at = (v: V3) => vec(v[0], v[2], -v[1])
const O = vec(0, 0, 0)
const COLORS = ['#ff9d5c', '#7fd4ff', '#c9a7ff']

export const droneScene: SceneMaker<Flight> = (d, data) => {
  const far = Math.max(4, ...(data.target ?? cross(data.a, data.b)).map(Math.abs), ...data.a.map(Math.abs), ...data.b.map(Math.abs)) + 1, grid = new THREE.GridHelper(far * 2, Math.round(far) * 2, '#ffffff', '#ffffff')
  ;(grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.16; d.add(grid)
  ;(['i', 'j', 'k'] as const).forEach((name, n) => { const v: V3 = [0, 0, 0]; v[n] = far; const a = new Arrow(['#ff5c4d', '#5fd07a', '#4da3ff'][n], 0.035, true); a.set(at(v).multiplyScalar(-0.35), at(v)); d.add(a.group); d.label(name, 0.5, at(v).multiplyScalar(1.07).toArray() as [number, number, number], { color: ['#c23a2e', '#2f8f4a', '#2f6fc4'][n] }) })
  const drone = d.add(new THREE.Group()), blades: THREE.Mesh[] = []
  d.mesh(new THREE.SphereGeometry(0.2, 28, 18).scale(1.2, 0.6, 1.2), mat('#f4f6f8', { roughness: 0.25 }), [0, 0, 0], drone); d.mesh(new THREE.SphereGeometry(0.08, 16, 12), glow('#5fc4ff', 2), [0, 0, 0.22], drone)
  for (const x of [-1, 1]) for (const z of [-1, 1]) { d.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8).rotateZ(Math.PI / 2).rotateY(-x * z * Math.PI / 4), mat('#3c4754'), [x * 0.17, 0.02, z * 0.17], drone); d.mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 28).rotateX(Math.PI / 2), mat(HOT), [x * 0.34, 0.07, z * 0.34], drone); blades.push(d.mesh(new THREE.BoxGeometry(0.28, 0.012, 0.035), clear('#ffffff', 0.7), [x * 0.34, 0.08, z * 0.34], drone)) }
  const list = [data.a, data.b, ...(data.c ? [data.c] : [])], given = list.map((v, n) => { const a = new Arrow(COLORS[n], 0.06, true); d.add(a.group); const l = d.label('abc'[n], 0.5, [0, 0, 0], { color: COLORS[n], ink: '#17191c' }); const put = (u: V3) => { a.set(O, at(u)); l.sprite.position.copy(at(u)).multiplyScalar(1 + 0.35 / Math.max(1, size(u))) }; put(v); return { put, a, l } })
  const beacon = d.add(new THREE.Group()), path = new Trail('#ffffff', 0.035, 0.09); d.add(path.mesh)
  if (data.target) { beacon.position.copy(at(data.target)); d.mesh(new THREE.OctahedronGeometry(0.3), glow(HOT, 1), [0, 0, 0], beacon); d.mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 48).rotateX(Math.PI / 2), glow(HOT, 0.8), [0, 0, 0], beacon); const drop = beacon.position; if (Math.abs(drop.y) > 0.1) { d.mesh(new THREE.CylinderGeometry(0.015, 0.015, Math.abs(drop.y), 6), clear(HOT, 0.6), [drop.x, drop.y / 2, drop.z]) } }
  if (data.ask === 'normal') {      // the pad that holds a and b
    const g = new THREE.BufferGeometry(), A = at(data.a), B = at(data.b), corners = [A.clone().add(B), A.clone().sub(B), A.clone().add(B).negate(), B.clone().sub(A)]
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners.flatMap((c) => c.toArray())), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals()
    d.mesh(g, clear('#ffffff', 0.28, { side: THREE.DoubleSide }))
  }
  const steps = COLORS.map((c) => { const a = new Arrow(c, 0.045, true); d.add(a.group); a.group.visible = false; return a }), wish = new Arrow(HOT, 0.06, true); d.add(wish.group); wish.group.visible = false
  const corner = d.add(new THREE.Group())
  d.look({ target: [far * 0.12, far * 0.14, -far * 0.12], yaw: 0.55, pitch: 0.42, dist: far * 2.75, span: far * 1.6 })
  let busy = false

  return {
    preview(t) {
      if (data.ask === 'square') given[1].put([data.b[0], data.b[1], t[0]])
      if (data.ask === 'normal') { const v = t as V3, n = size(v); wish.group.visible = n > 0; if (n) wish.set(O, at(v).multiplyScalar(Math.min(1, far / n))) }
      if (!busy) { drone.position.set(0, 0, 0); steps.forEach((s) => { s.group.visible = false }); corner.clear() }
    },
    async run(t, verdict) {
      busy = true; path.clear(); steps.forEach((s) => { s.group.visible = false }); play('go')
      if (data.ask === 'reach') {
        const pos = vec(0, 0, 0)
        for (const [n, v] of list.entries()) {
          if (!t[n]) continue
          const from = pos.clone(), to = from.clone().add(at(v).multiplyScalar(t[n]))
          await d.play(0.5 + from.distanceTo(to) * 0.13, (k) => { drone.position.lerpVectors(from, to, ease(k)); drone.rotation.z = (from.x - to.x) * 0.05 * Math.sin(k * Math.PI); steps[n].set(from, drone.position.clone()); path.add(drone.position) })
          pos.copy(to); play('drop')
        }
      } else {
        const v: V3 = data.ask === 'normal' ? t as V3 : [data.b[0], data.b[1], t[0]], n = size(v) || 1, to = at(v).multiplyScalar(Math.min(1, far / n) * 0.98), other = at(data.a).normalize().multiplyScalar(0.45), mine = to.clone().normalize().multiplyScalar(0.45)
        await d.play(1.3, (k) => { drone.position.copy(to).multiplyScalar(ease(k)); path.add(drone.position) })
        const right = glow(verdict.solved ? GOOD : BAD, 0.9), c1 = other.clone().add(mine)
        for (const [p, q] of [[other, c1], [mine, c1]]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, p.distanceTo(q), 8), right); rod.position.copy(p).lerp(q, 0.5); rod.quaternion.setFromUnitVectors(vec(0, 1, 0), q.clone().sub(p).normalize()); corner.add(rod) }
      }
      play(verdict.solved ? 'finish' : 'bad'); burst(d, drone.position.clone(), verdict.solved ? GOOD : BAD, 1.6)
      await d.wait(0.8); busy = false
    },
    tick(dt, time) { blades.forEach((b, i) => { b.rotation.y += dt * (i % 2 ? 38 : -38) }); beacon.children.forEach((c, i) => { c.rotation.y = time * (i ? -0.8 : 1.2) }); drone.position.y += Math.sin(time * 3) * 0.0006 },
  }
}
