import { describe, expect, test } from 'vitest'
import { finalScore, gameById, legalMove, LIVE, seededLevel, TOPIC_GAMES } from '../shared/games'
import { arcAt, EARTH, fieldPath, GM, imageAt, orbitOf, solveCircuit } from '../shared/games/physics'
import { offspring } from '../shared/games/biology'
import { transcribe, translate } from '../shared/games/life'
import { beamRadius, loopHeight, loopSpeed2, swingTime } from '../shared/games/motion'
import { cellVolts, doseLeft } from '../shared/games/reactions'
import { areaOf, curveName, eccentricity, LANDS } from '../shared/games/space'
import { rng } from '../shared/random'
import { topicById, UNITS, unitsFor } from '../shared/syllabus'

describe('syllabus index', () => {
  test('has the number of units in the official documents', () => {
    expect((['physics', 'chemistry', 'mathematics'] as const).map((s) => unitsFor('jee', s).length)).toEqual([20, 20, 14])
    expect((['physics', 'chemistry', 'biology'] as const).map((s) => unitsFor('neet', s).length)).toEqual([20, 20, 10])
    expect(unitsFor('neet', 'mathematics')).toHaveLength(0)
  })
  test('ids are unique, and every topic has a designed experience', () => {
    const topics = UNITS.flatMap((u) => u.topics)
    expect(new Set(topics.map((t) => t.id)).size).toBe(topics.length)
    topics.forEach((t) => expect(t.plan?.length, t.id).toBeGreaterThan(10))
  })
  test('every live game points at a real topic', () => Object.keys(LIVE).forEach((id) => expect(topicById.has(id), id).toBe(true)))
})

describe('topic games', () => {
  for (const g of TOPIC_GAMES) {
    test(`${g.name}: every level can be solved with a legal move, and not by leaving the controls alone`, () => {
      expect(g.levels.length).toBeGreaterThanOrEqual(5)
      for (const level of g.levels) {
        expect(legalMove(g, level, level.solution), `${level.id} ${level.solution}`).toBe(true)
        const v = g.judge(level.data, level.solution)
        expect(v.score, `${level.id}: ${v.lines.join(' | ')}`).toBeGreaterThanOrEqual(95)
        expect(v.lines.length).toBeGreaterThan(1)
        const idle = g.controls(level.data).map((c) => c.start)
        if (legalMove(g, level, idle)) expect(g.judge(level.data, idle).solved, `${level.id} idle`).toBe(false)
      }
    })
    test(`${g.name}: made-up levels are solvable at every difficulty`, () => {
      for (const d of [1, 2, 3] as const) for (let i = 0; i < 150; i++) {
        const level = seededLevel(g, `seed-${i}`, d)
        expect(legalMove(g, level, level.solution), `${g.id} ${d} ${i}: ${level.solution}`).toBe(true)
        expect(g.judge(level.data, level.solution).score, `${g.id} ${d} ${i}: ${JSON.stringify(level.data)} ${level.solution}`).toBeGreaterThanOrEqual(90)
        expect(seededLevel(g, `seed-${i}`, d)).toEqual(level)
      }
    })
  }
  test('impossible moves are refused', () => {
    const g = gameById.get('arc')!, level = g.levels[0]
    for (const bad of [[], [21], [21, 999], [30, 45], [NaN, 45], [21, 40, 1]]) expect(legalMove(g, level, bad), String(bad)).toBe(false)
  })
  test('later tries and hints lower the score, never below zero', () => {
    expect([finalScore(100, 1, 0), finalScore(100, 2, 0), finalScore(100, 3, 1), finalScore(10, 9, 3)]).toEqual([100, 85, 60, 0])
  })
})

