import * as THREE from 'three'
import { LANDS, type Area } from '../../../shared/games/space'
import { play } from '../../jeeverse/core/audio'
import { ease, GOOD, HOT, mat, tube, vec, type SceneMaker } from '../diorama'

const WIDE = 10, DEEP = 3.2, TOP = 4.6
export const areaScene: SceneMaker<Area> = (d, data) => {
  const land = LANDS[data.land], end = land.max, sx = WIDE / end, low = (x: number) => (data.land === 'between' ? x * x : 0), high = (x: number) => (data.land === 'between' ? 4 * x : land.y(x)), peak = Math.max(...Array.from({ length: 41 }, (_, i) => high(end * i / 40))), sy = TOP / peak, X = (x: number) => x * sx - WIDE / 2
  d.mesh(new THREE.BoxGeometry(WIDE + 2.4, 0.4, DEEP + 2.6), mat(d.tone(0.13), { roughness: 0.9 }), [0, -0.21, 0])
  const shape = new THREE.Shape(), n = 60; shape.moveTo(X(0), low(0) * sy); for (let i = 0; i <= n; i++) shape.lineTo(X(end * i / n), high(end * i / n) * sy); for (let i = n; i >= 0; i--) shape.lineTo(X(end * i / n), low(end * i / n) * sy)
  const hill = d.mesh(new THREE.ExtrudeGeometry(shape, { depth: DEEP, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#c9b6ee', transparent: true, opacity: 0.2, depthWrite: false, roughness: 0.7 }), [0, 0, -DEEP / 2]); hill.castShadow = false
  for (const z of [-DEEP / 2, DEEP / 2]) { const pts = Array.from({ length: 41 }, (_, i) => vec(X(end * i / 40), high(end * i / 40) * sy + 0.02, z)); d.add(tube(pts, 0.05, mat('#f0e9ff'))); if (data.land === 'between') d.add(tube(Array.from({ length: 41 }, (_, i) => vec(X(end * i / 40), low(end * i / 40) * sy + 0.02, z)), 0.05, mat('#8fd3ff'))) }
  for (let x = 0; x <= end + 1e-6; x++) { d.mesh(new THREE.BoxGeometry(0.04, 0.03, DEEP + 1), mat('#ffffff'), [X(x), 0.01, 0]); d.label(String(x), 0.42, [X(x), 0, DEEP / 2 + 0.85], { color: 'rgba(0,0,0,0)' }) }
  const fence = (x: number, color: string) => { const g = d.add(new THREE.Group(), [X(x), 0, 0]); for (let i = 0; i < 5; i++) d.mesh(new THREE.BoxGeometry(0.1, 1, 0.1).translate(0, 0.5, 0), mat(color), [0, 0, -DEEP / 2 - 0.3 + i * (DEEP + 0.6) / 4], g); for (const y of [0.35, 0.75]) d.mesh(new THREE.BoxGeometry(0.06, 0.08, DEEP + 0.7), mat(color), [0, y, 0], g); return g }
  fence(data.from, '#ffffff'); const right = fence(end / 2, HOT), tag = d.label('', 0.55, [0, 1.6, 0], { color: HOT, ink: '#17191c' }), total = d.label('', 0.75, [0, TOP + 1.2, 0])
  const N = 44, strips = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat('#9a6bff', { roughness: 0.5 }), N), m = new THREE.Matrix4(); strips.castShadow = true; strips.frustumCulled = false; strips.visible = false; d.add(strips)
  d.look({ target: [0, 1.9, 0], yaw: -0.38, pitch: 0.3, dist: 18.5, span: 8.5 })
  return {
    preview([b]) { right.position.x = X(b); tag.set(`x = ${b.toFixed(2)}`); tag.sprite.position.set(X(b), 1.75, DEEP / 2); strips.visible = false; total.set(`needs ${data.area}`) },
    async run([b], verdict) {
      strips.visible = true; (strips.material as THREE.MeshStandardMaterial).color.set('#9a6bff'); play('gate'); let last = -1; const w = (b - data.from) / N
      await d.play(2.6, (t) => {
        let sum = 0; const now = t * N * 1.08
        for (let i = 0; i < N; i++) { const x = data.from + (i + 0.5) * w, k = ease(Math.min(1, Math.max(0, now - i))), h = Math.max(0, high(x) - low(x)); sum += h * w * k; strips.setMatrixAt(i, m.makeScale(Math.max(0.001, w * sx * 0.88), Math.max(0.001, h * sy * k), DEEP * 0.94).setPosition(X(x), low(x) * sy, 0)) }
        strips.instanceMatrix.needsUpdate = true; total.set(`area ${sum.toFixed(1)}`); const s = Math.floor(t * 9); if (s !== last) { last = s; play('tap') }
      })
      total.set(`area ${(land.F(b) - land.F(data.from)).toFixed(2)}`); if (verdict.solved) (strips.material as THREE.MeshStandardMaterial).color.set(GOOD)
      play(verdict.solved ? 'finish' : 'bad'); await d.wait(0.5)
    },
  }
}
