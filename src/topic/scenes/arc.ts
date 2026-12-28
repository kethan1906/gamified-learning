import * as THREE from 'three'
import { arcAt, type Arc } from '../../../shared/games/physics'
import { RAD } from '../../../shared/games/types'
import { play } from '../../jeeverse/core/audio'
import { Arrow, BAD, burst, clear, GOOD, HOT, mat, Trail, vec, type SceneMaker } from '../diorama'

/** Metres. The launcher's muzzle is the origin, and x runs towards the target. */
export const arcScene: SceneMaker<Arc> = (d, data) => {
  const ground = Math.min(0, data.y) - 1.5, end = data.x + 14, mid = data.x / 2, wide = 22, deep = 5
  const floor = (x0: number, x1: number, top: number, color: string) => d.mesh(new THREE.BoxGeometry(x1 - x0, deep, wide), mat(color, { roughness: 0.9 }), [(x0 + x1) / 2, top - deep / 2, 0])
  floor(data.y < 0 ? 4 : -9, end, ground, '#5c9a6a')
  if (data.y < 0) d.mesh(new THREE.BoxGeometry(13, -ground + deep - 1.5, wide), mat('#8a6f58', { roughness: 0.95 }), [-2.5, (-1.5 + ground - deep) / 2, 0])
  const rnd = (i: number) => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s) }
  for (let i = 0; i < 34; i++) {
    const x = 6 + rnd(i) * (end - 9), z = (rnd(i + 50) > 0.5 ? 1 : -1) * (5.5 + rnd(i + 90) * 4.6), h = 1.6 + rnd(i + 130) * 2.4
    if (Math.abs(x - data.x) < 5 || (data.wall && Math.abs(x - data.wall.x) < 2.5)) continue
    d.mesh(new THREE.CylinderGeometry(0.16, 0.22, h * 0.4, 7), mat('#6b4c36'), [x, ground + h * 0.2, z])
    for (let k = 0; k < 2; k++) d.mesh(new THREE.ConeGeometry(h * (0.42 - k * 0.12), h * 0.62, 9), mat(['#2f7a50', '#3a8c5b', '#27694a'][i % 3], { roughness: 0.9 }), [x, ground + h * (0.6 + k * 0.33), z])
  }
  // Distance posts, every 10 m.
  for (let x = 10; x < end - 3; x += 10) { d.mesh(new THREE.BoxGeometry(0.35, 1.4, 0.35), mat(HOT), [x, ground + 0.7, 4.4]); d.label(`${x} m`, 1.7, [x, ground + 2.5, 4.4]) }
  d.mesh(new THREE.PlaneGeometry(end - 5, 0.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 }), [(end + 5) / 2, ground + 0.03, 4.4])

  // Launcher
  d.mesh(new THREE.CylinderGeometry(2, 2.4, 0.7, 32), mat('#2a323c'), [0, -1.15, 0])
  for (const z of [-0.95, 0.95]) d.mesh(new THREE.BoxGeometry(0.9, 1.6, 0.3), mat('#3c4754'), [0, -0.5, z])
  const barrel = d.add(new THREE.Group())
  const steel = mat('#e8522e', { metalness: 0.35, roughness: 0.3 })
  d.mesh(new THREE.CylinderGeometry(0.72, 0.92, 4.4, 28).rotateZ(-Math.PI / 2), steel, [0.7, 0, 0], barrel)
  d.mesh(new THREE.TorusGeometry(0.76, 0.16, 12, 32).rotateY(Math.PI / 2), mat('#2a323c', { metalness: 0.5 }), [2.9, 0, 0], barrel)
  const arrow = new Arrow(HOT, 0.16, true)
  d.add(arrow.group)
  const angle = d.label('', 1.9, [0, 5, 0])

  // Target: a pad on level ground, or on top of a building or in the valley
  if (data.y > 0) { d.mesh(new THREE.BoxGeometry(8, data.y + 1.2, 9), mat('#c7ccd4', { roughness: 0.7 }), [data.x, (data.y - 1.8) / 2 - 0.02, 0]); for (let f = 0; f < Math.floor(data.y / 3); f++) for (const z of [-3, 0, 3]) d.mesh(new THREE.BoxGeometry(0.1, 1.3, 1.5), mat('#2f6f9e', { roughness: 0.15, metalness: 0.4 }), [data.x - 4, 0.6 + f * 3, z]) }
  const top = data.y > 0 ? data.y - 0.6 : data.y < 0 ? ground : ground
  ;[3.3, 2.4, 1.4, 0.6].forEach((r, i) => d.mesh(new THREE.CylinderGeometry(r, r, 0.14 + i * 0.07, 48), mat(i % 2 ? '#ffffff' : '#e23b3b'), [data.x, top + 0.07, 0]))
  const flag = d.mesh(new THREE.ConeGeometry(0.7, 1.4, 4).rotateX(Math.PI), mat(HOT), [data.x, top + 4, 0])
  if (data.wall) {
    const { x, h } = data.wall, rows = Math.round((h - ground) / 1.5)
    for (let i = 0; i < rows; i++) for (let k = 0; k < 6; k++) d.mesh(new THREE.BoxGeometry(1.3, 1.42, 1.9), mat(['#b9694a', '#a85c40', '#c37553'][(i * 5 + k) % 3], { roughness: 0.9 }), [x, ground + 0.75 + i * (h - ground) / rows, -5 + k * 2 + (i % 2 ? 0.5 : 0)])
    d.label(`${h} m`, 1.7, [x, h + 1.8, 0])
  }
  const ball = d.mesh(new THREE.SphereGeometry(0.75, 28, 20), mat('#1d2228', { metalness: 0.7, roughness: 0.25 }), [0, 0, 0]), path = new Trail(HOT, 0.2, 0.9), missPole = d.mesh(new THREE.BoxGeometry(0.16, 1, 0.16), clear(BAD, 0.8), [data.x, 0, 0])
  d.add(path.mesh); missPole.visible = false; ball.visible = false
  d.look({ target: [mid, Math.max(3, data.y * 0.4 + 4), 0], yaw: -0.22, pitch: 0.2, dist: data.x * 1.02 + 26, span: data.x * 0.62 + 10 })

  return {
    preview([v, a]) {
      barrel.rotation.z = a * RAD
      const dir = vec(Math.cos(a * RAD), Math.sin(a * RAD), 0)
      arrow.set(dir.clone().multiplyScalar(3.4), dir.clone().multiplyScalar(3.4 + v * 0.2))
      angle.set(`${a}°, ${v} m/s`); angle.sprite.position.copy(dir).multiplyScalar(5.6 + v * 0.2).add(vec(0, 1.4, 0))
    },
    async run([v, a], verdict) {
      path.clear(); missPole.visible = false; ball.visible = true; arrow.group.visible = false
      const vx = v * Math.cos(a * RAD), blocked = data.wall && arcAt(v, a, data.wall.x) <= data.wall.h && arcAt(v, a, data.wall.x) > ground ? data.wall.x - 1.4 : Infinity
      // Where the flight ends: the wall, the roof, or the ground.
      let stop = 0
      const surface = (x: number) => (data.y > 0 && Math.abs(x - data.x) < 4 ? top + 0.8 : data.y < 0 && x < 4 ? -1.2 : ground + 0.8)
      for (let x = 0.5; x < data.x * 2.4; x += 0.05) { stop = x; if (x >= blocked || (arcAt(v, a, x) < surface(x) && x > 3) || (data.y > 0 && x > data.x - 4.7 && x < data.x + 4 && arcAt(v, a, x) < data.y - 0.7)) break }
      play('cork')
      burst(d, vec(Math.cos(a * RAD) * 3.4, Math.sin(a * RAD) * 3.4, 0), '#ffffff', 2)
      const time = stop / vx
      if (stop > data.x + 12) d.focus(stop / 2, 4, 0, stop * 1.1 + 26)
      await d.play(Math.max(1.2, time * 0.85), (t) => { const x = stop * t; ball.position.set(x, arcAt(v, a, x), 0); ball.rotation.z -= 0.15; path.add(ball.position) })
      play(verdict.solved ? 'finish' : 'crash')
      burst(d, ball.position.clone(), verdict.solved ? GOOD : BAD, 5)
      const y = arcAt(v, a, data.x), miss = Math.abs(y - data.y)
      if (!verdict.solved && miss < 40) { missPole.visible = true; missPole.scale.y = miss; missPole.position.set(data.x, (y + data.y) / 2, 0) }
      await d.wait(0.6)
      arrow.group.visible = true
      d.home()
    },
    tick(_dt, t) { flag.position.y = top + 4 + Math.sin(t * 2.5) * 0.4; flag.rotation.y = t },
  }
}
