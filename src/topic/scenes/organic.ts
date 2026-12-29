import * as THREE from 'three'
import type { Picks, Slot } from '../../../shared/games/kit'
import { twistE, type Twist } from '../../../shared/games/organic'
import { Arrow, bake, burst, clear, ease, glow, GOOD, HOT, mat, tube, vec, type Diorama, type SceneMaker } from '../diorama'
import { ATOM, drop, flame, molecule, pulse, stations, type Molecule, type Station } from './atoms'
import { ball, box, group, rig, rod, steel } from './rig'

const CHARGE = (c: number) => (c === 0.5 ? '#ffe066' : c > 0 ? '#ff5a5a' : '#5a9bff')
/** What a molecule does in the run, besides changing into its product. */
type Extra = (d: Diorama, slot: Slot, g: THREE.Group) => (t: number, right: boolean, model: Molecule | null, s: number, choice: number) => void
/**
 * The start molecule hangs above, and the chosen option is built below it. In the run the start molecule drops, breaks up
 * and comes out as the product. A wrong choice falls apart instead.
 */
const chemistry = (extra?: Extra, dist = 13): SceneMaker<Picks> => (d, data) => stations(d, data, { gap: 6.4, dist, y: 2.6, foot: 2.7, build: (slot, g) => {
  const look = slot.look ?? '', cycle = look.includes('*') ? look.split('*') : null, [first, rest = ''] = cycle ? [cycle[0]] : look.split(/>(.*)/s), after = rest.startsWith('>') ? rest.slice(1) : null, options = after || !rest ? [] : rest.split('|')
  const fit = (m: Molecule) => Math.min(1, 2.5 / m.size), top = group(d, [0, options.length || after ? 4.3 : 2.1, 0], g), low = group(d, [0, 1.75, 0], g), more = extra?.(d, slot, g); let start: Molecule | null = first ? molecule(d, first, top) : null, chosen: Molecule | null = null, step = -1; const k0 = start ? fit(start) * (options.length || after ? 0.72 : 1) : 1; if (start) start.group.scale.setScalar(k0)
  const arrow = first && (options.length || after) ? new Arrow('#dfe6ee', 0.07) : null; if (arrow) { g.add(arrow.group); arrow.set(vec(-2.1, 4.1, 0), vec(-2.1, 2.2, 0)) }
  const halos: THREE.Mesh[] = [], show = (spec: string) => { if (chosen) drop(chosen.group); halos.forEach((h) => drop(h)); halos.length = 0; chosen = molecule(d, spec, low); chosen.group.scale.setScalar(fit(chosen)); for (const a of chosen.heavy) if (a.charge) { const h = ball(d, 0.62, new THREE.MeshBasicMaterial({ color: CHARGE(a.charge), transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }), a.at.toArray(), chosen.group); h.castShadow = false; halos.push(h) } }
  return {
    set: (k) => { step = -1; low.rotation.z = 0; low.position.set(0, 1.75, 0); if (options[k]) show(options[k]); else if (chosen) { drop(chosen.group); chosen = null } },
    go: (t, right, k, s) => {
      if (cycle) { const i = Math.min(cycle.length - 1, Math.floor(t * cycle.length)); if (i !== step) { step = i; if (start) drop(start.group); start = molecule(d, cycle[i], top); start.group.scale.setScalar(fit(start)) } top.scale.setScalar(0.85 + 0.15 * ease(Math.min(1, (t * cycle.length % 1) * 4))) }
      if (after && right && t > 0.45 && !chosen) { show(after); burst(d, vec(g.position.x, 1.8, 0), GOOD, 2.2) }
      if (start && !cycle && (options.length || after)) { const q = t < 1 ? Math.sin(Math.min(1, t * 2.2) * Math.PI) : 0; top.position.y = 4.3 - 1.9 * q * (right ? 1 : 0.55); start.group.scale.setScalar(k0 * (1 - 0.5 * q)) }
      if (chosen) { const c = chosen as Molecule; c.group.scale.setScalar(fit(c) * (first ? 0.55 + 0.45 * ease(Math.min(1, Math.max(0, t * 2 - 0.5))) : 1)); if (!right) { const f = ease(Math.min(1, Math.max(0, t * 2 - 1))); low.rotation.z = 0.9 * f; low.position.y = 1.75 - 0.5 * f; low.position.x = Math.sin(s * 40) * 0.05 * pulse(t) } }
      halos.forEach((h) => h.scale.setScalar(right ? 1 + 1.1 * ease(t) : 1 + 0.35 * Math.sin(s * 30) * (1 - t) - 0.3 * t)); more?.(t, right, chosen ?? start, s, k)
    },
    tick: (_dt, time) => { top.rotation.y = Math.sin(time * 0.7) * 0.5; low.rotation.y = Math.sin(time * 0.7 + 1) * 0.5 },
  }
} })

