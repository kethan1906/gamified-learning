/** Molecules, glassware and stations for the chemistry scenes. */
import * as THREE from 'three'
import type { Picks, Slot } from '../../../shared/games/kit'
import type { Verdict } from '../../../shared/games/types'
import { BAD, bake, clear, ease, glow, GOOD, HOT, mat, vec, type Diorama, type Scene, type V } from '../diorama'
import { group, rig, steel } from './rig'

export const ATOM: Record<string, [color: string, radius: number]> = { H: ['#f6f7f9', 0.2], C: ['#3d444e', 0.34], N: ['#3f6fe0', 0.33], O: ['#e8402f', 0.32], S: ['#f0c419', 0.4], F: ['#8fe07a', 0.28], L: ['#3fb950', 0.38], B: ['#a3431f', 0.42], I: ['#7a3fa8', 0.46], M: ['#e8b23c', 0.5], P: ['#f08a2c', 0.38] }
const BONDS: Record<string, number> = { C: 4, N: 3, O: 2, S: 2, F: 1, L: 1, B: 1, I: 1, H: 1 }
interface Node { el: string; charge: number; turn?: boolean; links: { to: Node; order: number }[] }
export interface Molecule { group: THREE.Group; heavy: { el: string; at: THREE.Vector3; charge: number }[]; hydrogens: THREE.Vector3[]; size: number }

/** Reads a small part of SMILES: C N O S F, L for Cl, B for Br, I, branches, = and #, and after an atom + and −, a dot
 * for a radical, or / to bend the chain back. R is a phenyl ring at the end, Q the same with an OH opposite. */
