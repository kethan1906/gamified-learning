/** DropZone: parachutes, recoil and a shrinking safe zone. The levels and the scoring; the physics is in shared/dropzone. */
import { BRIDGE, BLOCKS, height, place, PLACES, type PlaceId } from '../dropzone/island'
import { aimAngle, EYE, FALL, FOAM, G, legalLog, MASS, replay, RUN, windAt, type Mission, type State, type Target } from '../dropzone/sim'
import type { Rng } from '../random'
import { f, near, type Difficulty, type Level, type TopicGame, type Verdict } from './types'

export const TIERS = [{ name: 'Beginner', text: 'Gravity, free fall and a safe landing', from: 0 }, { name: 'Intermediate', text: 'Wind, drag and terminal velocity', from: 3 }, { name: 'Advanced', text: 'Recoil, momentum and projectiles', from: 6 }, { name: 'Expert', text: 'Everything at once, against rivals', from: 9 }] as const

/** Fly over a place from the direction `from` (degrees, 0 is north), and be above it after `lead` seconds. */
const over = (at: { x: number; z: number }, y: number, from: number, lead = 7, speed = 32): NonNullable<Mission['plane']> => { const a = from * Math.PI / 180, dx = -Math.sin(a), dz = Math.cos(a); return { x: at.x - dx * speed * lead, z: at.z - dz * speed * lead, y, dx, dz, speed, seconds: lead + 8 } }
const at = (id: PlaceId) => { const p = place(id); return { x: p.x, z: p.z } }
const mark = (x: number, z: number, up: number, r: number, sway?: Target['sway']): Target => ({ x, z, y: Math.max(0, height(x, z)) + up, r, ...(sway && { sway }) })
const around = (p: { x: number; z: number }, list: [far: number, deg: number, up: number, r: number, sway?: Target['sway']][]) => list.map(([far, deg, up, r, sway]) => mark(p.x + Math.sin(deg * Math.PI / 180) * far, p.z - Math.cos(deg * Math.PI / 180) * far, up, r, sway))
const calm = [{ below: 9999, x: 0, z: 0 }], wind = (x: number, z: number) => [{ below: 9999, x, z }]
const compass = (x: number, z: number) => ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][Math.round(((Math.atan2(z, x) / Math.PI * 180 + 360) % 360) / 45) % 8]

const tower = BLOCKS[0], roof = tower.base + tower.h, range = at('range'), lake = at('lake')
type Made = Omit<Level<Mission>, 'solution'>
const make = (id: string, title: string, difficulty: Difficulty, brief: string, given: string[], hint: string, data: Mission): Level<Mission> => ({ id, title, difficulty, brief, given, hint, data, solution: [] } satisfies Made & { solution: number[] })

