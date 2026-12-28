import * as THREE from 'three'
import { ROWS, vaultGates, vaultOut, type Vault } from '../../../shared/games/modern'
import { play } from '../../jeeverse/core/audio'
import { canvasTexture } from '../../jeeverse/core/textures'
import { BAD, burst, ease, glow, GOOD, HOT, mat, pipe, vec, type SceneMaker } from '../diorama'

const plate = (text: string) => canvasTexture(256, 128, (c) => { c.fillStyle = '#f4f6f8'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#17191c'; c.font = '800 64px "Hanken Grotesk Variable", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 128, 68) })
export const vaultScene: SceneMaker<Vault> = (d, data) => {
  d.mesh(new THREE.BoxGeometry(16, 0.4, 6), mat(d.tone(0.14), { roughness: 0.85 }), [0, -0.2, 0.3])
  d.mesh(new THREE.BoxGeometry(9.2, 6.6, 0.4), mat('#1d2a3c', { roughness: 0.7 }), [-3.2, 3.3, -1.2])
  // The safe
  const metal = mat('#aeb8c4', { metalness: 0.8, roughness: 0.3 }), trim = mat('#c9a24b', { metalness: 0.85, roughness: 0.25 })
  d.mesh(new THREE.BoxGeometry(5, 5.8, 1.6), mat('#59636f', { metalness: 0.6, roughness: 0.4 }), [5, 2.9, -1.4]); d.mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.2, 48).rotateX(Math.PI / 2), glow('#ffdf7a', 0.5), [5, 2.9, -0.62])
  const door = d.add(new THREE.Group(), [7.1, 2.9, -0.4]); d.mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.45, 56).rotateX(Math.PI / 2), metal, [-2.1, 0, 0], door)
  const wheel = d.add(new THREE.Group(), [-2.1, 0, 0.42], door); d.mesh(new THREE.TorusGeometry(0.85, 0.09, 12, 40), trim, [0, 0, 0], wheel); for (let i = 0; i < 3; i++) { const s = d.mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 10), trim, [0, 0, 0], wheel); s.rotation.z = i * Math.PI / 3 }
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; d.mesh(new THREE.SphereGeometry(0.1, 12, 10), trim, [-2.1 + Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0.24], door) }
  // Keys, gates, wires
  const wire = (points: THREE.Vector3[]) => { const m = glow('#3a4656', 0), g = pipe(points, 0.06, m); d.add(g); return (on: number) => { m.color.set(on ? HOT : '#3a4656'); m.emissive.set(on ? HOT : '#000000'); m.emissiveIntensity = on ? 1.1 : 0 } }
  const keyAt = { a: vec(-7.1, data.single ? 4 : 4.7, -0.7), b: vec(-7.1, data.single ? 2.6 : 1.9, -0.7) }
  const key = (at: THREE.Vector3, name: string) => { const g = d.add(new THREE.Group(), [at.x, at.y, at.z + 0.15]); d.mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.24, 32).rotateX(Math.PI / 2), metal, [0, 0, 0], g); const k = d.add(new THREE.Group(), [0, 0, 0.3], g); d.mesh(new THREE.BoxGeometry(0.16, 0.8, 0.12), trim, [0, 0, 0], k); d.label(name, 0.55, [0, 0.95, 0.2], { parent: g }); return k }
  const a = key(keyAt.a, 'A'), b = key(keyAt.b, 'B'), at = data.single ? [vec(-3, 3.3, -0.7)] : [vec(-4, 4.7, -0.7), vec(-4, 1.9, -0.7), vec(-0.6, 3.3, -0.7)]
  const blocks = at.map((p, i) => { const g = d.add(new THREE.Group(), [p.x, p.y, p.z]), m = new THREE.MeshStandardMaterial({ roughness: 0.5 }), given = data.fixed[i] !== null; d.mesh(new THREE.BoxGeometry(1.75, 1, 0.5), mat(given ? '#7d8896' : '#ff6a4d'), [0, 0, 0], g); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), m); f.position.z = 0.26; g.add(f); const lamp = glow('#3a4656', 0); d.mesh(new THREE.SphereGeometry(0.13, 16, 12), lamp, [0.98, 0, 0.1], g); return { g, m, lamp, text: '' } })
  const last = at.at(-1)!, z = -0.8, L = data.single
    ? { a: [wire([keyAt.a, vec(-5, keyAt.a.y, z), vec(-5, 3.6, z), vec(-3.9, 3.6, z)])], b: [wire([keyAt.b, vec(-5, keyAt.b.y, z), vec(-5, 3, z), vec(-3.9, 3, z)])], x: [], y: [], z: [wire([vec(last.x + 0.9, last.y, z), vec(2.6, last.y, z)])] }
    : { a: [wire([keyAt.a, vec(-6, 4.95, z), vec(-4.9, 4.95, z)]), wire([vec(-6.05, 4.85, z), vec(-6.05, 2.2, z), vec(-4.9, 2.2, z)])], b: [wire([keyAt.b, vec(-5.6, 1.65, z), vec(-4.9, 1.65, z)]), wire([vec(-5.6, 1.7, z), vec(-5.6, 4.45, z), vec(-4.9, 4.45, z)])], x: [wire([vec(-3.1, 4.7, z), vec(-2.1, 4.7, z), vec(-2.1, 3.6, z), vec(-1.5, 3.6, z)])], y: [wire([vec(-3.1, 1.9, z), vec(-2.1, 1.9, z), vec(-2.1, 3, z), vec(-1.5, 3, z)])], z: [wire([vec(0.3, last.y, z), vec(2.6, last.y, z)])] }
  const rows = ROWS.map((r, i) => { const g = glow('#3a4656', 0); d.mesh(new THREE.BoxGeometry(0.85, 0.28, 0.3), g, [-5.6 + i * 1.5, 0.35, 0.6]); d.label(r.join(''), 0.4, [-5.6 + i * 1.5, 0.35, 1], { color: 'rgba(0,0,0,0)' }); return g })
  const set = (g: THREE.MeshStandardMaterial, color: string | null) => { g.color.set(color ?? '#3a4656'); g.emissive.set(color ?? '#000000'); g.emissiveIntensity = color ? 1.2 : 0 }
  d.look({ target: [0, 2.9, 0], yaw: 0.14, pitch: 0.12, dist: 21, span: 10 })
  const reset = () => { a.rotation.z = b.rotation.z = 0; Object.values(L).flat().forEach((w) => w(0)); blocks.forEach((k) => set(k.lamp, null)); rows.forEach((r) => set(r, null)); door.rotation.y = 0; wheel.rotation.z = 0 }
  return {
    preview(move) { reset(); vaultGates(data, move).forEach((g, i) => { const k = blocks[i]; if (k.text !== g) { k.m.map?.dispose(); k.m.map = plate(g); k.m.needsUpdate = true; k.text = g } }) },
    async run(move, verdict) {
      reset(); const gates = vaultGates(data, move)
      for (const [i, [p, q]] of ROWS.entries()) {
        const s = vaultOut(data, gates, p, q), was = [a.rotation.z, b.rotation.z], to = [-p * Math.PI / 2, -q * Math.PI / 2]; play('tap')
        await d.play(0.28, (t) => { a.rotation.z = was[0] + (to[0] - was[0]) * ease(t); b.rotation.z = was[1] + (to[1] - was[1]) * ease(t) })
        L.a.forEach((w) => w(p)); L.b.forEach((w) => w(q)); await d.wait(0.18)
        if (!data.single) { L.x.forEach((w) => w(s.x)); L.y.forEach((w) => w(s.y)); set(blocks[0].lamp, s.x ? HOT : null); set(blocks[1].lamp, s.y ? HOT : null); await d.wait(0.18) }
        L.z.forEach((w) => w(s.z)); set(blocks.at(-1)!.lamp, s.z ? HOT : null); const ok = s.z === data.want[i]; set(rows[i], ok ? GOOD : BAD); play(ok ? 'good' : 'bad'); await d.wait(0.34)
      }
      if (verdict.solved) { play('finish'); await d.play(0.7, (t) => { wheel.rotation.z = -ease(t) * 4 }); await d.play(0.9, (t) => { door.rotation.y = ease(t) * 1.7 }); burst(d, vec(5, 2.9, 0), HOT, 2.6) }
      await d.wait(0.4)
    },
  }
}