/** Numbers run along the chain while the name is checked. */
export const isomersScene = chemistry((d, _slot, g) => { const lamp = ball(d, 0.2, glow(HOT, 2), [0, -9, 0], g); return (t, _r, m) => { if (!m) return; const c = m.heavy.filter((a) => a.el === 'C'), p = c[Math.min(c.length - 1, Math.floor(t * c.length))].at.clone(); m.group.updateWorldMatrix(true, false); m.group.localToWorld(p); g.worldToLocal(p); lamp.position.set(p.x, p.y + 0.62, p.z); lamp.visible = t < 1 } })
export const shelterScene = chemistry()
export const depotScene = chemistry()
/** The proton that is given away flies off, far for a strong acid. */
export const auctionScene = chemistry((d, slot, g) => { const acid = slot.label === 'More acidic', p = ball(d, 0.24, glow('#ffffff', 1.4), [0, -9, 0], g), cloud = ball(d, 1, new THREE.MeshBasicMaterial({ color: slot.label.startsWith('Violet') ? '#8a3fc0' : '#dfe9f2', transparent: true, opacity: 0, depthWrite: false }), [0, 1.75, 0], g); cloud.castShadow = false; cloud.scale.setScalar(2.3); return (t, right) => { const e = ease(Math.min(1, Math.max(0, t * 1.6 - 0.3))); if (acid) p.position.set(0.8 + e * (right ? 2 : 0.4), 2 + e * (right ? 2.6 : 0.2), 0.6); else (cloud.material as THREE.MeshBasicMaterial).opacity = right && !slot.look?.match(/^[a-zA-Z]/) ? 0.4 * e : 0 } })
/** The height of the lamp shows the level of oxidation. */
export const routeScene = chemistry((d, slot, g) => { const mirror = slot.label.startsWith('Silver'), solid = slot.label.startsWith('Yellow'), m = mat(mirror ? '#e9eef3' : '#f2d13c', { metalness: mirror ? 1 : 0, roughness: mirror ? 0.05 : 0.8 }), coat = mirror || solid ? rod(d, 2.2, 0.12, m, [0, 0.1, 0], g) : null; if (coat) coat.scale.set(0.01, 1, 0.01); return (t, right) => { if (coat) { const e = right ? Math.max(0.01, ease(t)) : 0.01; coat.scale.set(e, 1, e) } } })
/** A vat that takes the colour of the product. */
export const dyeScene = chemistry((d, slot, g) => { const m = clear('#dff1f7', 0.35), vat = rod(d, 2.35, 0.7, m, [0, 0.35, 0], g); vat.castShadow = false; const ice = slot.label.includes('0–5'), to = new THREE.Color(slot.look?.includes('Q') ? '#ff8a1c' : ice ? '#e8f0b8' : '#bfe6d0'), from = new THREE.Color('#dff1f7'); if (ice) for (let i = 0; i < 9; i++) { const a = i * 0.7, o = box(d, 0.42, 0.42, 0.42, clear('#ffffff', 0.7), [Math.cos(a) * 1.8, 0.72, Math.sin(a) * 1.8], g); o.rotation.set(i, i * 2, i) } return (t, right) => { m.color.copy(from).lerp(to, right ? ease(t) : 0); m.opacity = 0.35 + 0.4 * (right ? ease(t) : 0) } })