const LEVELS: Level<Mission>[] = [
  make('drop-1', 'First jump', 1, 'Jump out, open the parachute, and steer to the yellow ring on Galileo Meadow.', ['Jump from 450 m', 'No wind', 'Touch down slower than 10 m/s'], 'Open at about 200 m. You then have almost half a minute to steer.', {
    seconds: 110, plane: over(at('meadow'), 450, 200), wind: calm, land: { ...at('meadow'), full: 14, zero: 90 },
    question: { text: 'You step out of the plane. Leaving air out, how fast are you falling after 2 seconds?', options: ['9.8 m/s', '19.6 m/s', '39.2 m/s', '4.9 m/s'], answer: 1, why: 'v = g t = 9.8 × 2 = 19.6 m/s. Every second adds another 9.8 m/s, until air resistance grows.' },
  }),
  make('drop-2', 'As fast as it gets', 1, 'Stay in free fall until your speed stops growing, and only then open. Land on the Training Camp.', ['Jump from 850 m', 'Reach 46 m/s', 'No wind'], 'Watch the speed. After about 10 s it hardly changes. Then open before 180 m.', {
    seconds: 120, plane: over(at('camp'), 850, 90), wind: calm, land: { ...at('camp'), full: 22, zero: 120, fastest: 46 },
    question: { text: 'Why does the speed of a skydiver stop growing?', options: ['Gravity gets weaker near the ground', 'Drag has grown until it equals the weight', 'The mass gets smaller', 'The air pushes harder at low speed'], answer: 1, why: 'Drag grows with the square of the speed. When drag equals weight, the net force is zero, so the speed stays constant: terminal velocity.' },
  }),
  make('drop-3', 'On the X', 1, 'Now land precisely, on the Target Range. Brake close to the ground if you are about to fly past.', ['Jump from 500 m', 'A light breeze of 2 m/s', 'Full points within 6 m'], 'Fly towards the ring, then hold Brake: the canopy flies slower and falls slower.', {
    seconds: 110, plane: over(range, 500, 300), wind: wind(2, 0), land: { ...range, full: 6, zero: 50 },
    question: { text: 'Under the canopy you fall steadily at 7 m/s. You open at 140 m. How long until you land?', options: ['7 s', '14 s', '20 s', '980 s'], answer: 2, why: 't = h/v = 140/7 = 20 s. The speed is constant, so there is no ½ g t² here.' },
  }),
  make('drop-4', 'Crosswind', 2, 'The wind carries everything that hangs in the air. Aim upwind of the ring on Galileo Meadow.', ['Wind 6 m/s towards the east', 'Jump from 500 m', 'Under the canopy: 7 m/s down, up to 10 m/s forward'], 'Your velocity over the ground is your own flight plus the wind. Steer against the wind, so the two almost cancel above the ring.', {
    seconds: 110, plane: over(at('meadow'), 500, 0), wind: wind(6, 0), land: { ...at('meadow'), full: 10, zero: 70 },
    question: { text: 'You hang under the canopy for 30 s in a wind of 6 m/s and do not steer. How far does the wind carry you?', options: ['5 m', '36 m', '180 m', '210 m'], answer: 2, why: 'Drift = wind speed × time = 6 × 30 = 180 m. It does not depend on your mass.' },
  }),
  make('drop-5', 'Two winds', 2, 'A strong wind blows above 250 m and a weak one below it, the other way. Be on the ground quickly.', ['Above 250 m: 14 m/s east', 'Below 250 m: 5 m/s west', 'Land within 48 s'], 'Drift is wind × time. Dive through the strong layer: with less area facing the air you fall faster.', {
    seconds: 100, plane: over(at('camp'), 760, 90, 5), wind: [{ below: 250, x: -5, z: 0 }, { below: 9999, x: 14, z: 0 }], land: { ...at('camp'), full: 14, zero: 90, before: 48 },
    question: { text: 'A skydiver turns from flat to head down, so that less area meets the air. What happens to the terminal speed?', options: ['It rises, because less area means less drag at the same speed', 'It falls, because the weight gets smaller', 'It stays the same, because g is constant', 'It becomes zero'], answer: 0, why: 'Terminal speed: m g = ½ ρ C A v², so v = √(2 m g/(ρ C A)). A smaller area A needs a higher speed to balance the same weight.' },
  }),
  make('drop-6', 'Rooftop', 2, 'Land on the roof of the tower in Newton Town. It is 16 m wide.', ['Wind 3 m/s towards the south', `Roof ${f(roof, 0)} m above the sea`, 'Jump from 550 m'], 'Come in from the north with the wind behind you, and brake over the roof.', {
    seconds: 120, plane: over(tower, 550, 0), wind: wind(0, 3), land: { x: tower.x, z: tower.z, full: 6, zero: 16, above: roof - 1 },
    question: { text: 'A canopy with 4 times the area, and the same skydiver. How does the terminal speed change?', options: ['It becomes a quarter', 'It becomes a half', 'It stays the same', 'It doubles'], answer: 1, why: 'v = √(2 m g/(ρ C A)). Four times the area under a square root: the speed is halved.' },
  }),
  make('drop-7', 'Foam and gravity', 2, 'Hit the five targets with foam balls. The ball drops on its way, so aim above the target.', ['Light ball: 45 m/s', 'Targets 25 to 75 m away', '12 balls'], 'The further the target, the more you lift. At 60 m the ball needs 1.3 s and drops 8.6 m.', {
    seconds: 90, stand: { ...range, yaw: 0 }, wind: calm, ammo: 12, targets: around(range, [[25, -20, 2.4, 1.3], [38, 12, 3, 1.3], [50, -45, 3.5, 1.4], [62, 34, 4, 1.5], [75, -5, 4, 1.7]]),
    question: { text: 'Without air resistance, which launch angle throws a ball furthest over flat ground?', options: ['30°', '45°', '60°', '90°'], answer: 1, why: 'R = u² sin 2θ/g is largest when sin 2θ = 1, so θ = 45°.' },
  }),
  make('drop-8', 'Recoil on ice', 2, 'You stand on a frozen lake, where shoes cannot grip. Every heavy ball pushes you back. Hit all four targets without leaving the ring.', [`You: ${MASS} kg`, 'Ball: 6 kg at 28 m/s', 'Ring: 9 m from the centre', '7 balls'], 'Shoot one way, then the opposite way. The second push cancels the first.', {
    seconds: 80, stand: { ...lake, yaw: 0 }, wind: calm, ammo: 7, heavy: true, ring: { ...lake, r: 9 }, targets: around(lake, [[26, 0, 3, 2], [26, 180, 3, 2], [30, 90, 3, 2], [30, 270, 3, 2]]),
    question: { text: 'You (80 kg) stand at rest on ice and fire a 6 kg ball at 28 m/s. How fast do you slide back?', options: ['0.48 m/s', '2.1 m/s', '28 m/s', 'You do not move'], answer: 1, why: 'Momentum before is zero, so it stays zero: 80 V = 6 × 28, V = 2.1 m/s. The forces on you and on the ball are equal and opposite.' },
  }),
  make('drop-9', 'Moving far away', 2, 'The targets are far away and three of them move. Aim where they will be.', ['Light ball: 45 m/s', 'Targets 60 to 120 m away', '14 balls'], 'Flight time is about distance/speed. A target at 90 m has moved for 2 s when the ball arrives.', {
    seconds: 100, stand: { x: range.x + 20, z: range.z + 30, yaw: 0 }, wind: calm, ammo: 14, targets: around({ x: range.x + 20, z: range.z + 30 }, [[60, -10, 4, 2, [6, 0, 8]], [75, 20, 5, 2.1], [90, -25, 6, 2.4, [8, 0, 10]], [105, 5, 6, 2.6], [120, -14, 9, 2.8, [8, 0, 12]]]),
    question: { text: 'Two balls have the same momentum. One is stopped in 0.1 s, the other in 0.5 s. Which needs the larger force?', options: ['The one stopped in 0.1 s', 'The one stopped in 0.5 s', 'Both the same', 'It depends on the colour of the ball'], answer: 0, why: 'Impulse F t = change of momentum. The same change in a fifth of the time needs five times the force. That is why catching softly hurts less.' },
  }),
  make('drop-10', 'Outrun the storm', 2, 'The storm closes in. Work out how fast you have to be, and get into the safe zone. The river slows you down, the bridge does not.', [`You run ${RUN} m/s`, 'In water 2.6 m/s', 'The zone shrinks for 50 s'], 'The bridge is at the middle of the river, straight ahead and a little to the left.', {
    seconds: 62, stand: { x: 62, z: 112, yaw: -14 }, wind: calm, zone: [{ t: 0, x: 40, z: -30, r: 170 }, { t: 6, x: 40, z: -30, r: 150 }, { t: 50, x: 30, z: -70, r: 26 }, { t: 62, x: 30, z: -70, r: 26 }],
    question: { text: 'The edge of the safe zone will be 180 m from you, and you have 30 s. How fast must you run at least?', options: ['3 m/s', '6 m/s', '9 m/s', '5400 m/s'], answer: 1, why: 'v = d/t = 180/30 = 6 m/s. You run 7 m/s, so there are about 4 s to spare.' },
  }),
  make('drop-11', 'Drop, aim, move', 3, 'Land on the Target Range in a crosswind, hit the five targets, and do it before the storm closes.', ['Wind 5 m/s towards the south', 'Jump from 450 m', '12 balls, light or heavy', 'About 110 s'], 'Land close to the ring: all targets are in reach from there.', {
    seconds: 130, plane: over(range, 450, 45, 5), wind: wind(0, 5), land: { ...range, full: 14, zero: 90 }, ammo: 12,
    targets: around(range, [[30, 10, 3, 1.7], [36, 80, 3, 1.7], [42, 200, 3.5, 1.8, [5, 0, 9]], [46, 290, 3.5, 1.8], [52, -30, 4, 2]]), zone: [{ t: 0, ...range, r: 260 }, { t: 45, ...range, r: 260 }, { t: 120, ...range, r: 30 }],
    question: { text: 'You throw a ball straight up while you slide over ice. Which part of your momentum changes?', options: ['Only the vertical part', 'Only the horizontal part', 'Both parts', 'Neither'], answer: 0, why: 'Momentum is a vector. A vertical push changes only the vertical part, so you keep sliding as before.' },
  }),
  make('drop-12', 'Last one standing', 3, 'Nine rivals, one island, one shrinking zone. Pop their bubbles with foam, stay inside, and finish among the first three.', ['9 rivals with 3-layer bubbles', 'A heavy ball takes two layers and pushes hard', 'The storm drains your bubble'], 'Land away from the others, move early, and shoot from high ground.', battle('solo', 9)),
]

