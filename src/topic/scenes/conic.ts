import * as THREE from 'three'
import type { Conic } from '../../../shared/games/space'
import { play } from '../../jeeverse/core/audio'
import { clear, ease, glow, HOT, mat, tube, type SceneMaker } from '../diorama'

const H = 5, X0 = 0.9, Y0 = -2.6          // height of each half, and the point the blade turns about
export const conicScene: SceneMaker<Conic> = (d, data) => {
  d.stage.renderer.localClippingEnabled = true
  const slope = Math.tan(data.half * Math.PI / 180), keep = new THREE.Plane(), away = new THREE.Plane(), wide = H * slope
  const halfCone = (sign: 1 | -1, clip: THREE.Plane, parent: THREE.Object3D) => {
    const skin = new THREE.MeshStandardMaterial({ color: sign > 0 ? '#f7a34f' : '#ff7d5c', roughness: 0.45, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, clippingPlanes: [clip] })
    const c = d.mesh(new THREE.CylinderGeometry(sign > 0 ? wide : 0.001, sign > 0 ? 0.001 : wide, H, 96, 1, true), skin, [0, sign * H / 2, 0], parent); c.castShadow = false
    d.mesh(new THREE.TorusGeometry(wide, 0.05, 10, 96).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, clippingPlanes: [clip] }), [0, sign * H, 0], parent)
  }
  const stay = d.add(new THREE.Group()), go = d.add(new THREE.Group())
  for (const s of [1, -1] as const) { halfCone(s, keep, stay); halfCone(s, away, go) }
  d.plate(Math.max(5.5, wide + 1), -H - 0.15); d.mesh(new THREE.CylinderGeometry(0.03, 0.03, H * 2 + 1.6, 8), clear('#ffffff', 0.35), [0, 0, 0])
  const blade = d.add(new THREE.Group(), [X0, Y0, 0]); const sheet = d.mesh(new THREE.BoxGeometry(12, 0.03, 9), clear('#bfe4ff', 0.24, { roughness: 0.05 }), [0, 0, 0], blade); sheet.castShadow = false
  for (const z of [-4.5, 4.5]) d.mesh(new THREE.BoxGeometry(12, 0.07, 0.07), mat('#dfeaf5', { metalness: 0.6 }), [0, 0, z], blade)
  const curve = d.add(new THREE.Group()), line = glow(HOT, 1.1), tag = d.label('', 0.62, [0, H + 1.5, 0], { color: HOT, ink: '#17191c' })
  /** One formula gives both halves: a negative radius lies on the upper one. */
  const cut = (deg: number) => {
    const b = deg * Math.PI / 180, s = Math.sin(b), c = Math.cos(b), n = new THREE.Vector3(-s, c, 0), k = -(n.x * X0 + n.y * Y0)
    blade.rotation.z = b; keep.set(n.clone().negate(), -k); away.set(n, k)
    curve.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() }); curve.clear()
    const runs: THREE.Vector3[][] = [[]], steps = 360
    for (let i = 0; i <= steps; i++) { const f = i / steps * Math.PI * 2, r = (X0 * s - Y0 * c) / (Math.cos(f) * s + c / slope), y = -r / slope, ok = Number.isFinite(r) && Math.abs(y) <= H; const at = runs.at(-1)!, p = new THREE.Vector3(r * Math.cos(f), y, r * Math.sin(f)); if (ok && (!at.length || at.at(-1)!.distanceTo(p) < 1.6)) at.push(p); else { if (at.length) runs.push([]); if (ok) runs.at(-1)!.push(p) } }
    for (const r of runs) if (r.length > 3) curve.add(tube(r.filter((_, i) => i % 3 === 0 || i === r.length - 1), 0.075, line))
  }
  d.look({ target: [0, -0.4, 0], yaw: 0.55, pitch: 0.24, dist: 25, span: 10 })
  return {
    preview([x]) { cut(x); curve.visible = false; go.position.set(0, 0, 0); go.visible = true; sheet.visible = true; blade.position.set(X0, Y0, 0); tag.set(`${x.toFixed(1)}°`) },
    async run([x], verdict) {
      cut(x); play('gate'); const b = x * Math.PI / 180, dir = new THREE.Vector3(Math.cos(b), Math.sin(b), 0)
      await d.play(0.9, (t) => { blade.position.set(X0, Y0, 0).addScaledVector(dir, -9 * (1 - ease(t))) })
      curve.visible = true; play('good'); await d.wait(0.35)
      const n = new THREE.Vector3(-Math.sin(b), Math.cos(b), 0), k = away.constant
      await d.play(1.3, (t) => { go.position.copy(n).multiplyScalar(ease(t) * 3.4); away.constant = k - ease(t) * 3.4 })
      tag.set(verdict.headline.replace('You cut a', 'A').replace(', as ordered', '')); play(verdict.solved ? 'finish' : 'bad'); await d.wait(0.6)
    },
  }
}
