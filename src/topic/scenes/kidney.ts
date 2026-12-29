import * as THREE from 'three'
import { kidneyTasks, SEGMENTS, type Kidney } from '../../../shared/games/life'
import { play } from '../../jeeverse/core/audio'
import { BAD, burst, clear, glow, GOOD, HOT, mat, tube, vec, type SceneMaker } from '../diorama'

const COLORS = ['#ff6f7d', '#ffa45c', '#ffd35c', '#8fd06a', '#5cc4c0', '#7a9cff']
export const kidneyScene: SceneMaker<Kidney> = (d, data) => {
  const coil = (cx: number, cy: number, turns: number, w: number, from: THREE.Vector3, to: THREE.Vector3) => { const p = [from]; for (let i = 1; i < turns * 8; i++) { const t = i / (turns * 8), a = t * turns * Math.PI * 2; p.push(vec(cx + (t - 0.5) * w + Math.sin(a) * 0.5, cy + Math.cos(a) * 0.62, Math.sin(a * 0.5) * 0.7)) } p.push(to); return p }
  const ways = [
    [vec(-7.4, 3.6, 0), vec(-6.4, 3.6, 0.2), vec(-5.4, 3.5, 0)],
    coil(-3.2, 3.3, 3, 2.6, vec(-5.3, 3.5, 0), vec(-1.1, 2.4, 0)),
    [vec(-1.1, 2.4, 0), vec(-0.95, 0, 0), vec(-0.9, -2.6, 0), vec(-0.45, -3.9, 0)],
    [vec(-0.45, -3.9, 0), vec(0.4, -3.9, 0), vec(0.75, -2.6, 0), vec(0.8, 0, 0), vec(0.9, 2.4, 0)],
    coil(2.9, 3.4, 2, 2, vec(0.9, 2.4, 0), vec(4.9, 2.9, 0)),
    [vec(4.9, 2.9, 0), vec(5.2, 1, 0), vec(5.2, -2, 0), vec(5.2, -4.6, 0)],
  ]
  // The medulla gets saltier towards the bottom.
  const salt = d.mesh(new THREE.BoxGeometry(15, 5.4, 0.2), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), [-0.6, -2.4, -1.6]), pos = salt.geometry.getAttribute('position'), tint = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) new THREE.Color(pos.getY(i) > 0 ? d.tone(0.12) : '#c66a7f').toArray(tint, i * 3); salt.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  d.mesh(new THREE.BoxGeometry(15, 4.8, 0.2), mat(d.tone(0.16), { roughness: 0.9 }), [-0.6, 2.7, -1.6]); d.label('cortex', 0.45, [-7, 0.8, -1.4], { color: 'rgba(0,0,0,0)' }); d.label('medulla, saltier below', 0.45, [-5.6, -0.4, -1.4], { color: 'rgba(0,0,0,0)' })
  const numbers = [[-6.4, 5.4, 0.8], [-3.2, 4.9, 0.8], [-2, -1.3, 0.8], [1.9, -1.3, 0.8], [2.9, 4.8, 0.8], [6.3, -1.2, 0.8]] as const
  const parts = ways.map((w, i) => {
    const g = d.add(new THREE.Group()); g.userData.tap = i
    if (i) { const pipe = tube(w, i === 5 ? 0.42 : i === 2 || i === 3 ? 0.24 : 0.32, clear(COLORS[i], 0.72)); pipe.castShadow = true; g.add(pipe) } else {
      const knot = Array.from({ length: 40 }, (_, k) => { const a = k * 1.7, y = 1 - 2 * (k + 0.5) / 40, s = Math.sqrt(1 - y * y); return vec(-6.4 + Math.cos(a) * s * 0.95, 3.6 + y * 0.95, Math.sin(a) * s * 0.95) }); const k = tube(knot, 0.15, mat('#e2384d', { roughness: 0.4 })); k.castShadow = true; g.add(k)
      d.mesh(new THREE.SphereGeometry(1.42, 36, 26), clear('#ffb3bb', 0.26), [-6.4, 3.6, 0], g); g.add(tube([vec(-9, 4.8, 0), vec(-7.7, 4.5, 0), vec(-6.9, 4.1, 0)], 0.26, mat('#e2384d'))); g.add(tube([vec(-6.9, 3.1, 0), vec(-7.8, 2.6, 0), vec(-9, 2.4, 0)], 0.18, mat('#c22c42')))
    }
    return { g, tag: d.label(String(i + 1), 0.62, [...numbers[i]], { color: HOT, ink: '#17191c' }) }
  })
  const curves = ways.map((w) => new THREE.CatmullRomCurve3(w)), drop = d.mesh(new THREE.SphereGeometry(0.3, 24, 18), glow('#ffffff', 0.9), [-9, 4.8, 0]); drop.visible = false; drop.castShadow = false
  const names = (on: boolean) => parts.forEach((p, i) => p.tag.set(on ? `${i + 1}. ${SEGMENTS[i][0]}` : String(i + 1)))
  names(false); d.look({ target: [-0.8, 0.4, 0], yaw: 0.05, pitch: 0.06, dist: 24, span: 10 })
  return {
    preview() { drop.visible = false },
    tap(o) { const i = o.userData.tap as number; play('tap'); const s = parts[i].tag.sprite, w = s.scale.clone(); void d.play(0.3, (t) => s.scale.copy(w).multiplyScalar(1 + Math.sin(t * Math.PI) * 0.3)); return i },
    async run(move) {
      drop.visible = true; const tasks = kidneyTasks(data); play('gate')
      for (let i = 0; i < 6; i++) {
        await d.play(i === 0 ? 0.5 : 0.75, (t) => drop.position.copy(curves[i].getPoint(t)))
        for (const [k, t] of tasks.entries()) if (move[k] === i) { const ok = t[1] === i; play(ok ? 'good' : 'bad'); burst(d, curves[i].getPoint(0.5), ok ? GOOD : BAD, 1.5); await d.wait(0.3) }
      }
      drop.visible = false; await d.wait(0.3)
    },
    reveal(_move, verdict) { if (verdict.lines.length) names(true) },
  }
}
