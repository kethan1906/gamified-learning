import * as THREE from 'three'
import type { Molecule } from '../../../shared/games/chemistry'
import { play } from '../../jeeverse/core/audio'
import { BAD, burst, clear, GOOD, mat, vec, type SceneMaker } from '../diorama'

const ATOMS: Record<string, [color: string, radius: number]> = { H: ['#f4f6f8', 0.42], C: ['#3b4048', 0.72], N: ['#3f6be0', 0.7], O: ['#e23b3b', 0.68], F: ['#8fe07a', 0.62], S: ['#f2cf3a', 0.88], P: ['#f08a24', 0.9], Cl: ['#4fc06a', 0.8], B: ['#f0a99a', 0.74], Br: ['#a5452c', 0.95], Xe: ['#46b6c4', 1.0] }
/** Where 2 to 6 regions of electrons sit when they are as far apart as they can be. */
const PLACES: Record<number, THREE.Vector3[]> = {
  1: [vec(1, 0, 0)], 2: [vec(1, 0, 0), vec(-1, 0, 0)], 3: [0, 1, 2].map((i) => vec(Math.sin(i * 2.0944), Math.cos(i * 2.0944), 0)),
  4: [vec(0, 1, 0), ...[0, 1, 2].map((i) => vec(Math.cos(i * 2.0944) * 0.9428, -1 / 3, Math.sin(i * 2.0944) * 0.9428))],
  5: [...[0, 1, 2].map((i) => vec(Math.cos(i * 2.0944), 0, Math.sin(i * 2.0944))), vec(0, 1, 0), vec(0, -1, 0)],
  6: [vec(0, 1, 0), vec(0, -1, 0), vec(1, 0, 0), vec(-1, 0, 0), vec(0, 0, 1), vec(0, 0, -1)],
}
/** Lone pairs take the roomiest places; the atoms take the rest and lean away from them a little. */
const arrange = (bonds: number, lone: number) => {
  const total = Math.min(9, bonds + lone), spots = PLACES[total] ?? Array.from({ length: total }, (_, i) => { const y = 1 - 2 * (i + 0.5) / total, a = i * 2.39996; return vec(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y)) })
  const pairs = spots.slice(0, lone), atoms = spots.slice(lone, total).map((p) => { const push = vec(0, 0, 0); for (const q of pairs) { const c = p.dot(q); if (Math.abs(c) < 0.95) push.addScaledVector(q, -0.055 * (total === 4 ? 1 : 0.7)) } return p.clone().add(push).normalize() })
  return { pairs, atoms }
}

export const moleculeScene: SceneMaker<Molecule> = (d, data) => {
  d.plate(4.6, -3.6)
  const model = d.add(new THREE.Group()), [cc, cr] = ATOMS[data.centre], [lc, lr] = ATOMS[data.ligand], shine = { roughness: 0.25, metalness: 0.02 }
  d.mesh(new THREE.SphereGeometry(cr, 48, 32), mat(cc, shine), [0, 0, 0], model); d.label(data.centre, 0.6, [0, 0, 0], { parent: model, color: 'rgba(0,0,0,0)', ink: cc === '#3b4048' || cc === '#3f6be0' ? '#fff' : '#17191c' })
  const length = cr + lr + 0.95, start = arrange(data.bonds, 0).atoms
  const atoms = Array.from({ length: data.bonds }, (_, i) => {
    const g = d.add(new THREE.Group(), [0, 0, 0], model)
    d.mesh(new THREE.SphereGeometry(lr, 40, 28), mat(lc, shine), [0, length, 0], g)
    for (const x of data.order === 2 ? [-0.17, 0.17] : [0]) d.mesh(new THREE.CylinderGeometry(0.12, 0.12, length, 16).translate(x, length / 2, 0), mat('#c4ccd6', { metalness: 0.3 }), [0, 0, 0], g)
    d.label(data.ligand, 0.5, [0, length, 0], { parent: g, color: 'rgba(0,0,0,0)', ink: '#17191c' })
    return { g, dir: start[i].clone(), want: start[i].clone() }
  })
  const lobes = Array.from({ length: 3 }, () => {
    const g = d.add(new THREE.Group(), [0, 0, 0], model), body = clear('#c9a7ff', 0.4, { emissive: '#8b5cf0', emissiveIntensity: 0.35 })
    const lobe = d.mesh(new THREE.SphereGeometry(0.62, 32, 24), body, [0, cr + 0.72, 0], g); lobe.scale.set(0.95, 1.35, 0.95)
    for (const x of [-0.2, 0.2]) d.mesh(new THREE.SphereGeometry(0.1, 14, 10), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.8 }), [x, cr + 0.85, 0], g)
    return { g, dir: vec(0, 1, 0), want: vec(0, 1, 0), size: 0, on: false }
  })
  const up = vec(0, 1, 0), tag = d.label(data.formula, 0.95, [0, 3.7, 0]), angle = d.label('', 0.55, [0, -4.6, 2])
  d.look({ target: [0, -0.1, 0], yaw: 0.5, pitch: 0.2, dist: 15.5, span: 6 })
  let lone = -1, spin = 1

  return {
    preview([n]) {
      if (n === lone) return
      const first = lone < 0
      lone = n; tag.set(data.formula)
      const { pairs, atoms: places } = arrange(data.bonds, n)
      atoms.forEach((a, i) => { a.want.copy(places[i]); if (first) a.dir.copy(places[i]) })
      lobes.forEach((l, i) => { l.on = i < n; if (pairs[i]) l.want.copy(pairs[i]) })
      if (!first) play('drop')
    },
    async run(_move, verdict) {
      spin = 5; play('go')
      await d.play(1.3, (t) => { model.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.08) })
      spin = 1; play(verdict.solved ? 'finish' : 'bad'); burst(d, vec(0, 0, 0), verdict.solved ? GOOD : BAD, 4)
      await d.wait(0.5)
    },
    tick(dt) {
      const k = 1 - Math.exp(-dt * 4)
      for (const a of atoms) { a.dir.lerp(a.want, k).normalize(); a.g.quaternion.setFromUnitVectors(up, a.dir) }
      for (const l of lobes) { l.dir.lerp(l.want, k).normalize(); l.g.quaternion.setFromUnitVectors(up, l.dir); l.size += (Number(l.on) - l.size) * k; l.g.scale.setScalar(Math.max(0.001, l.size)); l.g.visible = l.size > 0.02 }
      model.rotation.y += dt * 0.22 * spin
      let least = 180
      for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) least = Math.min(least, atoms[i].dir.angleTo(atoms[j].dir) * 180 / Math.PI)
      angle.set(`Smallest angle between bonds: about ${Math.round(least)}°`)
    },
  }
}
