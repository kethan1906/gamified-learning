import * as THREE from 'three'
import { FOCALS, imageAt, type Bench } from '../../../shared/games/physics'
import { play } from '../../jeeverse/core/audio'
import { canvasTexture } from '../../jeeverse/core/textures'
import { Arrow, clear, glow, HOT, mat, vec, type SceneMaker } from '../diorama'

const S = 0.12, TALL = 1.05      // one centimetre; height of the candle from the axis to the tip of the flame
const flame = (blur: number) => canvasTexture(128, 256, (c) => {
  c.filter = `blur(${Math.min(30, blur)}px)`; c.globalAlpha = Math.max(0.25, 1 - blur / 45)
  c.fillStyle = '#f3ead6'; c.fillRect(48, 110, 32, 120)
  const g = c.createRadialGradient(64, 84, 2, 64, 70, 46); g.addColorStop(0, '#fff7c2'); g.addColorStop(0.5, '#ffc23d'); g.addColorStop(1, '#ff6a1a')
  c.fillStyle = g; c.beginPath(); c.moveTo(64, 14); c.bezierCurveTo(100, 66, 92, 108, 64, 110); c.bezierCurveTo(36, 108, 28, 66, 64, 14); c.fill()
})

export const lensScene: SceneMaker<Bench> = (d, data) => {
  const mirror = data.type === 'mirror', away = mirror ? -1 : 1, axis = 2, long = 190 * S
  // Everything hangs on `bench`, which slides so that the set stays in the middle.
  const bench = d.add(new THREE.Group())
  d.mesh(new THREE.BoxGeometry(long + 1, 0.35, 1.5), mat('#2a323c', { metalness: 0.4, roughness: 0.4 }), [long / 2 - 0.5, -0.18, 0], bench)
  d.mesh(new THREE.BoxGeometry(long, 0.05, 0.5), mat('#dfe4ea'), [long / 2 - 0.4, 0.02, 0.48], bench)
  for (let cm = 0; cm <= 180; cm += 10) { d.mesh(new THREE.BoxGeometry(0.03, 0.06, 0.5), mat('#17191c'), [cm * S, 0.03, 0.48], bench); if (cm % 20 === 0) d.label(String(cm), 0.38, [cm * S, -0.1, 1.15], { parent: bench, color: 'rgba(0,0,0,0)' }) }
  const holder = (x = 0) => { const g = d.add(new THREE.Group(), [x, 0, 0], bench); d.mesh(new THREE.BoxGeometry(0.7, 0.28, 1.2), mat('#3c4754'), [0, 0.14, 0], g); return g }
  const candle = holder()
  d.mesh(new THREE.CylinderGeometry(0.08, 0.08, axis - 0.3, 12), mat('#8a94a0', { metalness: 0.7 }), [0, (axis - 0.3) / 2 + 0.2, 0], candle)
  d.mesh(new THREE.CylinderGeometry(0.19, 0.19, TALL * 0.55, 24), mat('#f3ead6'), [0, axis + TALL * 0.275, 0], candle)
  const fire = d.mesh(new THREE.SphereGeometry(0.17, 20, 16), glow('#ffb52e', 2.2), [0, axis + TALL * 0.78, 0], candle)
  fire.scale.set(1, 1.9, 1)

  const glass = holder()
  d.mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 12), mat('#8a94a0', { metalness: 0.7 }), [0, 0.5, 0], glass)
  d.mesh(new THREE.TorusGeometry(1.36, 0.09, 14, 56).rotateY(Math.PI / 2), mat(HOT, { metalness: 0.3 }), [0, axis, 0], glass)
  let bulge: THREE.Mesh
  if (mirror) { bulge = d.mesh(new THREE.SphereGeometry(4.2, 48, 24, 0, Math.PI * 2, 0, 0.325).rotateZ(-Math.PI / 2).translate(-4.2, 0, 0), new THREE.MeshStandardMaterial({ color: '#dfe8f0', metalness: 1, roughness: 0.06, side: THREE.DoubleSide }), [0.22, axis, 0], glass) }
  else { const profile = Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 + i / 24 * Math.PI; return new THREE.Vector2(Math.cos(a) * 1.3, Math.sin(a) * 0.3 * Math.sqrt(Math.abs(Math.cos(a)))) }); bulge = d.mesh(new THREE.LatheGeometry(profile, 56).rotateZ(Math.PI / 2), clear('#bfe6ff', 0.42, { roughness: 0.04 }), [0, axis, 0], glass) }
  const screen = holder(), card = d.mesh(new THREE.BoxGeometry(0.06, 5.6, 3.4), mat('#f8f9fb', { roughness: 0.95 }), [0, axis, 0], screen)
  if (mirror) { card.scale.set(1, 0.62, 1); card.position.y = axis - 2.1 + 0.32 }      // held low, so the light can pass over it
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }))
  picture.rotation.y = -Math.PI / 2 * away; picture.visible = false; screen.add(picture)
  const focus = [1, -1].map((k) => ({ k, m: d.mesh(new THREE.SphereGeometry(0.1, 14, 10), glow(HOT, 0.8), [0, axis, 0], bench), l: d.label('F', 0.42, [0, 0, 0], { parent: bench }) }))
  d.mesh(new THREE.BoxGeometry(long, 0.018, 0.018), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 }), [long / 2, axis, 0], bench)

  const beams = Array.from({ length: 3 }, (_, i) => ['#ff7a6b', '#8fe3a9', '#7fc4ff'][i]).map((color) => { const m = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0.95 }), g = new THREE.Group(); bench.add(g); return { m, g } })
  const image = new Arrow(HOT, 0.05, true); bench.add(image.group); image.group.visible = false
  const measure = d.label('', 0.62, [0, 0, 0], { parent: bench })
  const clean = () => { beams.forEach((b) => { b.g.children.forEach((c) => (c as THREE.Mesh).geometry.dispose()); b.g.clear() }); picture.visible = false; image.group.visible = false }
  d.look({ target: [0, 1.5, 0], yaw: mirror ? 0.5 : -0.52, pitch: 0.2, dist: 17, span: 12 })
  let shown = ''

  const layout = ([u, v, k]: number[]) => {
    const f = data.f ?? FOCALS[k], x0 = Math.min(0, mirror ? (u - v) * S : 0), x1 = Math.max(u, mirror ? u : u + v) * S
    glass.position.x = u * S; screen.position.x = (u + away * v) * S; screen.position.z = 0
    focus.forEach(({ k: side, m, l }) => { const on = !mirror || side < 0; m.visible = on; l.show(on); m.position.x = u * S + side * f * S; l.sprite.position.set(m.position.x, axis - 0.42, 0) })
    if (!mirror) bulge.scale.x = 14 / f + 0.45
    bench.position.x = -(x0 + x1) / 2
    d.focus(0, 1.5, 0, Math.max(11, (x1 - x0) * 1.02 + 4))
    measure.set(`${Math.round(u * 10) / 10} cm to the ${mirror ? 'mirror' : 'lens'}, ${Math.round(v * 10) / 10} cm to the screen`); measure.sprite.position.set((x0 + x1) / 2, axis + 2.5, 0)
  }
  return {
    preview(move) { if (shown === move.join()) return; shown = move.join(); clean(); layout(move) },
    async run(move, verdict) {
      const [u, v, k] = move, f = data.f ?? FOCALS[k], real = imageAt(u, f), tip = TALL * 0.95, X = (cm: number) => cm * S, lensX = X(u)
      clean(); play('tap')
      const at = Number.isFinite(real) ? real : 1e4, m = at / u, reach = verdict.solved ? X(v) : X(Math.max(v, real > 0 && Number.isFinite(real) ? real : 0) + 12)
      // Three rays from the tip of the flame: parallel to the axis, through the centre, and through the near focus if it meets the glass.
      const byFocus = u > f * 1.05 ? -tip * f / (u - f) : -9, heights = [tip, mirror ? 0.2 : 0, Math.abs(byFocus) < 1.25 ? byFocus : -0.95]
      const lines = heights.map((h) => { const slope = (-m * tip - h) / (X(at) || 1); return [vec(0, axis + tip, 0), vec(lensX, axis + h, 0), vec(lensX + away * reach, axis + h + slope * reach, 0)] })
      const segments = lines.map((l, i) => l.slice(1).map((p, n) => { const a = l[n], rod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1, 8).translate(0, 0.5, 0), beams[i].m); rod.position.copy(a); rod.quaternion.setFromUnitVectors(vec(0, 1, 0), p.clone().sub(a).normalize()); rod.scale.y = 0.001; beams[i].g.add(rod); return { rod, long: a.distanceTo(p) } }))
      await d.play(1.8, (t) => { for (const s of segments) { s[0].rod.scale.y = Math.max(0.001, s[0].long * Math.min(1, t * 2)); s[1].rod.scale.y = Math.max(0.001, s[1].long * Math.max(0, t * 2 - 1)) } })
      if (real > 0 && Number.isFinite(real)) {
        image.set(vec(lensX + away * X(real), axis, 0), vec(lensX + away * X(real), axis - m * tip, 0)); image.group.visible = !verdict.solved
        const blur = Math.abs(real - v) / v * 90, size = Math.min(3, m * tip * 1.08) * (v / real)
        picture.material.map?.dispose(); picture.material.map = flame(blur); picture.material.needsUpdate = true
        picture.scale.set(-size / 2 * away, -size, 1); picture.position.set(-0.05 * away, axis - size / 2, 0); picture.visible = blur < 60
      }
      play(verdict.solved ? 'finish' : 'bad')
      await d.wait(0.9)
    },
    tick(_dt, t) { fire.scale.set(1 + Math.sin(t * 13) * 0.05, 1.9 + Math.sin(t * 9) * 0.12, 1) },
  }
}
