/** How far a student is with a topic. Everything comes from solved levels and finished topics; nothing is estimated. */
import { content } from '../../shared/content'
import { infoById, LIVE, type LiveGame } from '../../shared/games/catalogue'
import { GAMES as DRIVEN } from '../../shared/jeeverse'
import type { Difficulty } from '../../shared/games/types'
import type { GameProgress, Learning } from '../../shared/types'

export const HARD: Record<Difficulty, { name: string; badge: string }> = { 1: { name: 'Easy', badge: 'easy' }, 2: { name: 'Medium', badge: 'medium' }, 3: { name: 'Hard', badge: 'hard' } }
export type Status = 'new' | 'started' | 'finished'
export interface TopicProgress { game: LiveGame | null; levels: number; solved: number; next: Difficulty | null; /** There are levels left. */ open: boolean; status: Status; to: string }

export const progressOf = (games: GameProgress[] | undefined, learning?: Learning) => {
  const by = new Map(games?.map((g) => [g.game, g.levels])), finished = new Set(learning?.topics), hidden = new Set([...(learning?.hidden ?? []), ...content().games.filter((g) => g.hidden).map((g) => g.id)])
  return (topic: string, live: LiveGame | undefined = LIVE[topic]): TopicProgress => {
    const game = live && !hidden.has(live.id) ? live : null, all: { id: string; difficulty?: Difficulty }[] = game?.topicGame ? infoById.get(game.id)!.levels : (DRIVEN.find((g) => g.id === game?.id)?.missions ?? []).map((id) => ({ id })), done = by.get(game?.id ?? '') ?? {}
    const solved = all.filter((l) => done[l.id]?.solved).length, open = all.find((l) => !done[l.id]?.solved)
    return { game, levels: all.length, solved, next: open?.difficulty ?? null, open: Boolean(open), status: finished.has(topic) ? 'finished' : solved ? 'started' : 'new', to: game?.topicGame && open && solved ? `${game.to}?level=${open.id}` : game?.to ?? `/topic/${topic}` }
  }
}
export const pips = (total: number, solved: number) => Array.from({ length: total }, (_, i) => i < solved)