const parse = (text: string) => {
  const nodes: Node[] = [], stack: Node[] = []; let last: Node | null = null, order = 1
  for (const c of text) {
    if (c === '(') stack.push(last!); else if (c === ')') last = stack.pop()!; else if (c === '=') order = 2; else if (c === '#') order = 3
    else if (c === '+' || c === '-') last!.charge = c === '+' ? 1 : -1; else if (c === '.') last!.charge = 0.5; else if (c === '/') last!.turn = true
    else { const n: Node = { el: c, charge: 0, links: [] }; if (last) { last.links.push({ to: n, order }); n.links.push({ to: last, order }) } nodes.push(n); last = n; order = 1 }
  }
  return nodes
}
const around = (p: THREE.Vector3, orders: number[], flat: boolean, sign: number) => {
  const q = vec(-p.y, p.x, 0).normalize().multiplyScalar(sign); if (q.lengthSq() < 0.5) q.set(1, 0, 0)
  const r = p.clone().cross(q), back = p.clone().negate()
  if (orders.includes(3) || orders.filter((o) => o === 2).length > 1 && orders.length < 3) return [back]
  if (flat || orders.includes(2)) return [back.clone().multiplyScalar(0.5).addScaledVector(q, 0.866), back.clone().multiplyScalar(0.5).addScaledVector(q, -0.866)]
  return [0, 2.094, 4.189].map((a) => back.clone().multiplyScalar(1 / 3).addScaledVector(q, 0.943 * Math.cos(a)).addScaledVector(r, 0.943 * Math.sin(a)))
}
/** Builds a ball-and-stick model with proper bond angles. `ring:X;4Y` is benzene with X, and Y at place 4. */
export const molecule = (d: Diorama, spec: string, to?: THREE.Object3D, still = true): Molecule => {
  const mirrored = spec[0] === '~', text = mirrored ? spec.slice(1) : spec
  const g = group(d, undefined, to), look: Record<string, THREE.Material> = {}, stick = mat('#c9ced6', { roughness: 0.4 }), heavy: Molecule['heavy'] = [], hydrogens: THREE.Vector3[] = []
  const atom = (el: string, at: THREE.Vector3) => { look[el] ??= mat(ATOM[el][0], { roughness: 0.32 }); d.mesh(new THREE.SphereGeometry(ATOM[el][1], 22, 16), look[el], at.toArray(), g) }
  const bond = (a: THREE.Vector3, b: THREE.Vector3, order: number) => { const dir = b.clone().sub(a), side = vec(-dir.y, dir.x, 0); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); for (let i = 0; i < order; i++) { const o = d.mesh(new THREE.CylinderGeometry(order > 1 ? 0.055 : 0.085, order > 1 ? 0.055 : 0.085, dir.length(), 10), stick, a.clone().lerp(b, 0.5).addScaledVector(side, (i - (order - 1) / 2) * 0.19).toArray(), g); o.quaternion.setFromUnitVectors(vec(0, 1, 0), dir.clone().normalize()) } }
  const place = (n: Node, from: Node | null, at: THREE.Vector3, p: THREE.Vector3, sign: number, taken = 0) => {
    if (n.el === 'R' || n.el === 'Q') { const v = p.clone().negate(), q = vec(-v.y, v.x, 0).normalize(), mid = at.clone().addScaledVector(v, 1.15), c = (i: number, r: number) => mid.clone().addScaledVector(v, -Math.cos(i * Math.PI / 3) * r).addScaledVector(q, Math.sin(i * Math.PI / 3) * r); for (let i = 0; i < 6; i++) { atom('C', c(i, 1.15)); heavy.push({ el: 'C', at: c(i, 1.15), charge: 0 }); bond(c(i, 1.15), c(i + 1, 1.15), i % 2 ? 1 : 2); if (!i) continue; const oh = n.el === 'Q' && i === 3, out = c(i, oh ? 2.25 : 1.87); bond(c(i, 1.15), out, 1); atom(oh ? 'O' : 'H', out); if (oh) { heavy.push({ el: 'O', at: out, charge: 0 }); const h = c(3, 2.6).addScaledVector(q, 0.6); bond(out, h, 1); atom('H', h); hydrogens.push(h) } else hydrogens.push(out) } return }
    if (n.turn) sign = -sign
    atom(n.el, at); heavy.push({ el: n.el, at: at.clone(), charge: n.charge })
    const orders = n.links.map((l) => l.order), used = orders.reduce((s, o) => s + o, 0) + taken, room = (BONDS[n.el] ?? 0) + (n.el === 'N' ? n.charge : n.el === 'C' ? -Math.ceil(Math.abs(n.charge)) : n.charge), h = Math.max(0, room - used), dirs = around(p, taken ? [...orders, taken] : orders, n.el === 'C' && n.charge > 0, sign), slots = from || taken ? dirs : [p, ...dirs]; let i = 0
    for (const l of n.links) if (l.to !== from) { const v = slots[i++ % slots.length], b = at.clone().addScaledVector(v, 1.12); bond(at, b, l.order); place(l.to, n, b, v.clone().negate(), -sign) }
    for (let k = 0; k < h && i < slots.length; k++) { const b = at.clone().addScaledVector(slots[i++], 0.72); bond(at, b, 1); atom('H', b); hydrogens.push(b) }
  }
  if (text.startsWith('ring')) {
    const subs = (text.split(':')[1] ?? '').split(';').filter(Boolean).map((s, i) => (i ? { at: Number(s[0]) - 1, s: s.slice(1) } : { at: 0, s })), v = (i: number, r: number) => vec(Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r, 0)
    for (let i = 0; i < 6; i++) { const at = v(i, 1.15), sub = subs.find((x) => x.at === i); atom('C', at); heavy.push({ el: 'C', at, charge: 0 }); bond(at, v(i + 1, 1.15), i % 2 ? 1 : 2); const out = v(i, sub ? 2.25 : 1.87); bond(at, out, 1); if (sub) place(parse(sub.s)[0], null, out, v(i, 1).negate(), i > 2 ? -1 : 1, 1); else { atom('H', out); hydrogens.push(out) } }
  } else { const n = parse(text); place(n[0], null, vec(0, 0, 0), vec(0.82, 0.57, 0).normalize(), 1) }
  const all = [...heavy.map((x) => x.at), ...hydrogens], b = new THREE.Box3().setFromPoints(all), mid = b.getCenter(vec(0, 0, 0))
  for (const o of g.children) o.position.sub(mid)
  for (const p of new Set(all)) { p.sub(mid); if (mirrored) p.x = -p.x }
  if (mirrored) for (const o of g.children) { o.position.x = -o.position.x; o.quaternion.set(o.quaternion.x, -o.quaternion.y, -o.quaternion.z, o.quaternion.w) }
  if (still) bake(g)
  return { group: g, heavy, hydrogens, size: Math.max(1.2, b.getSize(vec(0, 0, 0)).length() / 2 + 0.3) }
}
/** Takes a model away together with what it holds on the graphics card. */
export const drop = (o: THREE.Object3D) => { o.removeFromParent(); o.traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); (m.material as THREE.Material).dispose() }) }