/** Traffic around a ring: the next group comes in at the places the player chose. */
export const trafficScene: SceneMaker<Picks> = (d, data) => stations(d, data, { gap: 7, dist: 13, y: 2.9, foot: 2.9, build: (slot, g): Station => {
  const directs = slot.options[0] === 'ortho and para', ring = group(d, [0, 2.9, 0], g), model = molecule(d, slot.look ? `ring:${slot.look}` : 'ring', ring), mid = centre(model), places = [1, 2, 3, 4, 5].map((i) => mid.clone().add(vec(Math.cos(i * Math.PI / 3) * 2.1, Math.sin(i * Math.PI / 3) * 2.1, 0))), cars = [0, 1, 2, 3, 4].map(() => { const o = group(d, undefined, ring); ball(d, 0.36, glow(HOT, 0.7), undefined, o); o.visible = false; return o }), marks = places.map((p) => { const o = d.mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 32), glow(HOT, 1), p.toArray(), ring); o.visible = false; return o }), flask = directs ? null : ball(d, 0.5, glow('#ff8a5c', 0.8), [0, -9, 0], ring)
  const used = (k: number) => (!directs || k < 0 ? [] : k === 0 ? [0, 2, 4] : [1, 3])
  return { set: (k) => { cars.forEach((o) => { o.visible = false }); marks.forEach((o, i) => { o.visible = used(k).includes(i) }); flask?.position.set(0, -9, 0) }, go: (t, right, k) => { const e = ease(Math.min(1, t * 1.7)); if (flask) { flask.position.copy(vec(4, 3, 1).lerp(places[2], right ? e : pulse(t) * 0.7)); return } used(k).forEach((i) => { const o = cars[i], far = places[i].clone().sub(mid).multiplyScalar(2.6).add(mid); o.visible = true; o.position.copy(far).lerp(places[i], right ? e : 0.75 * pulse(Math.min(1, t * 1.3))) }) }, tick: (_dt, time) => { ring.rotation.y = Math.sin(time * 0.6) * 0.35 } }
} })
/** The middle of the benzene ring in a model whose group may have moved it. */
const centre = (m: Molecule) => { const cs = m.heavy.filter((a) => a.el === 'C').map((a) => a.at); let best = vec(0, 0, 0), off = Infinity; for (const a of cs) for (const b of cs) { if (Math.abs(a.distanceTo(b) - 2.3) > 0.02) continue; const c = a.clone().lerp(b, 0.5), n = cs.reduce((s, x) => s + (Math.abs(x.distanceTo(c) - 1.15) < 0.03 ? 1 : 0), 0); if (6 - n < off) { off = 6 - n; best = c } } return best }