/** A whole battle: the drop, the rivals and the zone. */
function battle(seed: string, bots: number, center: PlaceId = 'meadow', breeze = { x: 3, z: 2 }): Mission {
  const c = at(center)
  return {
    seconds: 185, plane: over(c, 420, 20, 4, 38), wind: wind(breeze.x, breeze.z), ammo: 60, bots, seed,
    zone: [{ t: 0, ...c, r: 330 }, { t: 45, ...c, r: 210 }, { t: 80, x: c.x * 0.8, z: c.z * 0.8, r: 120 }, { t: 100, x: c.x * 0.8, z: c.z * 0.8, r: 120 }, { t: 135, ...c, r: 45 }, { t: 150, ...c, r: 45 }, { t: 180, ...c, r: 12 }],
    question: { text: 'A 6 kg foam ball at 28 m/s hits a rival of 80 kg and sticks for a moment. About how fast is the rival pushed away?', options: ['0.35 m/s', '2 m/s', '14 m/s', '28 m/s'], answer: 1, why: 'Momentum is conserved: 6 × 28 = (80 + 6) V, so V = 1.95 m/s. That is enough to push somebody out of the zone.' },
  }
}

const random = (r: Rng, difficulty: Difficulty): Level<Mission> => {
  if (difficulty === 1) {
    const p = r.pick(PLACES.filter((x) => ['meadow', 'range', 'camp'].includes(x.id))), w = r.int(2, 7), a = r.int(0, 7) * Math.PI / 4, x = Math.round(Math.cos(a) * w * 10) / 10, z = Math.round(Math.sin(a) * w * 10) / 10, t = r.int(4, 8) * 5, right = w * t
    const wrong = [Math.round(t / w), w + t, right * 2].filter((n) => n !== right), options = r.shuffle([...new Set([right, ...wrong])]).map((n) => `${n} m`)
    return make('dropzone-x', `Drop on ${p.name}`, 1, 'Everyone jumps from the same plane. The closest landing wins.', [`Wind ${w} m/s towards the ${compass(x, z)}`, 'Jump from 480 m', 'Full points within 6 m'], 'Steer against the wind.', {
      seconds: 105, plane: over(p, 480, r.int(0, 7) * 45), wind: wind(x, z), land: { x: p.x, z: p.z, full: 6, zero: 80 },
      question: { text: `You hang in the air for ${t} s in this wind of ${w} m/s and do not steer. How far does it carry you?`, options, answer: options.indexOf(`${right} m`), why: `Drift = wind speed × time = ${w} × ${t} = ${right} m.` },
    })
  }
  if (difficulty === 2) {
    const ice = r.int(0, 1) === 1, spot = ice ? lake : range, turn = r.int(0, 359), m = 6, u = 28, M = r.pick([42, 56, 84]), right = m * u / M
    const list = ice ? ([0, 180, 90, 270] as const).map((d) => [r.int(24, 32), turn + d, 3, 2] as [number, number, number, number]) : Array.from({ length: 5 }, (_, k) => [r.int(28, 70), turn + k * r.int(24, 40), r.int(3, 6), 1.7] as [number, number, number, number]), options = r.shuffle([right, right / 2, right * 2, u]).map((n) => `${f(n, 1)} m/s`)
    return make('dropzone-x', ice ? 'Recoil on ice' : 'Target round', 2, ice ? 'Heavy balls only. Hit all four without sliding out of the ring.' : 'Hit all five targets with as few balls as you can.', ice ? ['Ball: 6 kg at 28 m/s', 'Ring: 9 m', '7 balls'] : ['Light ball: 45 m/s', 'Heavy ball: 28 m/s', '12 balls'], 'Opposite shots cancel each other.', {
      seconds: 80, stand: { ...spot, yaw: turn }, wind: calm, ammo: ice ? 7 : 12, targets: around(spot, list), ...(ice && { heavy: true, ring: { ...lake, r: 9 } }),
      question: { text: `A player of ${M} kg at rest on ice fires a ball of ${m} kg at ${u} m/s. How fast does the player slide back?`, options, answer: options.indexOf(`${f(right, 1)} m/s`), why: `${M} V = ${m} × ${u}, so V = ${f(right, 1)} m/s, backwards.` },
    })
  }
  return make('dropzone-x', 'Battle', 3, 'The same nine rivals for everybody. Stay in the zone and pop bubbles.', ['9 rivals', 'The zone shrinks for three minutes'], 'Move early.', battle(String(r.int(1, 1e9)), 9, r.pick(['meadow', 'camp', 'range'] as const), { x: r.int(-4, 4), z: r.int(-4, 4) }))
}

