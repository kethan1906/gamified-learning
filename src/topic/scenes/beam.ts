import * as THREE from 'three'
import { beamRadius, type Beam } from '../../../shared/games/motion'
import { play } from '../../jeeverse/core/audio'
import { BAD, burst, clear, glow, GOOD, HOT, mat, Trail, vec, type SceneMaker } from '../diorama'

const S = 0.42, REACH = 8.6         // one centimetre, and the size of the field region
export const beamScene: SceneMaker<Beam> = (d, data) => {
  d.mesh(new THREE.BoxGeometry(REACH, REACH * 2, 0.3), mat(d.tone(0.14), { roughness: 0.8 }), [REACH / 2, 0, -0.75])
  d.mesh(new THREE.BoxGeometry(REACH, REACH * 2, 1.3), clear('#bfe0ff', 0.07), [REACH / 2, 0, 0]).castShadow = false
  const steel = mat('#8f9baa', { metalness: 0.7, roughness: 0.35 })
  for (const y of [-1, 1]) d.mesh(new THREE.BoxGeometry(0.3, REACH - 0.25, 1.5), steel, [-0.15, y * (REACH / 2 + 0.12), 0])
  const plate = d.mesh(new THREE.BoxGeometry(0.16, 1, 1.5), glow(HOT, 0.45), [0.08, data.side * data.d * S, 0]); d.label('detector', 0.5, [1.4, data.side * data.d * S + data.side * 0.75, 0.6])
  d.mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 32).rotateZ(Math.PI / 2), mat('#e8522e', { metalness: 0.2 }), [data.B0 ? -7 : -3.4, 0, 0]); d.mesh(new THREE.CylinderGeometry(0.28, 0.5, 0.7, 24).rotateZ(-Math.PI / 2), steel, [data.B0 ? -5.95 : -2.35, 0, 0])
  if (data.B0) { for (const y of [-0.85, 0.85]) d.mesh(new THREE.BoxGeometry(3.6, 0.16, 1.5), mat(y > 0 ? '#ff7a6b' : '#6ba8ff', { metalness: 0.3 }), [-3, y, 0]); d.label('speed selector', 0.46, [-3, 1.6, 0]) }
  // The field: crosses go into the screen, dots come out of it.
  const cross = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#8fc2ff' }), 130), dot = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ color: '#8fc2ff' }), 65), m = new THREE.Matrix4(), turn = new THREE.Matrix4()
  d.add(cross); d.add(dot)
  let n = 0; for (let x = 0; x < 5; x++) for (let y = 0; y < 11; y++) { const at = vec(1 + x * 1.65, -7.4 + y * 1.48, -0.45); dot.setMatrixAt(n, m.makeTranslation(at)); for (const k of [0, 1]) cross.setMatrixAt(n * 2 + k, turn.makeRotationZ(Math.PI / 4 + k * Math.PI / 2).setPosition(at)); n++ }
  dot.count = n; cross.count = n * 2
  const ion = d.mesh(new THREE.SphereGeometry(0.2, 24, 18), glow(data.q > 0 ? '#ff8f6b' : '#6bb6ff', 1.2), [data.B0 ? -5.6 : -2, 0, 0]), sign = d.label(data.q > 0 ? '+' : '−', 0.4, [0, 0.42, 0], { parent: ion, color: 'rgba(0,0,0,0)' }); void sign
  const trail = new Trail(HOT, 0.05, 0.14, 900); d.add(trail.mesh)
  const tag = d.label('', 0.55, [REACH - 1.4, -REACH + 0.8, 0.8], { color: HOT, ink: '#17191c' }), from = data.B0 ? -5.6 : -2
  d.look({ target: [data.B0 ? 0.6 : 2, 0, 0], yaw: -0.32, pitch: 0.14, dist: 26, span: 12 })
  return {
    preview(move) { const B = move.at(-1)!; cross.visible = B > 0; dot.visible = B < 0; tag.set(B ? `${Math.abs(B).toFixed(3)} T ${B > 0 ? 'in' : 'out'}` : 'no field'); ion.position.set(from, 0, 0); ion.visible = true; trail.clear() },
    async run(move, verdict) {
      const B = move.at(-1)!, passes = data.B0 ? Math.abs(move[0] / (data.v * data.B0 * 100) - 1) < 0.05 : true
      play('gate'); trail.clear()
      if (!passes) {      // the two forces do not cancel, so the ion drifts into a plate
        const bend = Math.sign(data.q) * (move[0] < data.v * data.B0! * 100 ? 1 : -1)
        await d.play(1.1, (t) => { const x = from + t * 4.2; ion.position.set(x, x > -4.8 ? bend * Math.min(0.68, ((x + 4.8) / 3) ** 2 * 1.5) : 0, 0); trail.add(ion.position) })
        play('bad'); burst(d, ion.position, BAD, 1.4); await d.wait(0.5); return
      }
      await d.play(Math.abs(from) / 7, (t) => { ion.position.set(from * (1 - t), 0, 0); trail.add(ion.position) })
      const r = beamRadius(data.m, data.q, data.v, B) * S, up = Math.sign(B) * Math.sign(data.q), out = !Number.isFinite(r) || r > REACH, far = out ? (Number.isFinite(r) ? Math.asin(Math.min(1, REACH / r)) : 0) : Math.PI
      const long = far ? r * far : REACH, time = Math.min(2.6, Math.max(0.8, long / 8))
      await d.play(time, (t) => { if (!far) ion.position.set(REACH * t, 0, 0); else { const a = far * t; ion.position.set(Math.sin(a) * r, up * (1 - Math.cos(a)) * r, 0) } if (Math.abs(ion.position.y) < REACH) trail.add(ion.position) })
      play(verdict.solved ? 'finish' : 'bad'); burst(d, ion.position, verdict.solved ? GOOD : BAD, 1.8)
      if (verdict.solved) await d.play(0.5, (t) => plate.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.25))
      await d.wait(0.35)
    },
  }
}
