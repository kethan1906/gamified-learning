import * as THREE from 'three'
import { HILL, hillAt, slopeAt, type Hill } from '../../../shared/games/mathematics'
import { play } from '../../jeeverse/core/audio'
import { BAD, burst, clear, ease, GOOD, glow, HOT, mat, vec, type SceneMaker } from '../diorama'

const SX = 2.1, LOW = -4.2, HIGH = 4.2, DEEP = 3.4
export const slopeScene: SceneMaker<Hill> = (d, data) => {
  const f = (x: number) => hillAt(data.c, x), n = 160, xs = Array.from({ length: n + 1 }, (_, i) => HILL.from + (HILL.to - HILL.from) * i / n).filter((x) => f(x) >= LOW + 0.4 && f(x) <= HIGH)
  const x0 = xs[0], x1 = xs.at(-1)!, shape = new THREE.Shape()
  shape.moveTo(x0 * SX, LOW * SX); for (const x of xs) shape.lineTo(x * SX, f(x) * SX); shape.lineTo(x1 * SX, LOW * SX); shape.lineTo(x0 * SX, LOW * SX); shape.closePath()
  const block = new THREE.ExtrudeGeometry(shape, { depth: DEEP, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -DEEP / 2)
  const side = mat('#7a56b8', { roughness: 0.8 }), body = d.mesh(block, [side, side] as unknown as THREE.Material)
  body.castShadow = true
  // A smooth skin on top, so the curve reads as a hill and not as steps
  const skin = new THREE.PlaneGeometry(1, 1, xs.length - 1, 1), p = skin.attributes.position
  for (let i = 0; i < p.count; i++) { const k = i % xs.length; p.setXYZ(i, xs[k] * SX, f(xs[k]) * SX + 0.015, i < xs.length ? -DEEP / 2 : DEEP / 2) }
  skin.computeVertexNormals()
  d.mesh(skin, new THREE.MeshStandardMaterial({ color: '#8ddf9d', roughness: 0.75, side: THREE.DoubleSide }))
  d.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(xs.map((x) => vec(x * SX, f(x) * SX + 0.03, DEEP / 2))), 200, 0.045, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })))
  // Axes, one unit apart
  const front = DEEP / 2 + 0.6, line = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 })
  d.add(new THREE.Mesh(new THREE.BoxGeometry(6.6 * SX, 0.035, 0.035), line), [0, 0, front]); d.add(new THREE.Mesh(new THREE.BoxGeometry(0.035, (HIGH - LOW) * SX, 0.035), line), [0, (HIGH + LOW) / 2 * SX, front])
  for (let x = -3; x <= 3; x++) { d.add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.3, 0.035), line), [x * SX, 0, front]); if (x) d.label(String(x).replace('-', '−'), 0.6, [x * SX, -0.55, front], { color: 'rgba(0,0,0,0)' }) }
  for (const y of [-4, -2, 2, 4]) d.label(String(y).replace('-', '−'), 0.6, [-0.55, y * SX, front], { color: 'rgba(0,0,0,0)' })

  const board = d.add(new THREE.Group()), skinM = mat('#ff9d5c', { roughness: 0.4 })
  d.mesh(new THREE.BoxGeometry(5, 0.16, 2.2), skinM, [0, 0.08, 0], board); d.mesh(new THREE.BoxGeometry(5, 0.02, 0.18), mat('#ffffff'), [0, 0.17, 0], board)
  const pin = d.mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 10), clear('#ffffff', 0.55)), mark = d.mesh(new THREE.SphereGeometry(0.16, 20, 14), glow(HOT, 0.9)), tag = d.label('', 0.75, [0, 0, 0])
  // The derivative, drawn as dots when the board comes down
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: '#7fd4ff', toneMapped: false }), 120), m = new THREE.Matrix4()
  dots.count = 0; dots.frustumCulled = false; d.add(dots)
  const curve = d.label("blue: f′(x)", 0.55, [0, 0, 0]); curve.show(false)
  const ground = (x: number) => Math.min(HIGH, Math.max(LOW, f(x))) * SX
  const top = Math.max(...xs.map(f)), low = Math.min(...xs.map(f))
  d.look({ target: [0, (top + low) / 2 * SX * 0.5 + 0.6, 0], yaw: 0.2, pitch: 0.16, dist: 27, span: 11 })
  const HOVER = 2.3
  const pose = (x: number, slope: number, up: number) => { board.position.set(x * SX, ground(x) + up, 0); board.rotation.z = Math.atan(slope); mark.position.set(x * SX, ground(x) + 0.05, DEEP / 2 + 0.1); pin.scale.y = up; pin.position.set(x * SX, ground(x) + up / 2, DEEP / 2 + 0.1); pin.visible = up > 0.2 }

  return {
    preview([x, s]) { skinM.color.set('#ff9d5c'); pose(x, s, HOVER); tag.set(`x = ${x}, slope ${s}`.replace(/-/g, '−')); tag.sprite.position.set(x * SX, ground(x) + HOVER + 1.5, 0) },
    async run([x, s], verdict) {
      play('go')
      await d.play(0.7, (t) => pose(x, s, HOVER * (1 - ease(t)) + 0.02))
      const real = slopeAt(data.c, x), off = s - real, touch = Math.abs(off) < 0.25
      play(touch ? 'cork' : 'crash'); skinM.color.set(verdict.solved ? GOOD : touch ? HOT : BAD)
      if (!touch) await d.play(0.8, (t) => { board.rotation.z = Math.atan(s) + Math.sin(t * 26) * 0.06 * (1 - t) })
      const shown = xs.filter((_, i) => i % 2 === 0).filter((v) => Math.abs(slopeAt(data.c, v)) < HIGH)
      curve.show(true)
      await d.play(1.1, (t) => { dots.count = Math.floor(shown.length * t); for (let i = 0; i < dots.count; i++) dots.setMatrixAt(i, m.setPosition(shown[i] * SX, slopeAt(data.c, shown[i]) * SX, front)); dots.instanceMatrix.needsUpdate = true; const last = shown[Math.max(0, dots.count - 1)]; curve.sprite.position.set(last * SX, slopeAt(data.c, last) * SX + 0.7, front) })
      if (verdict.solved) { play('finish'); burst(d, vec(x * SX, ground(x) + 0.3, 0), GOOD, 3) } else play('bad')
      await d.wait(0.5)
    },
  }
}
