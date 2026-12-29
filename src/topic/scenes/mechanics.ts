import * as THREE from 'three'
import { bufferX, dimsOf, dockEnd, ringPath, shopError, yardAfter, type Buffer, type Dock, type Ramp, type Ring, type Scales, type Shop, type Yard } from '../../../shared/games/mechanics'
import { play } from '../../jeeverse/core/audio'
import { Arrow, BAD, clear, ease, glow, GOOD, HOT, mat, Trail, vec, type SceneMaker } from '../diorama'
import { ball, box, dark, group, rig, rod, spring, steel, white, wood } from './rig'

export const scalesScene: SceneMaker<Scales> = (d, data) => {
  const colors = ['#ff8f5c', '#5cc8ff', '#ffe066'], names = ['mass M', 'length L', 'time T']; box(d, 15, 0.4, 6, wood(), [0, -0.2, 0])
  const beams = colors.map((c, i) => {
    const x = (i - 1) * 4.8, g = group(d, [x, 0, 0]); rod(d, 0.6, 0.25, dark(), [0, 0.12, 0], g); rod(d, 0.1, 4, steel(), [0, 2, 0], g)
    const beam = group(d, [0, 4, 0], g), pans = [-1, 1].map((s) => { const p = group(d, [s * 1.5, 0, 0], beam); for (const a of [-0.45, 0.45]) { const w = rod(d, 0.02, 1.7, white(), [a / 2, -0.8, 0], p); w.rotation.z = a * 0.55 } rod(d, 0.75, 0.1, steel('#d9b65a'), [0, -1.65, 0], p); return p })
    rod(d, 0.09, 3.2, steel(), [0, 0, 0], beam, 'x'); ball(d, 0.17, mat(c), [0, 0, 0], beam); d.label(names[i], 0.46, [x, 0.5, 2])
    const blocks = pans.map((p) => Array.from({ length: 12 }, (_, k) => { const b = box(d, 0.42, 0.42, 0.42, mat(c, { roughness: 0.35 }), [(k % 2 - 0.5) * 0.48, -1.38 + Math.floor(k / 2) * 0.45, 0], p); b.visible = false; return b }))
    return { beam, pans, blocks, tilt: 0 }
  })
  const show = (n: number, list: THREE.Mesh[], c: string) => list.forEach((b, k) => { b.visible = k < Math.min(12, Math.ceil(Math.abs(n) * 2)); (b.material as THREE.MeshStandardMaterial).color.set(n < 0 ? '#5a6472' : c) })
  const lean = (k: number) => beams.forEach((b) => { b.beam.rotation.z = b.tilt * k; b.pans.forEach((p) => { p.rotation.z = -b.tilt * k }) })
  return rig(d, { view: { target: [0, 2.6, 0], yaw: 0.1, pitch: 0.16, dist: 18, span: 9 }, seconds: 2.2,
    set: (m) => { const got = dimsOf(data, m); beams.forEach((b, i) => { show(data.want[i], b.blocks[0], colors[i]); show(got[i], b.blocks[1], colors[i]); b.tilt = Math.max(-0.4, Math.min(0.4, (data.want[i] - got[i]) * 0.16)) }); lean(0) },
    go: (t) => lean(ease(Math.min(1, t * 1.3)) * (1 + 0.35 * Math.sin(t * 16) * (1 - t))) })
}

export const shopScene: SceneMaker<Shop> = (d, data) => {
  box(d, 13, 0.4, 5, wood(), [0, -0.2, 0]); box(d, 12, 0.3, 1.8, dark(), [0, 0.5, 0]); for (const x of [-5.4, 5.4]) rod(d, 0.35, 2, steel(), [x, 0.5, 0], undefined, 'z')
  const H = 2.4, gauge = group(d, [0, 0, 0]); for (const s of [-1, 1]) box(d, 0.35, 5.6, 0.35, steel('#e8532f'), [s * 1.6, 2.8, 0], gauge)
  const top = box(d, 3.2, 0.14, 1.9, glow(HOT, 0.6), [0, 0, 0], gauge), low = box(d, 3.2, 0.14, 1.9, glow(HOT, 0.6), [0, 0, 0], gauge), band = box(d, 3, 1, 1.7, clear(HOT, 0.18), [0, 0, 0], gauge), tag = d.label('', 0.55, [0, 6.2, 0]), real = shopError(data)
  const parts = Array.from({ length: 10 }, (_, i) => { const e = [0.2, -0.55, 0.97, -0.3, 0.62, -0.97, 0.05, 0.8, -0.75, 0.4][i] * real, g = group(d, [-9 - i * 1.6, 0.66, 0]), h = H * (1 + e / 40); const m = mat('#8fb6d8', { metalness: 0.6, roughness: 0.3 }); rod(d, 0.42, h, m, [0, h / 2, 0], g); return { g, m, e, x: -9 - i * 1.6 } })
  return rig(d, { view: { target: [0, 2.4, 0], yaw: 0.25, pitch: 0.2, dist: 16, span: 9 }, seconds: 5,
    set: ([x]) => { const y = 0.66 + H, w = H * x / 40; top.position.y = y + w + 0.07; low.position.y = y - w - 0.07; band.position.y = y; band.scale.y = Math.max(0.02, 2 * w); tag.set(`band ± ${x.toFixed(1)}%`); parts.forEach((p) => { p.g.position.x = p.x; p.m.color.set('#8fb6d8') }) },
    go: (t, _s, _d, [x]) => parts.forEach((p) => { const at = p.x + t * 34; p.g.position.x = at; p.g.visible = at < 7.5; if (at > -0.2) p.m.color.set(Math.abs(p.e) <= x + 1e-9 ? GOOD : BAD) }) })
}

