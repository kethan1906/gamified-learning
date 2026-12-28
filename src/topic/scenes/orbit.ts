import * as THREE from 'three'
import { EARTH, GM, orbitOf, type Orbit } from '../../../shared/games/physics'
import { play } from '../../jeeverse/core/audio'
import { canvasTexture } from '../../jeeverse/core/textures'
import { fbm } from '../../jeeverse/sim/math'
import { Arrow, BAD, burst, clear, GOOD, glow, HOT, mat, Trail, vec, type SceneMaker } from '../diorama'

const globe = () => canvasTexture(1024, 512, (c) => {
  const im = c.createImageData(1024, 512)
  for (let y = 0; y < 512; y++) for (let x = 0; x < 1024; x++) {
    // Sample noise on a sphere, so the map has no seam.
    const lon = x / 1024 * Math.PI * 2, lat = (y / 512 - 0.5) * Math.PI, u = Math.cos(lat) * Math.cos(lon), v = Math.cos(lat) * Math.sin(lon), w = Math.sin(lat)
    const land = fbm(u * 2.3 + 7 + w * 1.7, v * 2.3 + 3 - w * 2.1, 5), cloud = fbm(u * 3 + 20 + w * 2, v * 3 + w * 2.4, 5), i = (y * 1024 + x) * 4, ice = Math.abs(w) > 0.9 - (land - 0.5) * 0.3
    let rgb = land > 0.5 ? (land > 0.6 ? [150, 128, 88] : [70, 128, 74]) : land > 0.47 ? [52, 130, 160] : [22, 74, 140]
    if (ice) rgb = [235, 242, 247]
    const k = Math.min(1, Math.max(0, (cloud - 0.52) * 5)) * 0.8
    for (let n = 0; n < 3; n++) im.data[i + n] = rgb[n] * (1 - k) + 255 * k
    im.data[i + 3] = 255
  }
  c.putImageData(im, 0, 0)
})

