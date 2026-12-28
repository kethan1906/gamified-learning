import * as THREE from 'three'
import { STATION_ORDER, STATIONS, type Voyage } from '../../../shared/games/biology'
import { play } from '../../jeeverse/core/audio'
import { BAD, burst, clear, GOOD, HOT, mat, tube, vec, type SceneMaker, type V } from '../diorama'

/** Seen from the front, so the right side of the heart is on the left of the picture. */
const AT: V[] = [[-3.1, 3.6, -0.3], [-2.1, 1.5, 0.2], [-1.7, 0.25, 0.7], [-1.2, -1.3, 1], [-0.7, 2.7, 1.1], [-5.6, 1.6, -0.6], [3.4, 2, -0.9], [1.9, 1.4, -0.5], [1.6, 0.2, 0], [1.2, -1.5, 0.2], [0.75, 3.5, 0.2]]
const RICH = '#ff4d4d', POOR = '#8c3f7a'
const rich = (i: number) => i >= 6

export const heartScene: SceneMaker<Voyage> = (d, data) => {
  const heart = d.add(new THREE.Group()), P = AT.map((v) => vec(...v)), sac = (at: V, scale: V, color: string, opacity: number) => { const m = d.mesh(new THREE.SphereGeometry(1, 48, 32), clear(color, opacity, { side: THREE.DoubleSide, roughness: 0.35 }), at, heart); m.scale.set(...scale); return m }
  // Chambers. The left ventricle has the thick wall.
  sac([-2.1, 1.45, 0.1], [1.25, 1.05, 1.05], '#b7629c', 0.38); sac([1.9, 1.4, -0.45], [1.15, 0.95, 0.95], '#ff6b6b', 0.38)
  sac([-1.15, -1.15, 0.85], [1.35, 1.75, 1.05], '#a3548c', 0.36); sac([1.15, -1.35, 0.1], [1.45, 2.1, 1.35], '#f05252', 0.32); sac([1.15, -1.3, 0.1], [0.85, 1.5, 0.8], '#ff8080', 0.4)
  sac([0.05, -0.6, 0], [2.9, 3.1, 1.75], '#d9445c', 0.13)
  const vessel = (pts: V[], r: number, color: string) => { const m = tube(pts.map((p) => vec(...p)), r, clear(color, 0.5, { roughness: 0.3, depthWrite: true })); heart.add(m); return m }
  vessel([[-3.2, 5.6, -0.4], [-3.1, 3.6, -0.3], [-2.4, 2, 0]], 0.42, '#6f4fa8'); vessel([[-2.6, -4.6, -0.6], [-2.9, -2, -0.6], [-2.5, 0.9, -0.1]], 0.42, '#6f4fa8')      // venae cavae
  vessel([[-0.9, 0.2, 1.2], [-0.7, 2.7, 1.1], [-1.2, 3.6, 0.6], [-3.2, 3.2, 0], [-5, 2.2, -0.5]], 0.4, '#6f4fa8'); vessel([[-0.8, 3.2, 0.9], [1.6, 3.5, 0.4], [4, 3.1, -0.3], [5.4, 2.2, -0.6]], 0.36, '#6f4fa8')      // pulmonary artery
  vessel([[5.2, 1.2, -0.8], [3.4, 2, -0.9], [2.4, 1.6, -0.6]], 0.36, '#ff5c5c'); vessel([[5.2, 0.4, -0.8], [3.4, 0.9, -0.9], [2.5, 1.1, -0.6]], 0.3, '#ff5c5c')      // pulmonary veins
  vessel([[0.8, 0.3, 0.2], [0.75, 3.5, 0.2], [0.2, 4.9, -0.2], [1.6, 5.6, -0.8], [2.9, 4.4, -1.4], [2.9, 0, -2.2], [2.6, -4.6, -1.8]], 0.5, '#ff5c5c')      // aorta
  // Lungs: clusters of alveoli
  for (const s of [-1, 1]) for (let i = 0; i < 34; i++) { const y = 1 - 2 * (i + 0.5) / 34, a = i * 2.4, r = Math.sqrt(1 - y * y); d.mesh(new THREE.SphereGeometry(0.46 + (i % 3) * 0.06, 16, 12), clear('#ffb0b8', 0.5), [s * 6.2 + Math.cos(a) * r * 1.05, 1.5 + y * 2.3, -0.7 + Math.sin(a) * r * 0.9]) }
  // Valves: two leaves each
  const valves = [[-1.7, 0.25, 0.65], [1.6, 0.1, -0.05], [-0.85, 0.85, 1.15], [0.78, 0.95, 0.2]].map((at, i) => { const g = d.add(new THREE.Group(), at as V, heart), leaves = [-1, 1].map((s) => { const pivot = d.add(new THREE.Group(), [s * 0.45, 0, 0], g); d.mesh(new THREE.BoxGeometry(0.45, 0.05, 0.6), mat('#fff0d6', { roughness: 0.5 }), [-s * 0.225, 0, 0], pivot); return { pivot, s } }); return { leaves, outlet: i > 1 } })
  const tags = STATIONS.map(([name], i) => { const [x, y, z] = AT[i]; const off = [[-1.3, 0.4], [-1.9, 0], [-2.1, -0.1], [-2, -0.4], [-0.2, 0.85], [0, 2.9], [0.7, 0.8], [1.3, 0.75], [1.7, -0.2], [1.9, -0.4], [1.4, 0.7]][i]; return d.label(name, 0.55, [x + off[0], y + off[1], z + 0.6]) })
  const shape = new THREE.LatheGeometry([[0, 0.05], [0.12, 0.06], [0.24, 0.12], [0.31, 0.09], [0.34, 0], [0.31, -0.09], [0.24, -0.12], [0.12, -0.06], [0, -0.05]].map(([x, y]) => new THREE.Vector2(x, y)), 28), skin = mat(POOR, { roughness: 0.35, emissive: POOR, emissiveIntensity: 0.55 }), rider = d.mesh(shape, skin, [0, 0, 0])
  const halo = d.mesh(new THREE.TorusGeometry(0.5, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: HOT, toneMapped: false }), [0, 0, 0], rider)
  rider.visible = data.ask === 'route'
  // Everybody else in the stream. They appear only when the heart beats, because their way is the answer.
  const loop = new THREE.CatmullRomCurve3([...P.slice(0, 5), vec(-2.6, 3.5, 0.2), P[5], vec(-5.8, 0.9, -0.7), vec(-2, 4.6, -2.4), vec(4.5, 3.4, -1.8), P[6], P[7], P[8], P[9], vec(0.85, 1, 0.2), P[10], vec(0.4, 5, -0.3), vec(2.6, 4.8, -1.3), vec(2.9, 0, -2.2), vec(1.6, -4.4, -1.8), vec(-2.6, -4.4, -0.8), vec(-2.8, -1, -0.7), P[1]], false, 'centripetal')
  const crowd = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.4 }), 130), m = new THREE.Matrix4(), c = new THREE.Color()
  crowd.frustumCulled = false; crowd.visible = false; d.add(crowd)
  const readout = d.label('', 0.75, [0, -4.7, 1.4], { color: HOT, ink: '#17191c' }); readout.show(data.ask === 'output')
  d.look({ target: [0, 0.6, 0], yaw: 0, pitch: 0.06, dist: 20, span: 8 })
  let beat = 72, clock = 0, flow = 0, last = false
  const start = data.ask === 'route' ? data.from : 0

  return {
    preview(move) {
      if (data.ask === 'output') { beat = move[0]; readout.set(`${move[0]} beats a minute, ${move[1]} mL each`) }
      if (data.ask === 'route') { rider.position.copy(P[start]).add(vec(0, 0, 0.5)); const col = rich(start) ? RICH : POOR; skin.color.set(col); skin.emissive.set(col) }
      if (data.ask === 'oxygen') tags.forEach((t, i) => t.show(data.at.includes(i)))
    },
    async run(move, verdict) {
      play('go')
      if (data.ask === 'route') {
        beat = 95
        let from = start
        for (let k = 0; k < data.stops; k++) {
          const want = (data.from + 1 + k) % 11, to = STATION_ORDER[move[k]], a = P[from].clone().add(vec(0, 0, 0.5)), b = P[to].clone().add(vec(0, 0, 0.5)), ok = to === want
          await d.play(0.75, (t) => { rider.position.lerpVectors(a, b, ok ? t : Math.sin(t * Math.PI) * 0.45); const now = rich(ok && t > 0.5 ? to : from) || (to === 5 && t > 0.9) ? RICH : POOR; skin.color.set(now); skin.emissive.set(now) })
          if (!ok) { play('crash'); burst(d, rider.position.clone(), BAD, 1.6); break }
          play('drop'); from = to
        }
      } else { crowd.visible = true; flow = data.ask === 'output' ? move[0] * move[1] / 5000 : 1; if (data.ask === 'output') readout.set(`${(move[0] * move[1] / 1000).toFixed(1)} L a minute`); await d.wait(2.4) }
      play(verdict.solved ? 'finish' : 'bad'); if (verdict.solved) { crowd.visible = true; flow = flow || 1; burst(d, vec(0, 0, 1), GOOD, 4) }
      await d.wait(0.7); beat = data.ask === 'output' ? move[0] : 72
    },
    tick(dt, time) {
      clock += dt * beat / 60
      const phase = clock % 1, squeeze = phase < 0.35 ? Math.sin(phase / 0.35 * Math.PI) : 0
      heart.scale.set(1 - squeeze * 0.035, 1 - squeeze * 0.045, 1 - squeeze * 0.035)
      const pumping = phase < 0.35
      if (pumping !== last && pumping && beat > 80) play('tap')
      last = pumping
      valves.forEach((v) => v.leaves.forEach((l) => { const open = v.outlet === pumping ? 1.15 : 0; l.pivot.rotation.z += (open * l.s * (v.outlet ? -1 : 1) - l.pivot.rotation.z) * Math.min(1, dt * 14) }))
      rider.rotation.x = 1 + Math.sin(time * 2) * 0.4; rider.rotation.z = time; halo.rotation.x = Math.PI / 2
      if (!crowd.visible) return
      for (let i = 0; i < 130; i++) { const u = (i / 130 + time * 0.035 * Math.min(4, flow)) % 1, p = loop.getPointAt(u); crowd.setMatrixAt(i, m.setPosition(p.x + Math.sin(i * 7) * 0.13, p.y + Math.cos(i * 5) * 0.13, p.z + Math.sin(i * 3) * 0.13)); crowd.setColorAt(i, c.set(u > 0.27 && u < 0.72 ? RICH : POOR)) }
      crowd.instanceMatrix.needsUpdate = true; if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true
    },
    reveal(_m, verdict) { if (data.ask === 'oxygen' && verdict.lines.length) tags.forEach((t, i) => t.set(`${STATIONS[i][0]}${data.at.includes(i) ? `: ${rich(i) ? 'rich' : 'poor'}` : ''}`)) },
  }
}
