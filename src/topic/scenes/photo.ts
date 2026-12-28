import * as THREE from 'three'
import { METALS, type Photo } from '../../../shared/games/modern'
import { play } from '../../jeeverse/core/audio'
import { clear, glow, HOT, mat, pipe, vec, type SceneMaker } from '../diorama'

const COLORS: Record<string, string> = { Caesium: '#e3c55f', Sodium: '#d9dde2', Lithium: '#c9ced6', Magnesium: '#b9c0c9', Zinc: '#9fb0c0', Platinum: '#e6e4dc' }
/** Rough colour of light. Ultraviolet is drawn violet. */
const light = (nm: number) => new THREE.Color().setHSL(nm < 400 ? 0.77 : nm > 700 ? 0 : (0.77 * (700 - nm)) / 300, 1, nm < 400 ? 0.68 : 0.56)
export const photoScene: SceneMaker<Photo> = (d, data) => {
  d.mesh(new THREE.BoxGeometry(13, 0.4, 5.4), mat(d.tone(0.14), { roughness: 0.85 }), [0, -0.2, 0])
  const glass = d.mesh(new THREE.CapsuleGeometry(1.75, 6.2, 20, 48).rotateZ(Math.PI / 2), clear('#d6ecff', 0.13, { roughness: 0.03 }), [0, 2.6, 0]); glass.castShadow = false
  for (const x of [-3, 3]) { d.mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 14), mat('#3c4754'), [x, 0.55, 0]); d.mesh(new THREE.BoxGeometry(0.9, 0.2, 1.6), mat('#2a323c'), [x, 0.1, 0]) }
  const skin = mat('#d9dde2', { metalness: 0.75, roughness: 0.28 }), plate = d.mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 44).rotateZ(Math.PI / 2 - 0.35), skin, [-3, 2.6, 0]); void plate
  const catcher = d.mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.12, 44).rotateZ(Math.PI / 2), mat('#e8b23c', { metalness: 0.8, roughness: 0.25 }), [3.1, 2.6, 0]); void catcher
  d.add(pipe([vec(-3.1, 1.6, 0), vec(-3.1, 0.3, 2.1), vec(-1.1, 0.3, 2.1)], 0.05, mat('#d98b52', { metalness: 0.7 }))); d.add(pipe([vec(3.1, 1.6, 0), vec(3.1, 0.3, 2.1), vec(1.1, 0.3, 2.1)], 0.05, mat('#d98b52', { metalness: 0.7 })))
  d.mesh(new THREE.BoxGeometry(2.2, 1, 0.7), mat('#2a323c'), [0, 0.5, 2.1]); const dial = d.label('', 0.55, [0, 0.55, 2.6], { color: HOT, ink: '#17191c' }), name = d.label('', 0.5, [-3.3, 4.75, 0])
  const lamp = d.add(new THREE.Group(), [-0.4, 6.4, 0]); lamp.rotation.z = -0.75
  d.mesh(new THREE.CylinderGeometry(0.42, 0.72, 1.5, 32), mat('#f4f6f8'), [0, 0, 0], lamp); const bulb = glow('#ff0000', 1.6); d.mesh(new THREE.CircleGeometry(0.62, 32).rotateX(Math.PI / 2), bulb, [0, -0.77, 0], lamp)
  const ray = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), shine = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 4.2, 32, 1, true).translate(0, -2.9, 0), ray); lamp.add(shine)
  const N = 46, waves = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), N), electrons = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 14, 10), glow('#6fd0ff', 1.5), N), m = new THREE.Matrix4(), hidden = new THREE.Matrix4().makeScale(0, 0, 0)
  waves.frustumCulled = electrons.frustumCulled = false; d.add(waves); d.add(electrons)
  const clean = () => { for (let i = 0; i < N; i++) { waves.setMatrixAt(i, hidden); electrons.setMatrixAt(i, hidden) } waves.instanceMatrix.needsUpdate = electrons.instanceMatrix.needsUpdate = true; ray.opacity = 0 }
  d.look({ target: [0, 3, 0], yaw: -0.25, pitch: 0.16, dist: 18, span: 8.5 })
  const wave = (x: number) => (data.ask === 'threshold' || data.ask === 'colour' ? x : data.nm)
  return {
    preview([x]) {
      const metal = data.ask === 'metal' ? METALS[x] : METALS.find((k) => k[1] === data.phi)!
      skin.color.set(COLORS[metal[0]]); name.set(data.ask === 'metal' ? `${metal[0]}?` : metal[0]); dial.set(data.ask === 'stop' ? `${x.toFixed(2)} V` : `${Math.round(wave(x))} nm`)
      const c = light(wave(x)); bulb.color.copy(c); bulb.emissive.copy(c); ray.color.copy(c); (waves.material as THREE.MeshBasicMaterial).color.copy(c); clean()
    },
    async run([x], verdict) {
      play('gate')
      const phi = data.ask === 'metal' ? METALS[x][1] : data.phi, K = 1240 / wave(x) - phi, volts = data.ask === 'stop' ? x : 0, from = vec(-1, 5.8, 0), hit = vec(-2.85, 2.7, 0)
      const reach = K <= 0 ? 0 : volts <= 0 ? 1 : Math.min(1, K / volts), pace = Math.sqrt(Math.max(0.15, K)) * 1.4
      await d.play(4.2, (t) => {
        const s = t * 4.2; ray.opacity = Math.min(0.28, s) * Math.min(1, (4.2 - s) * 2)
        for (let i = 0; i < N; i++) {
          const born = i * 0.07, a = (s - born) / 0.45, side = ((i * 0.618) % 1 - 0.5) * 1.3, high = ((i * 0.382) % 1 - 0.5) * 1.3
          waves.setMatrixAt(i, a > 0 && a < 1 ? m.makeTranslation(from.x + (hit.x - from.x) * a, from.y + (hit.y + high - from.y) * a, side * a) : hidden)
          // Some electrons start deeper in the metal and come out slower.
          const energy = 0.55 + 0.45 * ((i * 0.27) % 1), e = s - born - 0.45, far = Math.min(1, reach * energy / (reach < 1 ? 1 : energy))
          if (K <= 0 || e < 0) { electrons.setMatrixAt(i, hidden); continue }
          const v = pace * Math.sqrt(energy), way = 5.8
          let px: number
          if (reach >= 1) px = v * e * 1.6 / way; else { const top = far, time = 2 * top * way / (v * 1.6); px = e > 2 * time ? -1 : top * (1 - (1 - e / time) ** 2) }
          electrons.setMatrixAt(i, px < 0 || px > 1 ? hidden : m.makeTranslation(-2.75 + px * way, hit.y + high * (1 - px * 0.3), side))
        }
        waves.instanceMatrix.needsUpdate = electrons.instanceMatrix.needsUpdate = true
      })
      clean(); play(verdict.solved ? 'finish' : 'bad'); await d.wait(0.3)
    },
  }
}
