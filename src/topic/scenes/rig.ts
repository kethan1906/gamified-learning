/** What the scenes of the smaller games share: the sound, the timing and the colours of a result. */
import * as THREE from 'three'
import type { Verdict } from '../../../shared/games/types'
import { play } from '../../jeeverse/core/audio'
import { mat, type Diorama, type Scene, type V, type View } from '../diorama'

export interface Rig {
  view: View
  /** Show the controls. Also called with the final move before it runs. */
  set: (move: number[]) => void
  seconds: number | ((move: number[]) => number)
  /** One frame of the result: `t` runs from 0 to 1, `s` is the time in seconds. */
  go: (t: number, s: number, dt: number, move: number[], v: Verdict) => void
  end?: (move: number[], v: Verdict) => void
  tick?: (dt: number, time: number) => void
}
export const rig = (d: Diorama, r: Rig): Scene => {
  d.look(r.view)
  return {
    preview: (move) => r.set(move),
    async run(move, v) { r.set(move); play('gate'); const long = typeof r.seconds === 'number' ? r.seconds : r.seconds(move); await d.play(long, (t, dt) => r.go(t, t * long, dt, move, v)); r.end?.(move, v); play(v.solved ? 'finish' : 'bad'); await d.wait(0.35) },
    tick: r.tick,
  }
}
export const wood = () => mat('#b98a57', { roughness: 0.8 }), steel = (c = '#c3cbd4') => mat(c, { metalness: 0.75, roughness: 0.28 }), dark = () => mat('#2b3440', { roughness: 0.6 }), white = () => mat('#f6f3ea', { roughness: 0.6 })
export const box = (d: Diorama, w: number, h: number, l: number, m: THREE.Material, at?: V, to?: THREE.Object3D) => d.mesh(new THREE.BoxGeometry(w, h, l), m, at, to)
export const ball = (d: Diorama, r: number, m: THREE.Material, at?: V, to?: THREE.Object3D) => d.mesh(new THREE.SphereGeometry(r, 36, 24), m, at, to)
/** A cylinder standing up, or lying along x or z. */
export const rod = (d: Diorama, r: number, long: number, m: THREE.Material, at?: V, to?: THREE.Object3D, along: 'x' | 'y' | 'z' = 'y', r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, long, 40); if (along === 'x') g.rotateZ(-Math.PI / 2); if (along === 'z') g.rotateX(Math.PI / 2); return d.mesh(g, m, at, to) }
export const group = (d: Diorama, at?: V, to?: THREE.Object3D) => d.add(new THREE.Group(), at, to)
/** A spring that can be pressed together along x. */
export const spring = (d: Diorama, turns: number, r: number, m: THREE.Material, to?: THREE.Object3D) => { const pts = Array.from({ length: turns * 14 + 1 }, (_, i) => new THREE.Vector3(i / (turns * 14), Math.cos(i / 14 * Math.PI * 2) * r, Math.sin(i / 14 * Math.PI * 2) * r)), o = d.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 26, 0.055, 8), m, undefined, to); return { mesh: o, set: (from: number, to: number) => { o.position.x = from; o.scale.x = Math.max(0.05, to - from) } } }