/* ---------- scoring ---------- */
export interface Part { name: string; got: number; weight: number; ok: boolean; text: string }
/** What each objective was worth. The overlay and the result screen show the same list. */
export const parts = (m: Mission, s: State): Part[] => {
  const out: Part[] = [], alive = s.phase !== 'out'
  if (m.land) {
    const l = s.landing, high = !m.land.above || (l !== null && l.y >= m.land.above), got = l && high && l.speed <= FALL.soft ? near(l.far, m.land.full, m.land.zero) : 0
    out.push({ name: 'Landing', got, weight: 3, ok: got >= 50, text: !l ? 'Not landed' : l.speed > FALL.soft ? `Hit the ground at ${f(l.speed, 0)} m/s` : !high ? 'Not on the roof' : `${f(l.far, 1)} m from the centre` })
    if (m.land.fastest) { const ok = s.fastest >= m.land.fastest; out.push({ name: 'Terminal speed', got: ok ? 100 : 0, weight: 1, ok, text: `Fastest ${f(s.fastest, 0)} m/s of ${m.land.fastest}` }) }
    if (m.land.before) { const ok = Boolean(l && l.t <= m.land.before); out.push({ name: 'Time', got: ok ? 100 : 0, weight: 1, ok, text: l ? `Down after ${f(l.t, 0)} s of ${m.land.before}` : 'Not landed' }) }
  }
  if (m.targets) out.push({ name: 'Targets', got: s.hits / m.targets.length * 100, weight: 3, ok: s.hits >= m.targets.length - (m.targets.length > 4 ? 1 : 0), text: `${s.hits} of ${m.targets.length}` })
  if (m.zone && !m.bots) out.push({ name: 'Bubble', got: alive ? Math.max(0, s.shield) : 0, weight: 2, ok: alive, text: alive ? `${f(Math.max(0, s.shield), 0)}% left` : 'Caught by the storm' })
  if (m.bots) {
    const place = alive ? s.place : Math.max(4, s.place)
    out.push({ name: 'Place', got: (1 - (place - 1) / m.bots) * 100, weight: 3, ok: alive && place <= 3, text: `Number ${place} of ${m.bots + 1}` }, { name: 'Foam hits', got: Math.min(100, s.hits / 5 * 100), weight: 1, ok: true, text: `${s.hits} hits, ${s.knocked} bubbles popped` })
  }
  if (m.ring) out.push({ name: 'In the ring', got: alive ? 100 : 0, weight: 1, ok: alive, text: alive ? 'Stayed inside' : 'Slid out' })
  return out
}
const explain = (m: Mission, s: State): string[] => {
  const out: string[] = [], w = windAt(m, 100), blow = Math.hypot(w.x, w.z)
  if (s.openedAt !== null && s.landing) { const t = s.landing.t - s.openedAt, fell = s.openedY! - s.landing.y; out.push(`Free fall reached ${f(s.fastest, 0)} m/s. Under the canopy you fell ${f(fell, 0)} m in ${f(t, 0)} s: ${f(fell / t, 1)} m/s on average, because the canopy meets about ${f((FALL.flat / FALL.chute) ** 2, 0)} times as much drag at the same speed.`); if (blow) out.push(`In those ${f(t, 0)} s a wind of ${f(blow, 0)} m/s moves the air by ${f(blow * t, 0)} m. You had to fly that distance against it.`) }
  else if (s.landing) out.push(`Without a canopy you hit the ground at ${f(s.landing.speed, 0)} m/s. Weight and drag balance at about ${FALL.flat} m/s for a falling person, but at only ${FALL.chute} m/s under a canopy.`)
  if (s.shots) { const h = FOAM[m.heavy ? 1 : 0]; out.push(`Recoil: ${h.mass} kg × ${h.speed} m/s = ${f(h.mass * h.speed, 0)} kg·m/s forward, so you get ${f(h.mass * h.speed, 0)} kg·m/s backward: ${f(h.mass * h.speed / MASS, 2)} m/s for ${MASS} kg.`) }
  if (m.targets) { const g = m.targets[0], from = m.stand ?? m.land!, far = Math.hypot(g.x - from.x, g.z - from.z), u = FOAM[m.heavy ? 1 : 0].speed, a = aimAngle(u, far, g.y - (footY(from) + EYE)); if (a !== null) { const t = far / (u * Math.cos(a * Math.PI / 180)); out.push(`First target, ${f(far, 0)} m away: the ball flies ${f(t, 1)} s and drops ½ g t² = ${f(G * t * t / 2, 1)} m, so you aim ${f(a, 1)}° up.`) } }
  if (m.zone && !m.bots && m.stand) out.push(`From the start to the last zone it is about ${f(Math.hypot(m.stand.x - BRIDGE.x, m.stand.z - BRIDGE.z) + Math.hypot(BRIDGE.x - m.zone.at(-1)!.x, BRIDGE.z - m.zone.at(-1)!.z) - m.zone.at(-1)!.r, 0)} m over the bridge. At ${RUN} m/s that takes ${f((Math.hypot(m.stand.x - BRIDGE.x, m.stand.z - BRIDGE.z) + Math.hypot(BRIDGE.x - m.zone.at(-1)!.x, BRIDGE.z - m.zone.at(-1)!.z) - m.zone.at(-1)!.r) / RUN, 0)} s.`)
  return out
}
const footY = (p: { x: number; z: number }) => Math.max(0, height(p.x, p.z))