describe('the physics behind the games', () => {
  test('projectile: 45° goes farthest on level ground', () => {
    const range = (a: number) => { let x = 1; while (arcAt(20, a, x) > 0) x += 0.01; return x }
    expect(range(45)).toBeCloseTo(400 / 9.8, 1)
    expect(range(30)).toBeCloseTo(range(60), 1)
  })
  test('orbit: a circular orbit stays circular, and √2 times its speed escapes', () => {
    const v = Math.sqrt(GM / 10), o = orbitOf(10, v)
    expect(o.low).toBeCloseTo(10, 6); expect(o.high).toBeCloseTo(10, 6)
    expect(orbitOf(10, v * Math.SQRT2 * 1.0001).high).toBe(Infinity)
    expect(orbitOf(EARTH, Math.sqrt(GM / EARTH)).period).toBeCloseTo(1.41, 1)     // 84 minutes at the surface
  })
  test('field: the path matches a step by step simulation', () => {
    const d = { q: -2, m: 1, v: 4, length: 0.6, gap: 0.4, drift: 0.8, aim: 0, gravity: true }, p = fieldPath(d, 3000)
    let y = 0, vy = 0; const dt = 1e-6
    for (let t = 0; t < (d.length + d.drift) / d.v; t += dt) { const a = t < d.length / d.v ? p.a : -9.8; vy += a * dt; y += vy * dt }
    expect(p.end).toBeCloseTo(y, 3)
  })
  test("circuit: Kirchhoff's laws hold", () => {
    const s = solveCircuit({ layout: 'mixed', emf: 12, r: 1, fixed: [], want: 'current', value: 0 }, [3, 3, 6])
    expect(s.I).toBeCloseTo(2, 9)
    expect(s.currents[1] + s.currents[2]).toBeCloseTo(s.I, 9)
    expect(s.I * 1 + s.currents[0] * 3 + s.currents[1] * 3).toBeCloseTo(12, 9)
  })
  test('lens: object at 2f gives an image at 2f, and inside f a virtual one', () => { expect(imageAt(40, 20)).toBe(40); expect(imageAt(10, 20)).toBeLessThan(0) })
  test('genes: two double hybrids give 9 : 3 : 3 : 1', () => {
    const kids = offspring('RrYy', 'RrYy'), count = (r: boolean, y: boolean) => kids.filter((g) => g.slice(0, 2).includes('R') === r && g.slice(2).includes('Y') === y).length
    expect([count(true, true), count(true, false), count(false, true), count(false, false)]).toEqual([9, 3, 3, 1])
  })
  test('random numbers are even enough to shuffle fairly', () => {
    const r = rng('fair'), n = [0, 0, 0, 0]
    for (let i = 0; i < 4000; i++) n[r.int(0, 3)]++
    n.forEach((x) => expect(Math.abs(x - 1000)).toBeLessThan(120))
  })
})

describe('the science behind the newer games', () => {
  test('loop: without friction the least height is 2.5 R', () => { expect(loopHeight({ R: 10, v0: 0, loss: 0, press: 0 })).toBeCloseTo(25, 9); expect(loopSpeed2({ R: 10, v0: 0, loss: 0, press: 0 }, 25, 20)).toBeCloseTo(98, 9) })
  test('pendulum: a seconds pendulum on Earth is 0.993 m long', () => expect(swingTime(0.99295, 9.8)).toBeCloseTo(2, 3))
  test('beam: a proton at 10⁵ m/s in 1 T turns with 1.04 mm', () => expect(beamRadius(1.00728, 1, 1, 1) * 10).toBeCloseTo(1.044, 2))
  test('battery: standard cells', () => { expect(cellVolts(2, 5)).toBeCloseTo(1.1, 9); expect(cellVolts(5, 6)).toBeCloseTo(0.46, 9) })
  test('dose: three half-lives leave an eighth', () => expect(doseLeft({ ask: 'time', half: 4, start: 400, target: 0, twice: false, k: false, after: 0 }, 12)).toBeCloseTo(50, 9))
  test('conic: a cut parallel to the side is a parabola', () => { expect(eccentricity(30, 60)).toBeCloseTo(1, 9); expect([0, 0.5, 1, 1.2].map(curveName)).toEqual(['circle', 'ellipse', 'parabola', 'hyperbola']) })
  test('area: the shortcut agrees with adding strips', () => {
    for (const land of Object.keys(LANDS) as (keyof typeof LANDS)[]) { const b = LANDS[land].max * 0.8, n = 20_000; let sum = 0; for (let i = 0; i < n; i++) sum += LANDS[land].y((i + 0.5) * b / n) * b / n; expect(areaOf({ land, from: 0 }, b), land).toBeCloseTo(sum, 3) }
  })
  test('genes: the code table has 61 codons for amino acids and 3 stops', () => {
    const all = ['U', 'C', 'A', 'G'].flatMap((a) => ['U', 'C', 'A', 'G'].flatMap((b) => ['U', 'C', 'A', 'G'].map((c) => a + b + c)))
    expect(all.filter((c) => translate(c) === 'Stop').sort()).toEqual(['UAA', 'UAG', 'UGA'])
    expect(['AUG', 'UGG', 'GAG', 'GUG', 'AAA', 'CAC', 'AUA'].map(translate)).toEqual(['Met', 'Trp', 'Glu', 'Val', 'Lys', 'His', 'Ile'])
    expect(new Set(all.map(translate)).size).toBe(21); expect(transcribe('TAC')).toBe('AUG')
  })
})