export const ringScene: SceneMaker<Ring> = (d, data) => {
  const k = 5 / data.r; d.plate(9); d.mesh(new THREE.TorusGeometry(5, 0.09, 12, 120).rotateX(Math.PI / 2), glow(HOT, 0.8), [0, 1.6, 0]); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; rod(d, 0.07, 1.6, white(), [Math.cos(a) * 5, 0.8, Math.sin(a) * 5]) } rod(d, 0.18, 0.4, dark(), [0, 0.2, 0])
  const drone = group(d, [5, 1.6, 0]), rotors: THREE.Object3D[] = []; box(d, 0.7, 0.22, 0.7, mat('#ff7a4d'), undefined, drone); for (const x of [-1, 1]) for (const z of [-1, 1]) { rod(d, 0.05, 0.75, dark(), [x * 0.35, 0.05, z * 0.35], drone, 'x').rotation.y = -Math.atan2(z, x); const r = box(d, 0.62, 0.03, 0.09, white(), [x * 0.62, 0.16, z * 0.62], drone); rotors.push(r) }
  const acc = new Arrow('#ff8a7a', 0.07, true), vel = new Arrow('#7fd0ff', 0.07, true), trail = new Trail('#ffffff', 0.06, 0.22); d.add(acc.group); d.add(vel.group); d.add(trail.mesh); let R = 5
  const at = (a: number) => { const cx = 5 - R; drone.position.set(cx + Math.cos(a) * R, 1.6, -Math.sin(a) * R); drone.rotation.set(0, a, 0.3); const p = drone.position, c = vec(cx, 1.6, 0); acc.set(p, p.clone().lerp(c, Math.min(1, 1.8 / R))); vel.set(p, p.clone().add(vec(-Math.sin(a), 0, -Math.cos(a)).multiplyScalar(2))) }
  return rig(d, { view: { target: [0, 1, 0], yaw: 0.35, pitch: 0.75, dist: 20, span: 10 }, seconds: 5, set: (m) => { R = Math.min(60, ringPath(data, m) * k); trail.clear(); at(0) },
    go: (t) => { at(t * 10.6 / R * 3); if (drone.position.length() < 12) trail.add(drone.position) }, tick: (dt) => rotors.forEach((r) => { r.rotation.y += dt * 40 }) })
}

