import * as THREE from 'three'
import { fieldPath, type Field } from '../../../shared/games/physics'
import { play } from '../../jeeverse/core/audio'
import { Arrow, BAD, burst, clear, GOOD, glow, HOT, mat, Trail, vec, type SceneMaker } from '../diorama'

const S = 10      // one metre is ten units
export const fieldScene: SceneMaker<Field> = (d, data) => {
  const L = data.length * S, gap = data.gap * S, end = L + data.drift * S, mid = (end - 1.6) / 2
  d.mesh(new THREE.BoxGeometry(end + 6, 0.5, 6), mat(d.tone(0.12), { roughness: 0.85 }), [mid, -4.25, 0])
  const red = new THREE.Color('#ff5c4d'), blue = new THREE.Color('#4da3ff'), grey = new THREE.Color('#aeb8c4')
  const plates = [1, -1].map((side) => {
    const m = mat('#aeb8c4', { metalness: 0.55, roughness: 0.3 })
    d.mesh(new THREE.BoxGeometry(L, 0.22, 3), m, [L / 2, side * (gap / 2 + 0.2), 0])
    for (const x of [0.5, L - 0.5]) d.mesh(new THREE.CylinderGeometry(0.09, 0.09, side > 0 ? 4 + gap / 2 : 3.8 - gap / 2, 12), mat('#3c4754'), [x, side > 0 ? (gap / 2 - 4) / 2 : -(gap / 2 + 4) / 2, -1.75])
    const signs = Array.from({ length: 5 }, (_, i) => d.label('+', 0.52, [L * (i + 0.5) / 5, side * (gap / 2 + 0.62), 0.6]))
    return { m, signs, side }
  })
  const arrows = Array.from({ length: 15 }, (_, i) => { const a = new Arrow('#ffffff', 0.045); a.group.userData.at = [L * (0.1 + 0.2 * (i % 5)), (Math.floor(i / 5) - 1) * 1.05]; d.add(a.group); return a })
  // The axis and the source
  for (let x = -2.2; x < end; x += 0.5) d.mesh(new THREE.BoxGeometry(0.24, 0.025, 0.025), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 }), [x, 0, 0])
  d.mesh(new THREE.CylinderGeometry(0.5, 0.62, 1.7, 28).rotateZ(-Math.PI / 2), mat('#2a323c', { metalness: 0.5 }), [-2.6, 0, 0])
  d.mesh(new THREE.CylinderGeometry(0.12, 0.12, 4, 12), mat('#3c4754'), [-2.6, -2, 0])
  const ring = d.mesh(new THREE.TorusGeometry(0.36, 0.09, 16, 48).rotateY(Math.PI / 2), glow(HOT, 0.6), [end + 0.15, data.aim * S, 0])
  d.mesh(new THREE.CylinderGeometry(0.05, 0.05, data.aim * S + 4 - 0.4, 10), mat('#3c4754'), [end + 0.15, (data.aim * S - 0.4 - 4) / 2, 0])
  d.label(data.aim === 0 ? 'on the axis' : `${data.aim > 0 ? '+' : '−'}${Math.abs(data.aim)} m`, 0.5, [end + 0.15, data.aim * S + 0.85, 0])
  const bead = d.mesh(new THREE.SphereGeometry(0.2, 24, 18), glow(data.q > 0 ? '#ff5c4d' : '#4da3ff', 0.7), [-1.6, 0, 0])
  d.label(data.q > 0 ? '+' : '−', 0.36, [0, 0.5, 0], { parent: bead })

  const path = new Trail(HOT, 0.055, 0.13), force = new Arrow('#74e3a8', 0.05, true), volts = d.label('', 0.62, [L / 2, gap / 2 + 1.35, 0])
  d.add(path.mesh); d.add(force.group); force.group.visible = false
  if (data.gravity) { const g = new Arrow('#d9b3ff', 0.06, true); g.set(vec(end + 1.8, 2.6, 0), vec(end + 1.8, 1.3, 0)); d.add(g.group); d.label('g', 0.5, [end + 2.2, 2, 0]) }
  d.look({ target: [mid, -0.3, 0], yaw: -0.5, pitch: 0.2, dist: Math.max(15, end * 1.35 + 5), span: end * 0.6 + 4 })
  const wall = clear('#ffffff', 0.08); d.mesh(new THREE.BoxGeometry(L, gap, 0.04), wall, [L / 2, 0, -1.5])

  return {
    preview([v]) {
      for (const p of plates) { const plus = v * p.side > 0; p.m.color.copy(v === 0 ? grey : plus ? red : blue); p.signs.forEach((s) => { s.show(v !== 0); s.set(plus ? '+' : '−') }) }
      const size = Math.min(1, Math.abs(v) / 5000) * 0.6 + (v ? 0.32 : 0)
      arrows.forEach((a) => { const [x, y] = a.group.userData.at as [number, number]; a.set(vec(x, y + Math.sign(v) * size / 2, 0), vec(x, y - Math.sign(v) * size / 2, 0)) })
      volts.set(`${v < 0 ? '−' : ''}${Math.abs(v)} V`)
    },
    async run([v], verdict) {
      const p = fieldPath(data, v), T = p.t + p.td, slow = 2.6 / T
      path.clear(); play('drop')
      let dead = false
      await d.play(0.5, (t) => bead.position.set(-1.6 + 1.6 * t, 0, 0))
      force.group.visible = true
      await d.play(slow * T, (k) => {
        if (dead) return
        const t = k * T, inside = t < p.t, y = inside ? p.a * t * t / 2 : p.exit + p.up * (t - p.t) - p.g * (t - p.t) ** 2 / 2
        bead.position.set(data.v * t * S, y * S, 0); path.add(bead.position)
        force.set(bead.position, bead.position.clone().add(vec(0, inside ? Math.sign(p.a) * Math.min(1.4, 0.35 + Math.abs(p.a) * 0.05) * Number(Math.abs(p.a) > 0.02) : -p.g * 0.05, 0)))
        if (inside && Math.abs(y) > data.gap / 2) { dead = true; play('crash'); burst(d, bead.position.clone(), BAD, 1.2) }
      })
      force.group.visible = false
      if (!dead) { play(verdict.solved ? 'finish' : 'bad'); burst(d, bead.position.clone(), verdict.solved ? GOOD : BAD, 1.1); if (verdict.solved) await d.play(0.4, (t) => { bead.position.x = end + t * 1.6 }) }
      await d.wait(0.7)
      bead.position.set(-1.6, 0, 0)
    },
    tick(_dt, t) { ring.rotation.x = t * 0.8 },
  }
}
