/** Best scores of guests. Signed-in students have theirs on the server. */
import type { GameProgress } from '../../shared/types'
import { Store } from '../jeeverse/core/store'

export const guest = new Store<{ best: Record<string, { best: number; solved: boolean }> }>({ best: {} }, 'jeeverse-topics')
export const recordGuest = (level: string, score: number, solved: boolean) => guest.set((s) => { const old = s.best[level]; return { best: { ...s.best, [level]: { best: Math.max(score, old?.best ?? 0), solved: solved || (old?.solved ?? false) } } } })
export const guestGames = (best: Record<string, { best: number; solved: boolean }>): GameProgress[] => {
  const by = new Map<string, GameProgress>()
  for (const [level, b] of Object.entries(best)) { const first = level.split('-')[0], game = first === 'drop' ? 'dropzone' : first, g = by.get(game) ?? { game, levels: {} }; g.levels[level] = { ...b, plays: 1 }; by.set(game, g) }
  return [...by.values()]
}