/** One carbon, three neighbours, a halogen, and a newcomer. The groups turn over like an umbrella in SN2. */
export const flipScene: SceneMaker<Picks> = (d, data) => stations(d, data, { gap: 8, dist: 12, y: 2.4, foot: 3.1, seconds: 2.2, build: (slot, g): Station => {
  const looks = (slot.look ?? 'sn2:HHH').split('|'), root = group(d, [0, 2.4, 0], g); let arms: THREE.Group[] = [], leaving: THREE.Group, core: THREE.Mesh, kind = '', left: THREE.Object3D[] = []
  const nu = group(d, [-3, 0, 0], root); ball(d, 0.36, mat(ATOM.O[0]), undefined, nu); ball(d, 0.2, mat(ATOM.H[0]), [-0.45, 0.2, 0], nu); const halo = ball(d, 0.6, clear('#5a9bff', 0.25), undefined, nu); halo.castShadow = false
  const build = (k: number) => { left.forEach(drop); const [mech, groups, hal = 'B'] = (looks[k] ?? looks[0]).split(':'); kind = mech; core = ball(d, 0.42, mat(ATOM.C[0]), undefined, root); arms = [...groups].map((el) => { const a = group(d, undefined, root), r = el === 'H' ? 0.24 : el === 'P' ? 0.62 : 0.42; rod(d, 0.09, 1.2, steel(), [0.6, 0, 0], a, 'x'); ball(d, r, mat(el === 'P' ? '#5c6470' : ATOM[el][0]), [1.2, 0, 0], a); if (el === 'C') for (const y of [0, 2.1, 4.2]) ball(d, 0.17, mat(ATOM.H[0]), [1.42, Math.cos(y) * 0.42, Math.sin(y) * 0.42], a); return a }); leaving = group(d, undefined, root); ball(d, ATOM[hal][1] * 1.15, mat(ATOM[hal][0]), undefined, leaving); left = [core, ...arms, leaving] }
  // `lean` is 1 when the groups point away from the halogen, 0 when flat, and −1 after the turn.
  const pose = (lean: number, out: number, near: number, push = 0) => { arms.forEach((a, i) => { const f = i * Math.PI * 2 / 3 + 0.4, dir = vec(-0.34 * lean, Math.cos(f), Math.sin(f)).normalize(); a.quaternion.setFromUnitVectors(vec(1, 0, 0), dir); a.position.x = push }); core.position.x = push; leaving.position.set(1.35 + out, 0, 0); nu.position.set(-near, 0, 0) }
  return { set: (k) => { build(Math.max(0, k)); pose(1, 0, 3.4) }, go: (t, right) => { const e = ease(Math.min(1, t * 1.15)); if (!right) return pose(1, 0, 3.4 - 1.7 * pulse(Math.min(1, t * 1.4))); if (kind === 'sn2') pose(1 - 2 * e, 3 * e * e, 3.4 - 2.05 * Math.min(1, e * 1.4)); else { const off = ease(Math.min(1, t * 2.2)), on = ease(Math.max(0, t * 2.2 - 1.2)); if (kind === 'e2') { pose(1 - off, 3 * off, 3.4 - 1.5 * off + 1.4 * on); arms[0].scale.setScalar(1 - 0.12 * on) } else pose(1 - off - on, 3 * off, 3.4 - 2.05 * on) } }, tick: (_dt, time) => { root.rotation.y = Math.sin(time * 0.5) * 0.25 } }
} })

export const twistScene: SceneMaker<Twist> = (d, data) => {
  d.plate(5.4, -2.9); const model = group(d, [0, 0.3, 0]), back = group(d, [0, 0, -0.9], model), front = group(d, [0, 0, 0.5], model), arm = (to: THREE.Object3D, a: number, el: string) => { const r = 2.1, o = group(d, undefined, to); o.rotation.z = -a; rod(d, 0.1, r, steel(), [0, r / 2, 0], o); ball(d, el === 'H' ? 0.32 : 0.55, mat(ATOM[el][0]), [0, r, 0], o); if (el === 'C') for (const x of [-1, 0, 1]) ball(d, 0.22, mat(ATOM.H[0]), [x * 0.5, r + 0.42 - Math.abs(x) * 0.25, x ? 0 : 0.42], o) }, ends = data.mol === 'butane' ? ['C', 'H', 'H'] : ['H', 'H', 'H']
  ends.forEach((el, i) => { arm(front, i * Math.PI * 2 / 3, el); arm(back, i * Math.PI * 2 / 3, el) }); ball(d, 0.42, mat(ATOM.C[0]), undefined, front); rod(d, 1.05, 0.16, mat('#5a6474'), undefined, back, 'z'); rod(d, 0.12, 1.4, steel(), [0, 0, -0.2], model, 'z')
  // The curve behind is the energy of every angle. The ball sits where the molecule is.
  const top = Math.max(...Array.from({ length: 73 }, (_, i) => twistE(data.mol, i * 5))), X = (a: number) => (a / 360 - 0.5) * 11, Y = (a: number) => 3.4 + twistE(data.mol, a) / top * 1.7; d.add(tube(Array.from({ length: 73 }, (_, i) => vec(X(i * 5), Y(i * 5), -2.6)), 0.06, glow('#7fd0ff', 0.7))); const goal = 3.4 + data.E / top * 1.7, line = box(d, 11, 0.04, 0.04, glow(HOT, 1.2), [0, goal, -2.6]); line.castShadow = false; const me = ball(d, 0.26, glow('#ff8a5c', 0.9)), tag = d.label('', 0.45, [0, 6, -2.6]); let hold = 0
  const at = (a: number) => { back.rotation.z = -a * Math.PI / 180; me.position.set(X(a), Y(a) + 0.2, -2.6); tag.set(`${a.toFixed(0)}°`); tag.sprite.position.set(X(a), Y(a) + 0.95, -2.6) }
  return rig(d, { view: { target: [0, 1.4, 0], yaw: 0.22, pitch: 0.08, dist: 16.5, span: 7 }, seconds: 2.2, set: ([a]) => { hold = a; at(a) }, go: (t, s, _dt, _m, v) => at(hold + (v.solved ? 9 : 24) * Math.sin(s * 9) * (1 - t)), end: () => at(hold) })
}

