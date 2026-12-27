import { describe, expect, test } from 'vitest'
import { CAR_SETUP, hitBarrier, newCar, stepCar, type CarInput } from '../src/jeeverse/sim/car'
import * as chem from '../src/jeeverse/sim/chemistry'
import { needed, scoreBraking, scoreConstantAcceleration, scoreConstantVelocity, stoppingDistance, VR2, VR3, type DriveSample } from '../src/jeeverse/sim/driving'
import { add, bandCurrent, newBoat, RR2, RR3, RR4, rr1Time, rr2Drift, rr3Angle, rr4Angle, scoreCrossing, stepBoat, straightAcross, type BoatSample, type Vec } from '../src/jeeverse/sim/river'
import { Road } from '../src/jeeverse/sim/road'

const DT = 1 / 120
const pedal = (over: Partial<CarInput> = {}): CarInput => ({ throttle: 0, brake: 0, steer: 0, handbrake: false, ...over })
const drive = (v0: number, input: CarInput, setup = CAR_SETUP, until: (c: { v: number; z: number }) => boolean = () => false, max = 60) => {
  const car = newCar(0, 0, 0, v0), log: DriveSample[] = []
  for (let t = 0; t < max; t += DT) {
    log.push({ t, v: car.v, a: car.a, d: car.z, x: car.x, z: car.z })
    if (until(car)) break
    stepCar(car, input, setup, 0, DT)
  }
  return { car, log }
}

describe('car physics', () => {
  test('a steady pedal gives uniform acceleration that obeys all three equations of motion', () => {
    const { car, log } = drive(10, pedal({ throttle: 1 }), { ...CAR_SETUP, drive: 3 }, () => false, 5)
    const t = log.length * DT
    expect(car.v).toBeCloseTo(10 + 3 * t, 3)
    expect(car.z).toBeCloseTo(10 * t + 1.5 * t * t, 2)
    expect(car.v ** 2).toBeCloseTo(100 + 6 * car.z, 1)
  })
  test('braking stops in v²/2a and never reverses the car', () => {
    for (const task of VR3) {
      const { car } = drive(task.u, pedal({ brake: 1 }), { ...CAR_SETUP, brake: task.decel, coast: 0 }, (c) => c.v === 0)
      expect(car.z).toBeCloseTo(stoppingDistance(task), 0)
      expect(car.v).toBe(0)
    }
  })
  test('a lifted pedal slows the car, a slope changes its acceleration', () => {
    expect(drive(20, pedal(), CAR_SETUP, () => false, 2).car.v).toBeCloseTo(19, 1)
    const car = newCar(0, 0, 0, 20)
    stepCar(car, pedal({ throttle: 0.5 }), CAR_SETUP, 0.05, DT)
    expect(car.a).toBeCloseTo(3 - 9.8 * 0.05, 2)
  })
  test('steering right turns right, and barriers slow the car and keep it on the road', () => {
    const car = newCar(0, 0, 0, 15)
    for (let i = 0; i < 120; i++) stepCar(car, pedal({ steer: 1 }), CAR_SETUP, 0, DT)
    expect(car.x).toBeLessThan(-1)                   // facing +z, right is −x
    const road = new Road([[0, -50], [0, 200]])
    const p = road.project(car.x - 9, car.z)
    expect(p.lateral).toBeGreaterThan(7)
    car.x -= 9
    const lost = hitBarrier(car, p.lateral, 7, p.tx, p.tz)
    expect(lost).toBeGreaterThan(0)
    expect(road.project(car.x, car.z).lateral).toBeCloseTo(7, 1)
  })
})

describe('road', () => {
  test('arc length and projection agree', () => {
    const road = new Road([[0, 0], [60, 80], [160, 90], [220, 200]])
    for (const s of [10, 90, 170]) {
      const p = road.at(s, 3)
      const q = road.project(p.x, p.z)
      expect(q.s).toBeCloseTo(s, 0)
      expect(q.lateral).toBeCloseTo(3, 1)
    }
  })
})

