import * as THREE from 'three'
import { offspring, TRAITS, type Cross, type Look } from '../../../shared/games/biology'
import { play } from '../../jeeverse/core/audio'
import { BAD, burst, clear, ease, GOOD, mat, tube, vec, type Diorama, type SceneMaker, type V } from '../diorama'

const leafShape = () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.22, 0.12, 0.24, 0.42, 0, 0.62); s.bezierCurveTo(-0.24, 0.42, -0.22, 0.12, 0, 0); return new THREE.ShapeGeometry(s, 10) }
/** One plant with the looks its genes give it. */
const grow = (d: Diorama, look: Look, pods: boolean) => {
  const g = new THREE.Group(), stem = mat('#4fae5d', { roughness: 0.7 }), h = 1.9 * look.tall, green = new THREE.MeshStandardMaterial({ color: '#5fc46a', roughness: 0.7, side: THREE.DoubleSide }), leaf = leafShape()
  d.mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.5, 28), mat('#c96f4a', { roughness: 0.85 }), [0, 0.25, 0], g); d.mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 28), mat('#4a3226', { roughness: 1 }), [0, 0.49, 0], g)
  const plant = d.add(new THREE.Group(), [0, 0.5, 0], g), st = tube([vec(0, 0, 0), vec(0.06, h * 0.4, 0.03), vec(-0.03, h, 0)], 0.045, stem); st.castShadow = true; plant.add(st)
  const n = Math.max(3, Math.round(h * 3.4))
  for (let i = 0; i < n; i++) { const m = d.mesh(leaf, green, [0, h * (0.12 + 0.72 * i / n), 0], plant); m.rotation.set(-0.95, i * 2.4, 0, 'YXZ'); m.scale.setScalar(0.62 + 0.25 * (1 - i / n)) }
  if (pods) {
    const pod = d.add(new THREE.Group(), [0, h + 0.18, 0.12], plant); pod.rotation.z = 0.25
    const half = d.mesh(new THREE.CapsuleGeometry(0.2, 0.75, 10, 22).rotateZ(Math.PI / 2), clear('#a8dd8a', 0.38), [0, 0, 0], pod); half.scale.z = 0.8
    const pea = look.round ? new THREE.SphereGeometry(0.17, 24, 18) : new THREE.IcosahedronGeometry(0.17, 3)
    if (!look.round) { const p = pea.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.86 + 0.16 * Math.sin(v.x * 42) * Math.cos(v.y * 38 + v.z * 30); p.setXYZ(i, v.x * k, v.y * k, v.z * k) } pea.computeVertexNormals() }
    for (const x of [-0.34, 0, 0.34]) d.mesh(pea, mat(look.color, { roughness: look.round ? 0.25 : 0.75 }), [x, 0, 0.04], pod)
  } else {
    const flower = d.add(new THREE.Group(), [0, h, 0], plant), petal = new THREE.SphereGeometry(0.17, 18, 12)
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, m = d.mesh(petal, mat(look.color, { roughness: 0.5 }), [Math.cos(a) * 0.17, 0.08, Math.sin(a) * 0.17], flower); m.scale.set(1, 0.55, 1) }
    d.mesh(new THREE.SphereGeometry(0.09, 16, 12), mat('#ffd23f'), [0, 0.16, 0], flower)
  }
  return { g, plant }
}

export const geneScene: SceneMaker<Cross> = (d, data) => {
  const trait = TRAITS[data.trait], pods = data.trait === 'seeds', G = 1.75
  d.mesh(new THREE.BoxGeometry(8.6, 0.5, 8.2), mat('#6d4d38', { roughness: 0.95 }), [0, -0.25, 0.9]); d.mesh(new THREE.BoxGeometry(9.2, 0.42, 8.8), mat(d.tone(0.2), { roughness: 0.8 }), [0, -0.32, 0.9])
  d.mesh(new THREE.BoxGeometry(6.4, 0.6, 1.7), mat('#8a6f58', { roughness: 0.9 }), [0, 0.1, -4.4])
  const parents = [-1.8, 1.8].map((x) => ({ group: d.add(new THREE.Group(), [x, 0.4, -4.4]), tag: d.label('?', 0.62, [x, 3.6, -4.4]), genes: '' }))
  d.label('×', 0.8, [0, 1.9, -4.4], { color: 'rgba(0,0,0,0)' })
  const spots: V[] = Array.from({ length: 16 }, (_, i) => [((i % 4) - 1.5) * G, 0, (Math.floor(i / 4) - 1.5) * G + 1])
  const pots = spots.map((at) => d.mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.5, 28), mat('#c96f4a', { roughness: 0.85 }), [at[0], 0.25, at[2]]))
  let kids: { g: THREE.Group; tag: ReturnType<typeof d.label> }[] = []
  const wipe = () => { kids.forEach((k) => { k.g.removeFromParent(); k.tag.sprite.removeFromParent() }); kids = []; pots.forEach((p) => { p.visible = true }) }
  d.look({ target: [0, 0.9, -0.6], yaw: 0.35, pitch: 0.5, dist: 16.5, span: 7.5 })

  return {
    preview(move) {
      let changed = false
      parents.forEach((p, i) => { const genes = trait.parents[move[i]] ?? ''; if (genes === p.genes) return; changed = true; p.genes = genes; p.group.clear(); if (genes) p.group.add(grow(d, trait.looks[trait.look(genes)], pods).g); p.tag.set(genes || '?') })
      if (changed) wipe()
    },
    async run([p, q], verdict) {
      wipe(); play('go')
      const genes = offspring(trait.parents[p], trait.parents[q])
      for (const [i, g] of genes.entries()) {
        const { g: group, plant } = grow(d, trait.looks[trait.look(g)], pods), at = spots[i]
        pots[i].visible = false; d.add(group, at); plant.scale.setScalar(0.001)
        const tag = d.label(g, 0.36, [at[0], 0.25, at[2] + 0.5]); kids.push({ g: group, tag })
        void d.wait(i * 0.07).then(() => { play('drop'); return d.play(0.8, (t) => { const s = ease(t) * (1 + Math.sin(t * Math.PI) * 0.18); plant.scale.set(s, s, s) }) })
      }
      await d.wait(16 * 0.07 + 1)
      play(verdict.solved ? 'finish' : 'bad'); burst(d, vec(0, 1.6, 1), verdict.solved ? GOOD : BAD, 4)
      await d.wait(0.5)
    },
  }
}
