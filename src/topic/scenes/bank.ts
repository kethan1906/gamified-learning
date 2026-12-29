import * as THREE from 'three'
import type { Bank } from '../../../shared/games/motion'
import { play } from '../../jeeverse/core/audio'
import { Arrow, BAD, burst, GOOD, HOT, mat, vec, type SceneMaker } from '../diorama'

const R = 5.6, W = 1.25
export const bankScene: SceneMaker<Bank> = (d, data) => {
  const road = d.mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: data.mu ? '#39424e' : '#bfe4f7', roughness: data.mu ? 0.85 : 0.12, metalness: data.mu ? 0 : 0.15, side: THREE.DoubleSide })), wall = d.mesh(new THREE.BufferGeometry(), mat(d.tone(0.3), { side: THREE.DoubleSide }))
  const line = d.mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: data.mu ? '#ffffff' : '#2b6f9b', transparent: true, opacity: 0.8 }))
  d.plate(8.6, -0.05)
  for (const [x, z, s] of [[0, 0, 1.2], [1.6, 0.8, 0.8], [-1.3, 1.1, 0.9], [0.5, -1.7, 0.75], [-1.7, -0.8, 0.6]]) { d.mesh(new THREE.ConeGeometry(0.6 * s, 1.9 * s, 12), mat(data.mu ? '#3f9e6a' : '#e8f4fb', { roughness: 0.9 }), [x, 1.2 * s, z]); d.mesh(new THREE.CylinderGeometry(0.12 * s, 0.12 * s, 0.5, 8), mat('#7a5236'), [x, 0.2, z]) }
  const car = d.add(new THREE.Group()), body = d.add(new THREE.Group(), [0, 0, 0], car), paint = mat('#ff5a3c', { metalness: 0.4, roughness: 0.25 }), tyre = mat('#15181c')
  d.mesh(new THREE.BoxGeometry(0.62, 0.22, 1.35), paint, [0, 0.27, 0], body); d.mesh(new THREE.BoxGeometry(0.5, 0.2, 0.62), mat('#1d2733', { roughness: 0.15 }), [0, 0.47, -0.08], body); d.mesh(new THREE.BoxGeometry(0.62, 0.05, 0.16), paint, [0, 0.5, -0.66], body)
  for (const x of [-0.31, 0.31]) for (const z of [-0.42, 0.42]) d.mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 20).rotateZ(Math.PI / 2), tyre, [x, 0.16, z], body)
  const push = new Arrow('#7fc4ff', 0.05, true), weight = new Arrow(HOT, 0.05, true); d.add(push.group); d.add(weight.group)
  const tag = d.label('', 0.6, [0, 3.2, 0], { color: HOT, ink: '#17191c' })
  let tilt = 0
  const place = (phi: number, off: number, lift = 0) => {
    const r = R + off, y = 0.12 + W * Math.sin(tilt) + off * Math.tan(tilt) * Math.cos(tilt) + lift
    car.position.set(Math.cos(phi) * (R + off * Math.cos(tilt)), y, -Math.sin(phi) * (R + off * Math.cos(tilt))); car.rotation.set(0, phi + Math.PI, 0); body.rotation.z = -tilt
    const c = car.position.clone().add(vec(0, 0.35, 0)), inward = vec(-Math.cos(phi), 0, Math.sin(phi))
    push.set(c, c.clone().addScaledVector(inward, Math.sin(tilt) * 1.7).add(vec(0, Math.cos(tilt) * 1.7, 0))); weight.set(c, c.clone().add(vec(0, -1.1, 0)))
    return r
  }
  const build = (deg: number) => {
    tilt = deg * Math.PI / 180
    const c = Math.cos(tilt) * W, s = Math.sin(tilt) * W, ring = (a: THREE.Vector2, b: THREE.Vector2) => new THREE.LatheGeometry([a, b], 120)
    for (const m of [road, wall, line]) m.geometry.dispose()
    road.geometry = ring(new THREE.Vector2(R - c, 0.1), new THREE.Vector2(R + c, 0.1 + 2 * s)); wall.geometry = ring(new THREE.Vector2(R + c, 0.1 + 2 * s), new THREE.Vector2(R + c + 0.12, 0)); line.geometry = ring(new THREE.Vector2(R - 0.03, 0.115 + s), new THREE.Vector2(R + 0.03, 0.125 + s))
  }
  d.look({ target: [0, 0.8, 0], yaw: 0.4, pitch: 0.5, dist: 19, span: 9 })
  return {
    preview([a, v]) { build(a); place(-1.1, 0); tag.set(`${a.toFixed(1)}°, ${v.toFixed(1)} m/s`) },
    async run([, v], verdict) {
      play('gate')
      const up = verdict.headline.includes('up'), hold = verdict.solved || verdict.headline.includes('holds'), slip = hold ? 0 : up ? 1 : -1, spin = Math.min(3.4, Math.max(1.4, v / data.r * 7))
      let phi = -1.1, off = 0
      await d.play(hold ? 5.2 / spin * 1.5 : 7 / spin, (t, dt) => { phi += spin * dt; if (slip) off = slip * Math.max(0, t - 0.25) ** 2 * 2.2; place(phi, Math.max(-W, Math.min(W, off))) })
      if (slip > 0) { play('bad'); const from = car.position.clone(), out = vec(Math.cos(phi), 0, -Math.sin(phi)), along = vec(-Math.sin(phi), 0, -Math.cos(phi)); await d.play(0.8, (t, dt) => { car.position.copy(from).addScaledVector(out, t * 2).addScaledVector(along, t * 2.4).add(vec(0, 1.4 * t - 3.6 * t * t * Math.max(0.4, from.y), 0)); body.rotation.z -= dt * 3 }) } else play(verdict.solved ? 'finish' : 'bad')
      burst(d, car.position, verdict.solved ? GOOD : BAD, 1.8)
      await d.wait(0.5)
    },
  }
}