describe('driving missions', () => {
  const steady = (v: number) => Array.from({ length: 301 }, (_, i): DriveSample => ({ t: (i / 300) * (600 / v), v, a: 0, d: i * 2, x: 0, z: i * 2 }))
  test('constant velocity: perfect is 100, the wrong velocity is not a medal', () => {
    expect(scoreConstantVelocity(steady(20), 30, { hits: 0, missed: 0 }).score).toBe(100)
    expect(scoreConstantVelocity(steady(26), 23, { hits: 0, missed: 0 }).score).toBeLessThan(50)
    expect(scoreConstantVelocity(steady(20), 12, { hits: 2, missed: 0 }).score).toBeLessThan(85)
  })
  test('constant acceleration: the calculated setting wins gold, a guess does not', () => {
    const play = (set: number[]) => scoreConstantAcceleration(VR2.map((z, i) => drive(z.u, pedal({ throttle: 1 }), { ...CAR_SETUP, drive: set[i] }, (c) => c.z >= z.s).log), set, { hits: 0, missed: 0 })
    expect(VR2.map(needed)).toEqual([1.5, 3.5])
    expect(play([1.5, 3.5]).score).toBeGreaterThanOrEqual(97)
    expect(play([3, 2]).score).toBeLessThan(60)
  })
  test('braking: stopping on the line scores, the barrier does not', () => {
    const runs = VR3.map((t) => ({ run: drive(t.u, pedal({ brake: 1 }), { ...CAR_SETUP, brake: t.decel, coast: 0 }, (c) => c.v === 0).log, gap: 0.5, crashed: false }))
    expect(scoreBraking(runs, [25, 90], { hits: 0, missed: 0 }).score).toBeGreaterThanOrEqual(97)
    expect(scoreBraking(runs.map((r) => ({ ...r, gap: -6, crashed: true })), [25, 90], { hits: 0, missed: 0 }).score).toBeLessThan(50)
  })
})

describe('river physics', () => {
  const cross = (phi: number, top: number, width: number, current: (y: number) => number) => {
    const b = newBoat(0, 0, phi, top), log: BoatSample[] = []
    for (let t = 0; b.y < width; t += DT) {
      const c: Vec = [current(b.y), 0]
      log.push({ t, x: b.x, y: b.y, phi: b.phi, water: [...b.water], current: c, ground: add(b.water, c) })
      stepBoat(b, { throttle: 1, reverse: 0, steer: 0 }, top, c, DT)
    }
    return log
  }
  const end = (l: BoatSample[]) => l[l.length - 1]
  test('straight across: time W/v and drift uW/v', () => {
    const l = cross(0, RR2.top, RR2.width, () => RR2.u)
    expect(end(l).t).toBeCloseTo(20, 1)
    expect(end(l).x).toBeCloseTo(rr2Drift, 0)
    expect(scoreCrossing(l, 60, { hits: 0 }).score).toBeGreaterThanOrEqual(98)
  })
  test('30° upstream cancels a 3 m/s current for a 6 m/s boat, and takes longer', () => {
    expect(rr3Angle).toBeCloseTo(30, 5)
    const l = cross(straightAcross(6, 3), RR3.top, RR3.width, () => 3)
    expect(end(l).x).toBeCloseTo(0, 1)
    expect(end(l).t).toBeCloseTo(120 / Math.sqrt(27), 1)
  })
  test('in a banded current one steady angle still lands opposite', () => {
    expect(rr4Angle).toBeCloseTo(30, 5)
    expect(Math.abs(end(cross((rr4Angle * Math.PI) / 180, RR4.top, RR4.width, bandCurrent)).x)).toBeLessThan(1.5)
  })
  test('the round trip takes 15 s + 33 s, and a boat without power moves with the water', () => {
    expect(rr1Time).toBe(48)
    const b = newBoat(0, 0, 0)
    for (let i = 0; i < 240; i++) stepBoat(b, { throttle: 0, reverse: 0, steer: 0 }, 6, [3, 0], DT)
    expect(b.x).toBeCloseTo(6, 3)
    expect(b.y).toBeCloseTo(0, 6)
  })
})

