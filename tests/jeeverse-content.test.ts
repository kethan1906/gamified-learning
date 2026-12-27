import { describe, expect, test } from 'vitest'
import { deriveProgress, EMPTY_SAVE, levelAt, mergeSaves, MISSION_IDS, missionXp, type Run, type Save, xpForLevel } from '../shared/jeeverse'
import { MISSIONS } from '../src/jeeverse/learning/content'

const run = (mission: Run['mission'], score: number, day = '2027-01-05', id = `${mission}-${score}-${day}`): Run => ({ id, mission, score, time: 30, day, at: `${day}T10:00:00.000Z` })
const save = (...runs: Run[]): Save => ({ runs, solved: [] })

describe('missions', () => {
  test('every mission has a briefing, a dial that does not start at the answer, and two sound questions', () => {
    const answers: Record<string, number[]> = { vr1: [30], vr2: [1.5, 3.5], vr3: [25, 90], vr4: [500], rr1: [48], rr2: [60], rr3: [0, 30], rr4: [30], lab1: [25], lab2: [40], lab3: [20], lab4: [15, 12.9] }
    for (const id of MISSION_IDS) {
      const m = MISSIONS[id]
      m.dials.forEach((d, i) => {
        const a = answers[id][i]
        expect(a, id).toBeGreaterThanOrEqual(d.min)
        expect(a).toBeLessThanOrEqual(d.max)
        expect(Math.abs((a - d.min) / d.step - Math.round((a - d.min) / d.step)), `${id}: the answer can be dialled in`).toBeLessThan(1e-6)
        expect(Math.abs(d.start - a), `${id}: the dial must not give the answer away`).toBeGreaterThan(d.step * 3)
      })
      expect(m.questions.map((q) => q.id)).toEqual([`${id}-q1`, `${id}-q2`])
      m.questions.forEach((q) => { expect(new Set(q.options).size).toBe(4); expect(q.options[q.answer]).toBeTruthy() })
    }
  })
})

describe('mission progression', () => {
  test('medals unlock the next mission, a poor run does not', () => {
    expect(deriveProgress(EMPTY_SAVE, '2027-01-05').unlocked).toMatchObject({ vr1: true, vr4: false, vr2: true, rr1: true, rr2: false, lab1: true })
    expect(deriveProgress(save(run('rr1', 49)), '2027-01-05').unlocked.rr2).toBe(false)
    expect(deriveProgress(save(run('rr1', 50)), '2027-01-05').unlocked.rr2).toBe(true)
  })
  test('replays pay only for improvement', () => {
    const day = '2027-01-05', other = '2027-02-20'
    const base = deriveProgress(save(run('vr1', 60, day)), other).xp
    expect(deriveProgress(save(run('vr1', 60, day), run('vr1', 40, '2027-01-09')), other).xp).toBe(base)
    expect(deriveProgress(save(run('vr1', 60, day), run('vr1', 80, '2027-01-09')), other).xp - base).toBe(missionXp(80) - missionXp(60))
  })
  test('levels, streaks and merging', () => {
    expect([1, 2, 3, 4].map(xpForLevel)).toEqual([0, 100, 250, 450])
    expect(levelAt(249).level).toBe(2)
    const s = save(run('vr1', 60, '2027-01-03'), run('vr1', 61, '2027-01-04'), run('vr1', 62, '2027-01-05'))
    expect(deriveProgress(s, '2027-01-05')).toMatchObject({ streak: 3, achievements: expect.arrayContaining(['streak3']) })
    expect(deriveProgress(s, '2027-01-07').streak).toBe(0)
    expect(mergeSaves(s, save(s.runs[0], run('rr1', 90)))).toMatchObject({ runs: { length: 4 } })
  })
})
