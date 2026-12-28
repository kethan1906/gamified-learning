import * as THREE from 'three'
import { doseLeft, type Dose } from '../../../shared/games/reactions'
import { play } from '../../jeeverse/core/audio'
import { clear, glow, HOT, mat, type SceneMaker } from '../diorama'

const TALL = 5.4, N = 260
export const doseScene: SceneMaker<Dose> = (d, data) => {
  const most = data.twice ? data.start * 1.5 : data.start, high = (mg: number) => TALL * mg / most
  d.plate(7, 0)
  const tube = d.mesh(new THREE.CylinderGeometry(1.7, 1.7, TALL + 0.5, 56, 1, true), clear('#dff3ff', 0.16, { side: THREE.DoubleSide, roughness: 0.02 }), [-2.6, TALL / 2 + 0.4, 0]); tube.castShadow = false
  for (const y of [0.12, TALL + 0.7]) d.mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.24, 56), mat('#c9d3dd', { metalness: 0.6, roughness: 0.3 }), [-2.6, y, 0])
  const fluid = d.mesh(new THREE.CylinderGeometry(1.62, 1.62, 1, 48).translate(0, 0.5, 0), clear('#47c9a2', 0.32), [-2.6, 0.24, 0])
  d.mesh(new THREE.TorusGeometry(1.76, 0.06, 10, 60).rotateX(Math.PI / 2), glow(HOT, 1), [-2.6, 0.24 + high(data.target), 0]); d.label(`${data.target} mg`, 0.5, [-5.2, 0.24 + high(data.target), 0], { color: HOT, ink: '#17191c' })
  const bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.13, 1), mat('#ff8a5c', { roughness: 0.35 }), N), m = new THREE.Matrix4(); bits.frustumCulled = false; bits.castShadow = true; d.add(bits)
  const seeds = Array.from({ length: N }, (_, i) => ({ a: i * 2.39996, r: 1.42 * Math.sqrt((i * 0.6180339) % 1), y: (i * 0.7548776) % 1, die: ((i * 0.5698402) % 1) }))
  // A bar for each stretch of time, drawn as the clock passes it
  const B = 13, bars = Array.from({ length: B }, (_, i) => d.mesh(new THREE.BoxGeometry(0.34, 1, 0.5).translate(0, 0.5, 0), mat('#7fc4ff'), [0.9 + i * 0.42, 0.02, 0.4])), clock = d.label('', 0.62, [3.4, 6.3, 0.4]), have = d.label('', 0.52, [-2.6, TALL + 1.7, 0])
  d.mesh(new THREE.BoxGeometry(5.8, 0.05, 0.05), glow(HOT, 0.9), [3.4, 0.02 + high(data.target) * 0.9, 0.4])
  let span = 10
  const show = (t: number, half: number) => {
    const mg = doseLeft(data, t, half), share = mg / most; fluid.scale.y = Math.max(0.01, high(mg)); have.set(`${mg.toFixed(mg < 10 ? 1 : 0)} mg`)
    seeds.forEach((s, i) => { const live = s.die < share; bits.setMatrixAt(i, live ? m.makeTranslation(-2.6 + Math.cos(s.a + d.time * 0.2) * s.r, 0.4 + s.y * Math.max(0.1, high(mg) - 0.2), Math.sin(s.a + d.time * 0.2) * s.r) : m.makeScale(0, 0, 0)) }); bits.instanceMatrix.needsUpdate = true
  }
  d.look({ target: [0.2, 3.2, 0], yaw: 0.18, pitch: 0.16, dist: 18.5, span: 9 })
  return {
    preview([x]) { const half = data.ask === 'half' ? x : data.half; span = data.ask === 'half' ? data.after : x; show(0, half); bars.forEach((b) => { b.visible = false }); clock.set(data.ask === 'half' ? `test at ${data.after} h` : `${x.toFixed(2)} h`) },
    async run([x], verdict) {
      const half = data.ask === 'half' ? x : data.half; play('gate'); let last = -1
      await d.play(3.4, (t) => {
        const h = t * span; show(h, half); clock.set(`${h.toFixed(1)} h`)
        const n = Math.floor(t * (B - 0.001)); if (n !== last) { last = n; const b = bars[n]; b.visible = true; b.scale.y = Math.max(0.02, high(doseLeft(data, n / (B - 1) * span, half)) * 0.9); if (n % 3 === 0) play('tap') }
      })
      play(verdict.solved ? 'finish' : 'bad'); await d.wait(0.4)
    },
  }
}