/** Amino acid beads, sugar rings or a piece of DNA. The chosen part clicks in, or falls out. */
export const lifeScene: SceneMaker<Picks> = (d, data) => stations(d, data, { gap: 6.6, dist: 13, y: 2.6, foot: 2.8, build: (slot, g): Station => {
  const model = group(d, [0, 2.6, 0], g), part = group(d, undefined, model), kind = slot.look, ink = ['#e8532f', '#3f8fe0', '#f0c419', '#3fb950', '#a65fd0']
  if (kind === 'dna') { for (let i = -4; i <= 4; i++) { const a = i * 0.55, y = i * 0.52, p = vec(Math.cos(a) * 1.25, y, Math.sin(a) * 1.25); for (const s of [1, -1]) ball(d, 0.24, mat(s > 0 ? '#e8b23c' : '#c3cbd4'), [p.x * s, y, p.z * s], model); if (!i) { ball(d, 0.3, glow(HOT, 0.8), [0.75, 0, 0], model); continue } for (const s of [1, -1]) { const o = rod(d, 0.13, 1.15, mat(ink[(i + 8 + (s > 0 ? 0 : 1)) % 4]), [p.x * s * 0.5, y, p.z * s * 0.5], model, 'x'); o.rotation.y = -a } } } else if (kind === 'sugar') { for (const x of [-1.35, 1.35]) { const r = d.mesh(new THREE.TorusGeometry(0.85, 0.13, 10, 6), mat('#f0c419'), [x, 0, 0], model); r.rotation.z = Math.PI / 6; for (let i = 0; i < 6; i++) ball(d, 0.2, mat(i ? ATOM.C[0] : ATOM.O[0]), [x + Math.cos(i * Math.PI / 3 + Math.PI / 6) * 0.85, Math.sin(i * Math.PI / 3 + Math.PI / 6) * 0.85, 0], model) } } else for (let i = 0; i < 9; i++) { if (i === 4) continue; const a = i * 1.5; ball(d, 0.38, mat(ink[i % 5]), [Math.cos(a) * 0.95, (i - 4) * 0.42, Math.sin(a) * 0.95], model) }
  bake(model)
  const shapes = [() => new THREE.SphereGeometry(0.42, 24, 16), () => new THREE.BoxGeometry(0.62, 0.62, 0.62), () => new THREE.ConeGeometry(0.45, 0.8, 24)], home = kind === 'dna' ? vec(-0.5, 0, 0) : kind === 'sugar' ? vec(0, 0, 0) : vec(0.95, 0, 0), heat = slot.label.startsWith('Boiling') ? flame(d, [0, 0, 0], g) : null
  return { set: (k) => { while (part.children.length) drop(part.children[0]); if (k >= 0) d.mesh(shapes[k % 3](), glow(ink[(k + 1) % 5], 0.35), undefined, part); part.position.set(0, 2.6, 0.6) }, go: (t, right, _k, s) => { const e = ease(Math.min(1, t * 1.8)); part.position.lerpVectors(vec(0, 2.6, 0.6), home, right ? e : 0.7 * pulse(Math.min(1, t * 1.4))); part.rotation.z = right ? 0 : t * 4; heat?.flicker(s, 1.4); if (heat && right) model.scale.set(1 + 0.4 * e, 1 - 0.25 * e, 1 + 0.4 * e) }, tick: (dt) => { model.rotation.y += dt * 0.4 } }
} })
