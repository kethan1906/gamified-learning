/** How far a student is with a topic. Everything comes from solved levels and finished topics; nothing is estimated. */
import { gameById, LIVE, type LiveGame } from '../../shared/games'
import { GAMES as DRIVEN } from '../../shared/jeeverse'
import type { Difficulty } from '../../shared/games/types'
import type { GameProgress, Learning } from '../../shared/types'

export const HARD: Record<Difficulty, { name: string; badge: string }> = { 1: { name: 'Easy', badge: 'easy' }, 2: { name: 'Medium', badge: 'medium' }, 3: { name: 'Hard', badge: 'hard' } }
export type Status = 'new' | 'started' | 'finished'
export interface TopicProgress { game: LiveGame | null; levels: number; solved: number; next: Difficulty | null; status: Status; to: string }

export const progressOf = (games: GameProgress[] | undefined, learning?: Learning) => {
  const by = new Map(games?.map((g) => [g.game, g.levels])), finished = new Set(learning?.topics), hidden = new Set(learning?.hidden)
  return (topic: string): TopicProgress => {
    const live = LIVE[topic], game = live && !hidden.has(live.id) ? live : null, all = game?.topicGame ? gameById.get(game.id)!.levels : [], done = by.get(game?.id ?? '') ?? {}
    const solved = all.filter((l) => done[l.id]?.solved).length, open = all.find((l) => !done[l.id]?.solved)
    return { game, levels: all.length || (game ? DRIVEN.find((g) => g.id === game.id)?.missions.length ?? 0 : 0), solved, next: open?.difficulty ?? null, status: finished.has(topic) ? 'finished' : solved ? 'started' : 'new', to: game && open && solved ? `${game.to}?level=${open.id}` : game?.to ?? `/topic/${topic}` }
  }
}
export const pips = (total: number, solved: number) => Array.from({ length: total }, (_, i) => i < solved)