describe('chemistry engine', () => {
  const mix = (...parts: chem.Mix[]) => { const m = chem.emptyMix(); parts.forEach((p) => chem.pourInto(m, p)); return m }
  const settle = (m: chem.Mix, seconds = 120) => { for (let t = 0; t < seconds; t += 0.05) chem.react(m, 0.05, true) }
  const mol = (m: chem.Mix, s: chem.Species) => m.n[s] ?? 0

  test('pH of pure solutions matches textbook values', () => {
    const pH = (id: chem.ReagentId, M: number) => chem.pHOf(chem.solution(id, M, 50))
    expect(pH('HCl', 0.1)).toBeCloseTo(1, 1)
    expect(pH('NaOH', 0.1)).toBeCloseTo(13, 1)
    expect(pH('CH3COOH', 0.1)).toBeCloseTo(2.87, 1)
    expect(pH('NH3', 0.1)).toBeCloseTo(11.13, 1)
    expect(pH('NaCl', 1)).toBeCloseTo(7, 2)
    expect(pH('H2SO4', 0.1)).toBeLessThan(1)
    expect(pH('water', 1)).toBeCloseTo(7, 5)
  })
  test('titration: neutral at equivalence for strong pairs, basic for a weak acid, pKa at half way', () => {
    expect(chem.pHOf(mix(chem.solution('HCl', 0.5, 40), chem.solution('NaOH', 1, 20)))).toBeCloseTo(7, 2)
    expect(chem.pHOf(mix(chem.solution('H2SO4', 0.5, 20), chem.solution('NaOH', 1, 20)))).toBeGreaterThan(6.9)
    expect(chem.pHOf(mix(chem.solution('CH3COOH', 0.2, 50), chem.solution('NaOH', 0.2, 50)))).toBeCloseTo(8.87, 1)
    expect(chem.pHOf(mix(chem.solution('CH3COOH', 0.2, 50), chem.solution('NaOH', 0.2, 25)))).toBeCloseTo(4.75, 1)
  })
  test('neutralisation heat: 50 mL each of 1 M HCl and NaOH warms by about 6.8 °C', () => {
    expect(mix(chem.solution('HCl', 1, 50), chem.solution('NaOH', 1, 50)).temperature - 25).toBeCloseTo(6.83, 1)
    const small = mix(chem.solution('HCl', 1, 50))   // the same heat when poured slowly
    for (let i = 0; i < 100; i++) chem.pourInto(small, chem.solution('NaOH', 1, 0.5))
    expect(small.temperature - 25).toBeCloseTo(6.83, 1)
  })
  test('precipitates form only past Ksp, conserve matter, and spectators stay dissolved', () => {
    const m = mix(chem.solution('PbNO32', 0.1, 20), chem.solution('KI', 0.2, 20))
    expect(chem.precipitates(m).map((s) => s.id)).toEqual(['PbI2'])
    expect(m.salts.PbI2! + mol(m, 'Pb')).toBeCloseTo(0.002, 9)
    expect(mol(m, 'K')).toBeCloseTo(0.004, 9)
    const c = chem.concentration(m, 'Pb') * chem.concentration(m, 'I') ** 2
    expect(c / 9.8e-9).toBeCloseTo(1, 2)
    expect(chem.precipitates(mix(chem.solution('NaCl', 0.1, 20), chem.solution('KNO3', 0.1, 20)))).toEqual([])
    expect(chem.precipitates(mix(chem.solution('PbNO32', 0.005, 20), chem.solution('NaCl', 0.005, 20)))).toEqual([])
    expect(chem.precipitates(mix(chem.solution('CuSO4', 0.1, 20), chem.solution('NaOH', 0.1, 20))).map((s) => s.id)).toEqual(['CuOH2'])
    expect(mix(chem.solution('CuSO4', 0.1, 20), chem.solution('NaOH', 0.1, 20)).salts.CuOH2).toBeCloseTo(0.001, 5)
  })
  test('dilution conserves moles: M₁V₁ = M₂V₂', () => {
    const m = mix(chem.solution('CuSO4', 1, 20), chem.solution('water', 0, 80))
    expect(chem.concentration(m, 'Cu')).toBeCloseTo(0.2, 9)
    expect(chem.look(m).color[0]).toBeGreaterThan(chem.look(chem.solution('CuSO4', 1, 20)).color[0])
  })
  test('ammonium nitrate cools, calcium chloride warms, by nΔH/mc', () => {
    const cold = chem.solution('water', 0, 100)
    chem.addSolid(cold, 'NH4NO3', 16)
    settle(cold)
    expect(cold.temperature - 25).toBeCloseTo(-((16 / 80.04) * 25700) / (116 * 4.18), 1)
    const hot = chem.solution('water', 0, 100)
    chem.addSolid(hot, 'CaCl2', 11.1)
    settle(hot)
    expect(hot.temperature - 25).toBeCloseTo(((11.1 / 110.98) * 81300) / (111.1 * 4.18), 1)
  })
  test('hydrogencarbonate with acid gives CO₂ in a 1:1 ratio and stops at the limiting reagent', () => {
    const m = chem.solution('HCl', 1, 50)
    chem.addSolid(m, 'NaHCO3', 8.401)
    settle(m, 200)
    expect(m.gas.CO2).toBeCloseTo(0.05, 3)
    expect(m.temperature).toBeLessThan(25)
    const mg = chem.solution('HCl', 1, 50)
    chem.addSolid(mg, 'Mg', 0.2431)
    settle(mg, 200)
    expect(mg.gas.H2).toBeCloseTo(0.01, 4)
  })
  test('pouring out takes a fair share and loses nothing', () => {
    const m = mix(chem.solution('AgNO3', 0.1, 30), chem.solution('NaCl', 0.1, 30))
    const before = mol(m, 'Ag') + m.salts.AgCl!
    const half = chem.draw(m, 30)
    expect(half.volume).toBe(30)
    expect(mol(m, 'Ag') + m.salts.AgCl! + mol(half, 'Ag') + half.salts.AgCl!).toBeCloseTo(before, 12)
  })
})