export const dockScene: SceneMaker<Dock> = (d, data) => {
  for (let i = 0; i < 130; i++) { const a = i * 2.4, r = 14 + (i % 9) * 2; d.mesh(new THREE.SphereGeometry(0.05, 6, 5), glow('#ffffff', 1), [Math.cos(a) * r, (i % 17) * 1.3 - 8, -6 - Math.abs(Math.sin(a)) * r]) }
  const station = group(d, [6.4, 0, 0]); rod(d, 1.5, 3, white(), [1.5, 0, 0], station, 'x'); rod(d, 1.05, 0.6, steel('#e8b23c'), [-0.2, 0, 0], station, 'x'); for (const s of [-1, 1]) { box(d, 1.8, 0.08, 5, mat('#2c5fa8', { metalness: 0.4, roughness: 0.3 }), [2, 0, s * 4.4], station); box(d, 0.12, 0.12, 2, steel(), [2, 0, s * 1.6], station) }
  const pod = group(d); rod(d, 1.1, 2.4, mat('#f2f0ea'), [0, 0, 0], pod, 'x'); d.mesh(new THREE.ConeGeometry(1.1, 1, 36).rotateZ(-Math.PI / 2), mat('#e8532f'), [1.7, 0, 0], pod); box(d, 1.6, 0.9, 2.35, wood(), [-0.1, 0, 0], pod); const flame = d.mesh(new THREE.ConeGeometry(0.4, 2, 24).rotateZ(-Math.PI / 2), glow('#8fd8ff', 2.4), [3.1, 0, 0], pod); flame.castShadow = false
  const tag = d.label('', 0.6, [0, 2.3, 0]), stop = 4
  return rig(d, { view: { target: [1.2, 0, 0], yaw: 0.2, pitch: 0.16, dist: 24, span: 10 }, seconds: 5.4, set: () => { pod.position.x = -8.5; flame.visible = false; tag.set(`${data.v} m/s`); tag.sprite.position.x = -8.5; station.position.x = 6.4 },
    // First it drifts, then it brakes. The scale is chosen so that a perfect burn ends right at the dock.
    go: (t, _s, _dt, m, v) => { const end = dockEnd(data, m), q = Math.max(0, (t - 0.25) / 0.6), b = Math.min(1, q), now = data.v + (end - data.v) * b, unit = (stop + 8.5) / (0.25 * data.v + 0.6 * (data.v + data.to) / 2 + 0.15 * data.to); let x = -8.5 + unit * (Math.min(t, 0.25) * data.v + 0.6 * (data.v * b + (end - data.v) * b * b / 2) + Math.max(0, t - 0.85) * end); const hit = x > stop; if (hit) x = stop; pod.position.x = x; flame.visible = b > 0 && b < 1 && !hit; flame.scale.setScalar(0.8 + Math.sin(t * 190) * 0.15); tag.set(`${now.toFixed(1)} m/s`); tag.sprite.position.x = x; if (hit && !v.solved) station.position.x = 6.4 + Math.min(1.6, now * 0.3) * Math.min(1, (t - 0.5) * 3) } })
}

export const rampScene: SceneMaker<Ramp> = (d, data) => {
  box(d, 15, 0.4, 6, mat(d.tone(0.13), { roughness: 0.9 }), [0, -0.2, 0]); const tilt = group(d, [5.2, 0.1, 0]); box(d, 10.5, 0.3, 3, wood(), [-5.2, 0.15, 0], tilt); for (let i = 0; i < 9; i++) box(d, 0.08, 0.05, 2.8, mat('#8f6136'), [-1 - i * 1.15, 0.32, 0], tilt)
  const post = rod(d, 0.16, 1, steel(), [-5, 0.5, 0]), crate = group(d, [-7.6, 0.3, 0], tilt); box(d, 1.5, 1.5, 1.5, mat('#d9a35f', { roughness: 0.8 }), [0, 0.75, 0], crate); for (const s of [-1, 1]) for (const y of [0.12, 1.38]) box(d, 1.56, 0.2, 0.1, mat('#8f6136'), [0, y, s * 0.74], crate)
  const force = new Arrow(HOT, 0.09, true), fric = new Arrow('#ff8a7a', 0.08, true), pull = new Arrow('#7fd0ff', 0.08, true); for (const a of [force, fric, pull]) d.add(a.group, undefined, tilt); const tag = d.label('', 0.55, [-7, 6.5, 0]); let ang = 0
  const lay = (x: number) => { crate.position.x = x; const w = data.m * 9.8, u = 3.4 / w, y = 1.05; pull.set(vec(x + 0.8, y, 0), vec(x + 0.8 + w * Math.sin(ang) * u, y, 0)); const dir = data.ask === 'up' ? 1 : -1; fric.set(vec(x + dir * 0.8, 0.45, 0), vec(x + dir * (0.8 + data.mu * w * Math.cos(ang) * u), 0.45, 0)) }
  return rig(d, { view: { target: [-0.4, 2.4, 0], yaw: 0.18, pitch: 0.14, dist: 18, span: 9 }, seconds: 2.6, set: ([x]) => { ang = (data.ask === 'angle' ? x : data.angle) * Math.PI / 180; tilt.rotation.z = -ang; const h = Math.sin(ang) * 10; post.scale.y = Math.max(0.1, h); post.position.set(5.2 - Math.cos(ang) * 10, h / 2, 0); lay(data.ask === 'angle' ? -8.5 : -5.5); if (data.ask !== 'angle') { const w = data.m * 9.8; force.set(vec(crate.position.x - 0.85 - x / w * 3.4, 0.9, 0), vec(crate.position.x - 0.85, 0.9, 0)); tag.set(`${x} N`) } else { force.group.visible = false; tag.set(`${x}°`) } },
    go: (t, _s, _dt, [x], v) => { if (data.ask === 'angle') lay(-8.5 + (v.solved ? t * t * 6.6 : x > Math.atan(data.mu) / Math.PI * 180 ? Math.min(7.4, t * t * 16) : Math.sin(t * 40) * 0.02)); else { force.group.visible = false; const low = v.headline.startsWith('Nothing'); lay(-5.5 + (v.solved ? (data.ask === 'up' ? -t * 3 : 0) : data.ask === 'up' ? (low ? 0 : -ease(t) * 4.2) : low ? t * t * 4.6 : -ease(t) * 3.6)) } } })
}