/** A round glass with a liquid whose height (0 to 1) and colour can change. */
export const glass = (d: Diorama, r: number, h: number, at?: V, to?: THREE.Object3D) => {
  const g = group(d, at, to), wall = d.mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true), clear('#dff4ff', 0.22, { side: THREE.DoubleSide, roughness: 0.05 }), [0, h / 2, 0], g); wall.castShadow = false; d.mesh(new THREE.TorusGeometry(r, 0.05, 8, 48).rotateX(Math.PI / 2), clear('#ffffff', 0.7), [0, h, 0], g); d.mesh(new THREE.CylinderGeometry(r, r, 0.08, 48), clear('#dff4ff', 0.4), [0, 0.04, 0], g)
  const m = clear('#6fc6ff', 0.55), liquid = d.mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, 1, 48).translate(0, 0.5, 0), m, [0, 0.08, 0], g); liquid.castShadow = false
  return { group: g, liquid, m, set: (level: number, color?: string) => { liquid.scale.y = Math.max(0.001, level * (h - 0.1)); if (color) m.color.set(color) } }
}
/** Many equal little balls. `at` gives each one its place, or null to hide it. */
export const dots = (d: Diorama, n: number, r: number, color: string, bright = 0, to?: THREE.Object3D) => {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 14, 10), bright ? glow(color, bright) : mat(color, { roughness: 0.35 }), n), m = new THREE.Matrix4(); mesh.frustumCulled = false; mesh.castShadow = !bright; d.add(mesh, undefined, to)
  return { mesh, each: (at: (i: number) => [number, number, number, number?] | null) => { for (let i = 0; i < n; i++) { const p = at(i), k = p ? p[3] ?? 1 : 0; mesh.setMatrixAt(i, m.makeScale(k, k, k).setPosition(p?.[0] ?? 0, p?.[1] ?? 0, p?.[2] ?? 0)) } mesh.instanceMatrix.needsUpdate = true } }
}
/** A steady pseudo-random number for each index. */
export const hash = (i: number, k = 1) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
export const flame = (d: Diorama, at: V, to?: THREE.Object3D, color = '#ff9a2e') => { const g = group(d, at, to), a = d.mesh(new THREE.ConeGeometry(0.42, 1.3, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, toneMapped: false }), [0, 0.65, 0], g), b = d.mesh(new THREE.ConeGeometry(0.2, 0.7, 16), new THREE.MeshBasicMaterial({ color: '#fff6c9', transparent: true, opacity: 0.9, toneMapped: false }), [0, 0.35, 0], g); a.castShadow = b.castShadow = false; return { group: g, m: a.material as THREE.MeshBasicMaterial, flicker: (s: number, k = 1) => g.scale.set(k, Math.max(0.01, k * (1 + 0.14 * Math.sin(s * 23) + 0.08 * Math.sin(s * 37))), k) } }

