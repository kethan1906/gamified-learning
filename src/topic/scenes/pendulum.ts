import * as THREE from 'three'
import { swingTime, type Swing } from '../../../shared/games/motion'
import { play } from '../../jeeverse/core/audio'
import { canvasTexture } from '../../jeeverse/core/textures'
import { glow, HOT, mat, type SceneMaker } from '../diorama'

const M = 1.5, PIVOT = 6.9        // one metre, and the height of the pivot
export const pendulumScene: SceneMaker<Swing> = (d, data) => {
  const ground = { Earth: '#4c8f5a', Moon: '#a7abb2', 'Unknown planet': '#c06a45', 'Lift on Earth': '#54606e' }[data.place] ?? '#4c8f5a', stone = mat('#cdbfa6', { roughness: 0.9 }), dark = mat('#8d7b62', { roughness: 0.9 })
  d.mesh(new THREE.CylinderGeometry(6.4, 6.8, 0.5, 72), mat(ground, { roughness: 0.95 }), [0, -0.25, 0])
  if (data.place !== 'Earth' && !data.lift) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 3.6 + (i % 4) * 0.7; d.mesh(new THREE.TorusGeometry(0.3 + (i % 3) * 0.14, 0.09, 8, 24).rotateX(Math.PI / 2), mat(ground), [Math.cos(a) * r, 0.02, Math.sin(a) * r]) }
  const tower = d.add(new THREE.Group())
  for (const x of [-2.3, 2.3]) for (const z of [-1.2, 1.2]) { d.mesh(new THREE.BoxGeometry(0.62, 7.4, 0.62), stone, [x, 3.7, z], tower); d.mesh(new THREE.BoxGeometry(0.9, 0.4, 0.9), dark, [x, 0.2, z], tower) }
  d.mesh(new THREE.BoxGeometry(5.6, 0.45, 3.3), dark, [0, 7.4, 0], tower); d.mesh(new THREE.BoxGeometry(5, 3, 2.8), stone, [0, 9.1, 0], tower); d.mesh(new THREE.ConeGeometry(4, 2.2, 4).rotateY(Math.PI / 4), mat('#8c3b34', { roughness: 0.7 }), [0, 11.7, 0], tower)
  const face = canvasTexture(256, 256, (c) => { c.fillStyle = '#fbf7ec'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.fillStyle = '#17191c'; for (let i = 0; i < 12; i++) { c.save(); c.translate(128, 128); c.rotate(i * Math.PI / 6); c.fillRect(-4, -118, 8, i % 3 ? 14 : 28); c.restore() } })
  d.mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.16, 56).rotateX(Math.PI / 2), mat('#c9a24b', { metalness: 0.7, roughness: 0.3 }), [0, 9.1, 1.42], tower)
  const dial = new THREE.Mesh(new THREE.CircleGeometry(1.18, 56), new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 })); dial.position.set(0, 9.1, 1.52); tower.add(dial)
  const hand = (long: number, wide: number) => { const g = d.add(new THREE.Group(), [0, 9.1, 1.56], tower); d.mesh(new THREE.BoxGeometry(wide, long, 0.04).translate(0, long / 2, 0), mat('#17191c'), [0, 0, 0], g); return g }
  const minute = hand(0.95, 0.07), hour = hand(0.62, 0.1); hour.rotation.z = -1.1
  const rig = d.add(new THREE.Group(), [0, PIVOT, 0]), rod = d.mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 12).translate(0, -0.5, 0), mat('#d6dbe1', { metalness: 0.8, roughness: 0.25 }), [0, 0, 0], rig), bob = d.mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.2, 40).rotateX(Math.PI / 2), mat('#e8b23c', { metalness: 0.85, roughness: 0.22 }), [0, -1, 0], rig)
  d.mesh(new THREE.CylinderGeometry(0.12, 0.12, 3, 16).rotateX(Math.PI / 2), mat('#5b6470', { metalness: 0.7 }), [0, PIVOT, 0])
  const lampOn = glow(HOT, 0), lamp = d.mesh(new THREE.SphereGeometry(0.42, 28, 20), lampOn, [3.9, 1.7, 1.5]); d.mesh(new THREE.CylinderGeometry(0.09, 0.14, 1.5, 12), mat('#3c4754'), [3.9, 0.7, 1.5]); lamp.castShadow = false
  const tag = d.label('', 0.55, [0, 0, 0])
  d.label(data.lift ? `lift ${data.lift > 0 ? 'up' : 'down'} ${Math.abs(data.lift)} m/s²` : data.place, 0.5, [-3.9, 0.8, 1.6])
  let L = 1
  const hang = (m: number) => { L = m; const w = Math.min(6.3, m * M); rod.scale.y = w; bob.position.y = -w; tag.set(`${m.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} m`); tag.sprite.position.set(1.2, PIVOT - w, 0.6) }
  d.look({ target: [0, 5, 0], yaw: 0.22, pitch: 0.12, dist: 22, span: 11 })
  let t0 = -1
  return {
    preview([x]) { hang(data.ask === 'gravity' ? data.L : x); rig.rotation.z = 0.3; lampOn.emissiveIntensity = 0; t0 = -1 },
    async run([x], verdict) {
      // Measuring gravity: the lamp flashes with the planet's real swing, the bob with the one your value predicts.
      const T = data.ask === 'gravity' ? swingTime(L, x) : swingTime(L, data.g + data.lift), beats = Math.max(3, Math.min(5, Math.round(7 / data.T)))
      let last = -1
      t0 = d.time; tag.show(false)
      if (data.lift) void d.play(beats * data.T, (t) => { d.root.position.y = Math.sin(t * Math.PI) * data.lift * 0.22 })
      await d.play(beats * data.T, (_t, dt) => {
        const s = d.time - t0; rig.rotation.z = 0.3 * Math.cos(2 * Math.PI * s / T); minute.rotation.z = -s * 0.5; hour.rotation.z = -1.1 - s * 0.05
        const n = Math.floor(s / data.T + 0.001); if (n !== last) { last = n; play('tap'); lampOn.emissiveIntensity = 3.4 }
        lampOn.emissiveIntensity = Math.max(0, lampOn.emissiveIntensity - dt * 9)
      })
      d.root.position.y = 0; tag.show(true); play(verdict.solved ? 'finish' : 'bad')
      await d.wait(0.35)
    },
  }
}