/** The first number of a move is the answer to the question, the rest is the log of the controls. */
export const result = (m: Mission, move: number[]): Verdict & { state: State; right: boolean; parts: Part[] } => {
  const state = replay(m, move.slice(1)), list = parts(m, state), right = move[0] === m.question.answer, play = list.reduce((s, p) => s + p.got * p.weight, 0) / list.reduce((s, p) => s + p.weight, 0)
  const solved = move.length > 1 && state.phase !== 'out' && list.every((p) => p.ok)
  return { state, right, parts: list, score: move.length > 1 ? Math.round(play * 0.8 + (right ? 20 : 0)) : 0, solved, headline: solved ? 'Mission complete' : state.phase === 'out' ? state.why : list.find((p) => !p.ok)?.name === 'Landing' ? 'Too far from the ring' : 'Not all objectives met', lines: [`${m.question.text} ${m.question.options[m.question.answer]}. ${m.question.why}`, ...explain(m, state)] }
}

export const dropzone: TopicGame<Mission> = {
  id: 'dropzone', name: 'DropZone', topic: 'laws.newton-s-laws-and-momentum', tagline: 'Jump, land, aim and outrun the storm. Every move is real physics.', run: 'Jump in', action: true,
  goals: ['Explain terminal velocity and what a parachute changes', 'Add your own velocity and the wind', 'Predict recoil from momentum', 'Aim a projectile at a distance'],
  ideas: [
    { title: 'Falling, and then not faster', text: 'Gravity adds 9.8 m/s every second. Drag grows with the square of the speed. When both are equal, the speed stays: about 50 m/s in free fall, about 7 m/s under a canopy.' },
    { title: 'The wind is a second velocity', text: 'Your velocity over the ground is your flight through the air plus the wind, added as arrows. A long time in the air means a long drift.' },
    { title: 'Every push has a partner', text: 'The ball goes forward with momentum m·u, so you get the same momentum backward. On grass your shoes stop you. On ice nothing does.' },
  ],
  how: ['Answer one question before you jump. It is about the numbers of this round, and gives 20 of the 100 points.', 'Jump, steer, and open the parachute with the same button.', 'On the ground: move, aim, fire. Brace yourself to take the recoil.', 'Stay inside the blue wall. Outside, the storm drains your bubble.'],
  formulas: [['v = √(2 m g/(ρ C A))', 'terminal velocity'], ['v(ground) = v(air) + v(wind)', 'as vectors'], ['m u = M V', 'recoil'], ['R = u² sin 2θ/g', 'range on flat ground'], ['F t = Δp', 'impulse']],
  levels: LEVELS, make: random, controls: () => [],
  legal: (m, move) => Number.isInteger(move[0]) && move[0] >= 0 && move[0] < m.question.options.length && legalLog(m, move.slice(1)),
  judge: (m, move) => { const { score, solved, headline, lines } = result(m, move); return { score, solved, headline, lines } },
}
