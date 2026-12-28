import * as THREE from 'three'
import { bohr, ion, wavelength, type Leap } from '../../../shared/games/chemistry'
import { play } from '../../jeeverse/core/audio'
import { BAD, burst, ease, GOOD, glow, HOT, mat, vec, type SceneMaker } from '../diorama'

const radius = (n: number) => 0.55 + n * 0.98 + n * n * 0.045
/** Roughly the colour the eye sees. Beyond the visible, violet for ultraviolet and dark red for infrared. */
export const lightColor = (nm: number) => (nm < 380 ? '#b18cff' : nm < 440 ? '#7a4dff' : nm < 490 ? '#3fa2ff' : nm < 560 ? '#4ce07a' : nm < 590 ? '#ffe14d' : nm < 625 ? '#ff9a3d' : nm < 760 ? '#ff3b30' : '#a63a3a')

export const leapScene: SceneMaker<Leap> = (d, data) => {
  const most = 6, disc = d.add(new THREE.Group())
  d.mesh(new THREE.CylinderGeometry(radius(most) + 0.9, radius(most) + 0.9, 0.2, 96), mat(d.tone(0.07), { roughness: 0.9 }), [0, -0.5, 0])
  for (let n = 1; n <= most; n++) {
    const on = n === data.from || n === data.to, showTarget = data.mode === 'absorb'
    const m = n === data.from && data.mode !== 'emit' ? glow('#ffffff', 0.5) : on && showTarget ? glow(HOT, 0.8) : mat('#8fb6b1', { transparent: true, opacity: 0.55 })
    d.mesh(new THREE.TorusGeometry(radius(n), 0.035, 10, 128).rotateX(Math.PI / 2), m, [0, 0, 0], disc)
    d.label(`n = ${n}`, 0.52, [-radius(n) * 0.707, 0.35, radius(n) * 0.707])
  }
  d.label(`${ion(data.Z)}: E₁ = ${bohr(data.Z, 1).toFixed(1).replace('-', '−')} eV`, 0.6, [0, 2, 0])
  for (let i = 0; i < data.Z * 2; i++) { const a = i * 2.4, y = data.Z > 1 ? 1 - 2 * (i + 0.5) / (data.Z * 2) : 0, s = data.Z > 1 ? 0.24 : 0; if (data.Z === 1 && i) break; d.mesh(new THREE.SphereGeometry(data.Z > 1 ? 0.22 : 0.32, 24, 18), mat(i % 2 && data.Z > 1 ? '#aeb8c4' : '#ff5c4d', { emissive: i % 2 && data.Z > 1 ? '#000' : '#ff3b2e', emissiveIntensity: 0.5 }), [Math.cos(a) * s, y * s, Math.sin(a) * s]) }
  const electron = d.mesh(new THREE.SphereGeometry(0.21, 24, 18), glow('#5fc4ff', 1.6)), trail = Array.from({ length: 22 }, (_, i) => d.mesh(new THREE.SphereGeometry(0.17 * (1 - i / 24), 10, 8), new THREE.MeshBasicMaterial({ color: '#5fc4ff', transparent: true, opacity: 0.32 * (1 - i / 22), depthWrite: false })))
  // A photon: a short packet of waves
  const N = 90, wave = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), N), k = new THREE.Matrix4()
  wave.frustumCulled = false; wave.visible = false; d.add(wave)
  const packet = (from: THREE.Vector3, dir: THREE.Vector3, head: number, nm: number) => {
    const w = Math.min(1.5, Math.max(0.28, nm / 420)), side = vec(0, 1, 0)
    for (let i = 0; i < N; i++) { const s = i / N * 3, env = Math.sin(i / N * Math.PI), p = from.clone().addScaledVector(dir, head - s).addScaledVector(side, Math.sin((head - s) / w * Math.PI * 2) * 0.34 * env); const z = 0.35 + env; wave.setMatrixAt(i, k.makeScale(z, z, z).setPosition(p)) }
    wave.instanceMatrix.needsUpdate = true
  }
  const tag = d.label('', 0.6, [0, 0, 0]); tag.show(false)
  d.look({ target: [0, 0, 0], yaw: 0, pitch: 0.72, dist: 20.5, span: 9 })
  let level = data.mode === 'emit' ? 3 : data.from, r = radius(level), phase = 0.6, free = 0
  const place = () => vec(Math.cos(phase) * r, 0, -Math.sin(phase) * r)

  return {
    preview(move) { if (data.mode === 'emit') { level = move[0] + 2; r = radius(level) } },
    async run(move, verdict) {
      const color = (nm: number) => (wave.material as THREE.MeshBasicMaterial).color.set(lightColor(nm))
      if (data.mode === 'emit') {
        const from = move[0] + 2, to = move[1] + 1
        level = from; r = radius(from)
        await d.wait(0.4)
        if (from > to) {
          const nm = wavelength(bohr(1, from) - bohr(1, to)), a = radius(from), b = radius(to)
          play('drop')
          await d.play(0.55, (t) => { r = a + (b - a) * ease(t) })
          level = to; color(nm); wave.visible = true; tag.set(`${Math.round(nm)} nm`); tag.show(true)
          const p = place(), dir = p.clone().normalize()
          play('gate')
          await d.play(1.7, (t) => { packet(p, dir, t * 14, nm); tag.sprite.position.copy(p).addScaledVector(dir, Math.min(6, t * 14 - 1.5)).add(vec(0, 1.1, 0)) })
          wave.visible = false
        } else { play('bad'); const a = r; await d.play(0.7, (t) => { r = a + Math.sin(t * Math.PI * 4) * 0.12 * (1 - t) }) }
      } else {
        const nm = wavelength(Math.max(0.1, move[0])), dir = vec(1, 0, 0), a = radius(data.from), enters = -13
        color(nm); wave.visible = true; tag.set(`${move[0]} eV, ${nm > 9999 ? 'over 9999' : Math.round(nm)} nm`); tag.show(true)
        // The packet is timed to meet the electron on the left of the atom.
        const turn = (Math.PI - phase) % (Math.PI * 2), swing = turn < 0 ? turn + Math.PI * 2 : turn, begin = phase, hit = vec(-a, 0, 0), from = vec(enters, 0, 0)
        play('go')
        await d.play(1.3, (t) => { phase = begin + swing * t; packet(from, dir, 1 + t * (-a - enters + 0.6), nm); tag.sprite.position.set(enters + t * (-a - enters) - 1, 1.4, 0) })
        if (verdict.solved) {
          wave.visible = false; play('gate'); burst(d, hit, lightColor(nm), 1.8)
          const b = data.mode === 'ionise' ? 15 : radius(data.to)
          await d.play(data.mode === 'ionise' ? 1.4 : 0.7, (t) => { r = a + (b - a) * ease(t); free = data.mode === 'ionise' ? 1 : 0 })
          level = data.to
        } else { const head = -a - enters + 1.6; await d.play(1.3, (t) => { packet(from, dir, head + t * 17, nm); tag.sprite.position.set(-a + t * 14, 1.4, 0) }); wave.visible = false }
      }
      tag.show(false); play(verdict.solved ? 'finish' : 'bad'); burst(d, vec(0, 0, 0), verdict.solved ? GOOD : BAD, 2.4)
      await d.wait(0.6)
      if (!verdict.solved && data.mode !== 'emit') { level = data.from; r = radius(level) }
    },
    tick(dt) {
      if (!free) phase += dt * 5 / Math.sqrt(Math.max(0.6, r)) ** 1.6
      electron.position.copy(place())
      trail.forEach((t, i) => { const p = phase - (i + 1) * 0.05 / Math.sqrt(r) * 1.6; t.position.set(Math.cos(p) * r, 0, -Math.sin(p) * r); t.visible = !free })
    },
  }
}
