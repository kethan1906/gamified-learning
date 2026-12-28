/** Everything that pays XP outside the chapter quizzes, and the evidence that mastery is worked out from. */
import { COIN_RATE } from '../shared/progression'
import type { Db } from './db'

export type Source = 'game' | 'paper' | 'revision' | 'match' | 'cup' | 'topic'
export const createRewards = (db: Db, now: () => Date) => ({
  /**
   * Pay a reward once. A key that has been paid before is only topped up to a higher amount, so replaying a level for a
   * better score pays the difference and repeating it pays nothing. Returns the XP that was added.
   */
  async pay(userId: number, reward: string, source: Source, xp: number, day: string): Promise<number> {
    if (xp <= 0) return 0
    const top = `${reward}+`
    const { n, paid } = (await db.get<{ n: number; paid: number }>('SELECT COUNT(*) AS n, COALESCE(SUM(xp), 0) AS paid FROM xp_events WHERE user_id = ? AND (reward = ? OR substr(reward, 1, ?) = ?)', userId, reward, top.length, top))!
    if (xp <= paid) return 0
    // The difference is a row of its own, so each part counts on the day it was earned.
    await db.run('INSERT INTO xp_events (user_id, reward, source, xp, day, at) VALUES (?, ?, ?, ?, ?, ?)', userId, n ? `${top}${n}` : reward, source, xp - paid, day, now().toISOString())
    return xp - paid
  },
  async evidence(userId: number, unit: string, source: string, ref: string, score: number, weight: number, day: string) {
    await db.run('INSERT INTO evidence (user_id, unit, source, ref, score, weight, day, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', userId, unit, source, ref, score, weight, day, now().toISOString())
  },
  async coins(userId: number, totalXp: number) {
    return Math.floor(totalXp / COIN_RATE) - (await db.get<{ n: number }>('SELECT COALESCE(SUM(coins), 0) AS n FROM coin_spends WHERE user_id = ?', userId))!.n
  },
})
export type Rewards = ReturnType<typeof createRewards>

/** Mastery of one unit from its latest 20 results, newest last. A few early answers count for less than a full record,
 *  because the average is pulled towards zero until about eight results are in. */
export const masteryOf = (rows: { score: number; weight: number }[]) => {
  const last = rows.slice(-20), total = last.reduce((s, r) => s + r.weight, 0)
  if (!total) return null
  const average = last.reduce((s, r) => s + r.score * r.weight, 0) / total
  return Math.round(100 * average * Math.min(1, total / 8))
}