/** One unit is `per` megametres, so that every level fills the same space. */
export const orbitScene: SceneMaker<Orbit> = (d, data) => {
  const reach = Math.max(data.near, data.far ?? data.near * 2.4), per = reach / 9, at = (mm: number) => mm / per
  const stars = new Float32Array(1500 * 3)
  for (let i = 0; i < 1500; i++) { const a = i * 2.39996, y = 1 - 2 * (i + 0.5) / 1500, r = Math.sqrt(1 - y * y); stars.set([Math.cos(a) * r * 160, y * 160, Math.sin(a) * r * 160], i * 3) }
  d.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(stars, 3)), new THREE.PointsMaterial({ color: '#ffffff', size: 0.45, transparent: true, opacity: 0.7, toneMapped: false })))
  const earth = d.mesh(new THREE.SphereGeometry(at(EARTH), 64, 48), new THREE.MeshStandardMaterial({ map: globe(), roughness: 0.75 }))
  earth.rotation.z = 0.41
  const air = d.mesh(new THREE.SphereGeometry(at(EARTH) * 1.045, 48, 32), clear('#7fc4ff', 0.17, { side: THREE.BackSide, emissive: '#4f9fe8', emissiveIntensity: 0.9 }))
  air.castShadow = false

  // The target, dashed. Position angle 0 is the launch point; the satellite sets off towards −z.
  const ellipse = (low: number, high: number, r: number) => { const a = (low + high) / 2, c = a - low, b = Math.sqrt(a * a - c * c), side = Math.abs(r - low) < 1e-6 ? 1 : -1; return (t: number) => vec(at(side * (a * Math.cos(t) - c)), 0, -at(b * Math.sin(t))) }
  if (data.far) {
    const f = ellipse(data.near, data.far, data.near), dashes = 96, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.05, 0.09), new THREE.MeshBasicMaterial({ color: HOT, toneMapped: false }), dashes), o = new THREE.Object3D()
    for (let i = 0; i < dashes; i++) { const p = f(i / dashes * Math.PI * 2), q = f((i + 0.55) / dashes * Math.PI * 2); o.position.copy(p).lerp(q, 0.5); o.scale.set(p.distanceTo(q), 1, 1); o.rotation.y = -Math.atan2(q.z - p.z, q.x - p.x); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }
    d.add(m)
    if (data.far !== data.near) d.label(`${Math.round(data.far)} × 10⁶ m`, 0.62, [-at(data.far), 0.8, 0])
  }
  const craft = d.add(new THREE.Group())
  d.mesh(new THREE.BoxGeometry(0.34, 0.34, 0.5), mat('#e6b84a', { metalness: 0.7, roughness: 0.3 }), [0, 0, 0], craft)
  for (const x of [-0.72, 0.72]) d.mesh(new THREE.BoxGeometry(0.95, 0.03, 0.42), mat('#24508f', { metalness: 0.6, roughness: 0.25 }), [x, 0, 0], craft)
  d.mesh(new THREE.SphereGeometry(0.13, 16, 12), glow('#ffffff', 1), [0, 0.26, 0], craft)
  const arrow = new Arrow('#ffffff', 0.055, true), path = new Trail('#9fe0ff', 0.055, 0.14, 1600), where = d.label('', 0.62, [0, 0, 0])
  d.add(arrow.group); d.add(path.mesh)
  d.look({ target: [0, 0, 0], yaw: 0.5, pitch: 0.95, dist: 27, span: 14, max: 90 })
  let r0 = data.near, idle = true

  return {
    preview([r, v]) {
      r0 = r
      if (!idle) return
      craft.position.set(at(r), 0, 0); craft.rotation.set(0, 0, 0)
      arrow.set(vec(at(r), 0, -0.4), vec(at(r), 0, -0.4 - v * 0.42))
      where.set(`r = ${r.toFixed(1)}, v = ${v} km/s`); where.sprite.position.set(at(r) + 0.4, 1, 0)
    },
    async run([r, v], verdict) {
      idle = false
      path.clear(); arrow.group.visible = false; where.show(false); play('go')
      const o = orbitOf(r, v), period = Number.isFinite(o.period) ? o.period * 3.6 : Math.sqrt((r * 3) ** 3 / GM) * 6.3, seconds = Math.min(9, 5 + Math.log2(period / 6 + 1)), total = Number.isFinite(o.period) ? period * 1.02 : period
      let x = r, y = 0, vx = 0, vy = v, hit = false
      const far = reach * 2.6
      if (o.high > reach * 1.3) d.focus(0, 0, 0, Math.min(80, 27 * Math.min(o.high, far) / reach))
      // Leapfrog steps under gravity: the trail is a simulation, not the formula drawn again.
      const move = (dt: number) => { const a = (k: number) => -GM * k / Math.hypot(x, y) ** 3; vx += a(x) * dt / 2; vy += a(y) * dt / 2; x += vx * dt; y += vy * dt; vx += a(x) * dt / 2; vy += a(y) * dt / 2 }
      await d.play(seconds, (_t, real) => {
        if (hit || Math.hypot(x, y) > far) return
        const n = 160, dt = total * (real / seconds) / n
        for (let i = 0; i < n && !hit; i++) { move(dt); if (i % 12 === 0) path.add(vec(at(x), 0, -at(y))); if (Math.hypot(x, y) < EARTH) hit = true }
        craft.position.set(at(x), 0, -at(y)); craft.rotation.y = Math.atan2(vy, vx)
        if (hit) { play('crash'); burst(d, craft.position.clone(), BAD, 2.4); craft.visible = false }
      })
      if (!hit) { play(verdict.solved ? 'finish' : 'bad'); burst(d, craft.position.clone(), verdict.solved ? GOOD : BAD, 1.8) }
      await d.wait(0.7)
      idle = true; craft.visible = true; arrow.group.visible = true; where.show(true); d.home()
      craft.position.set(at(r0), 0, 0)
    },
    tick(dt) { earth.rotation.y += dt * 0.12 },
  }
}