export interface Station { set: (choice: number) => void; go: (t: number, right: boolean, choice: number, s: number) => void; tick?: (dt: number, time: number) => void }
/** One stand for each question. The camera goes to the stand whose answer changes, and visits all of them in the run. */
export const stations = (d: Diorama, data: Picks, o: { gap: number; y?: number; dist: number; pitch?: number; yaw?: number; seconds?: number; foot?: number; build: (slot: Slot, g: THREE.Group, i: number) => Station }): Scene => {
  const n = data.slots.length, X = (i: number) => (i - (n - 1) / 2) * o.gap, y = o.y ?? 1.8, foot = o.foot ?? o.gap * 0.42, lamps = data.slots.map((_, i) => { d.mesh(new THREE.CylinderGeometry(foot, foot * 1.04, 0.3, 64), mat(d.tone(0.12), { roughness: 0.85 }), [X(i), -0.15, 0]); const m = mat(d.tone(0.3)); d.mesh(new THREE.TorusGeometry(foot, 0.07, 10, 80).rotateX(Math.PI / 2), m, [X(i), 0.02, 0]); return m })
  const parts = data.slots.map((s, i) => o.build(s, group(d, [X(i), 0, 0]), i)), tags = data.slots.map((_, i) => d.label('', 0.42, [X(i), -0.75, foot * 0.6])); let old: number[] = []
  const paint = (m: THREE.MeshStandardMaterial, c: string | null) => { m.color.set(c ?? d.tone(0.3)); m.emissive.set(c ?? '#000000'); m.emissiveIntensity = c ? 0.8 : 0 }, near = o.dist * Math.max(0.6, 1 / Math.max(1, n * 0.75))
  const each = o.seconds ?? 1.7; let at = -1
  const wide = Math.max(o.dist, (n * o.gap + 1.5) * 1.15)
  const scene = rig(d, { view: { target: [0, y, 0], yaw: o.yaw ?? 0.2, pitch: o.pitch ?? 0.16, dist: wide, span: Math.max(6, n * o.gap * 0.6), max: wide * 1.6 }, seconds: each * n,
    set: (move) => { at = -1; const changed = move.findIndex((k, i) => old.length > 0 && k !== old[i]); move.forEach((k, i) => { if (k !== old[i]) { parts[i].set(k); tags[i].set(data.slots[i].options[k] ?? '?') } paint(lamps[i], null) }); if (n > 1 && changed >= 0) d.focus(X(changed), y, 0, near * 1.5); old = [...move] },
    go: (t, s, _dt, move) => { const p = Math.min(n - 1e-6, t * n), i = Math.floor(p); if (i !== at) { if (at >= 0) parts[at].go(1, move[at] === data.slots[at].answer, move[at], s); at = i; if (n > 1) d.focus(X(i), y, 0, near * 1.35) } const right = move[i] === data.slots[i].answer; parts[i].go(p - i, right, move[i], s); if (p - i > 0.75) paint(lamps[i], right ? GOOD : BAD) },
    end: (move: number[], _v: Verdict) => { parts.forEach((q, i) => q.go(1, move[i] === data.slots[i].answer, move[i], each)); data.slots.forEach((q, i) => paint(lamps[i], move[i] === q.answer ? GOOD : BAD)); d.home() }, tick: (dt, time) => parts.forEach((q) => q.tick?.(dt, time)) })
  return scene
}
/** Small stand with a rod, for apparatus. */
export const stand = (d: Diorama, h: number, at: V, to?: THREE.Object3D) => { const g = group(d, at, to), s = steel(); d.mesh(new THREE.BoxGeometry(1.4, 0.14, 1), s, [0, 0.07, 0], g); d.mesh(new THREE.CylinderGeometry(0.06, 0.06, h, 12), s, [0, h / 2, 0], g); return g }
export const pulse = (t: number) => Math.sin(Math.min(1, t) * Math.PI)
export { ease, HOT }