export const bufferScene: SceneMaker<Buffer> = (d, data) => {
  const U = 2.6 / data.x, WALL = 6.4, long = 2.6 * 1.55, face = WALL - long; box(d, 17, 0.4, 5, mat('#6b5a48', { roughness: 0.95 }), [0, -0.2, 0]); for (const z of [-0.8, 0.8]) box(d, 17, 0.14, 0.12, steel(), [0, 0.12, z]); for (let i = 0; i < 15; i++) box(d, 0.35, 0.1, 2.4, wood(), [-7.8 + i * 1.1, 0.03, 0])
  box(d, 0.7, 2.4, 2.6, mat('#e8532f'), [WALL + 0.35, 1.2, 0]); const s = spring(d, 9, 0.45, steel(), group(d, [0, 1, 0])), cap = box(d, 0.16, 1.1, 1.5, dark(), [face, 1, 0]); box(d, 0.08, 0.03, 3.4, glow(HOT, 1), [face + 2.6, 0.2, 0]); d.label('stop here', 0.45, [face + 2.6, 0.5, 2.3])
  const cart = group(d); box(d, 2.2, 1.1, 1.9, mat('#3f7fb5'), [-1.1, 1.05, 0], cart); d.mesh(new THREE.DodecahedronGeometry(0.75), mat('#39332f', { roughness: 0.9 }), [-1.1, 1.75, 0], cart); const wheels = [-1.8, -0.4].flatMap((x) => [-0.8, 0.8].map((z) => rod(d, 0.33, 0.14, dark(), [x, 0.4, z], cart, 'z')))
  const show = (x: number) => { cart.position.x = x; const f = Math.max(face, x); cap.position.x = f + 0.08; s.set(f + 0.16, WALL) }
  return rig(d, { view: { target: [1, 1.4, 0], yaw: 0.2, pitch: 0.18, dist: 17, span: 9 }, seconds: 3, set: () => show(-4.5), go: (t, _s, dt, [k]) => { const end = Math.min(long - 0.35, bufferX(data, k) * U), roll = 0.45; show(t < roll ? -4.5 + (face + 4.5) * t / roll : face + end * Math.sin(Math.min(1, (t - roll) / 0.3) * Math.PI / 2)); if (t < 0.75) wheels.forEach((w) => { w.rotation.z -= dt * 14 }) } })
}

export const yardScene: SceneMaker<Yard> = (d, data) => {
  box(d, 21, 0.4, 5, mat('#6b5a48', { roughness: 0.95 }), [0, -0.2, 0]); for (const z of [-0.8, 0.8]) box(d, 21, 0.14, 0.12, steel(), [0, 0.12, z]); for (let i = 0; i < 19; i++) box(d, 0.35, 0.1, 2.4, wood(), [-10 + i * 1.1, 0.03, 0])
  const wagon = (m: number, c: string) => { const g = group(d), h = 0.6 + m / 45 * 1.5; box(d, 2.6, h, 1.9, mat(c), [0, 0.7 + h / 2, 0], g); for (const x of [-1.55, 1.55]) rod(d, 0.2, 0.5, steel(), [x, 0.95, 0], g, 'x'); for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) rod(d, 0.33, 0.14, dark(), [x, 0.4, z], g, 'z'); return { g, tag: d.label('', 0.55, [0, 1.5 + h, 0], { parent: g }) } }, A = wagon(data.m1, '#e8772e'), B = wagon(data.m2, '#3f8fc5'), hit = 3.6
  return rig(d, { view: { target: [0, 1.4, 0], yaw: 0.12, pitch: 0.2, dist: 24, span: 11 }, seconds: 4.4, set: ([u]) => { A.g.position.x = -7; B.g.position.x = -1; A.tag.set(`${data.m1} t, ${u} m/s`); B.tag.set(`${data.m2} t${data.u2 ? `, ${data.u2} m/s` : ''}`) },
    go: (t, _s, _dt, [u]) => { const [v1, v2] = yardAfter(data, u), top = Math.max(u, v2, 0.1), k = 9 / top, gap = 6 - hit, meet = u > data.u2 ? gap / (k * (u - data.u2)) : 9, a = Math.min(t, meet), b = Math.max(0, t - meet); A.g.position.x = -7 + k * (u * a + v1 * b); B.g.position.x = -1 + k * (data.u2 * a + v2 * b); if (b > 0) { A.tag.set(`${v1.toFixed(1)} m/s`); B.tag.set(`${v2.toFixed(1)} m/s`) } if (b > 0 && b < 0.02) play('drop') } })
}
