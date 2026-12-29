import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { GameId } from '../../shared/types'
import ReactionTest from '../components/games/ReactionTest'
import Sudoku from '../components/games/Sudoku'
import TicTacToe from '../components/games/TicTacToe'
import { PageHeader, Panel, Segments } from '../components/ui'
import { api } from '../lib/api'

const GAMES: { id: GameId; name: string; how: string }[] = [
  { id: 'tic-tac-toe', name: 'Tic-tac-toe', how: 'Three in a row wins. On hard the computer never loses, so a draw is a good result.' },
  { id: 'reaction', name: 'Reaction test', how: 'Press as soon as the panel turns bright green.' },
  { id: 'sudoku', name: 'Sudoku', how: 'Fill every row, column and box with 1 to 9. Clashes turn red.' },
]

export default function GamesPage() {
  const [active, setActive] = useState<GameId>('tic-tac-toe')
  const { data } = useQuery({ queryKey: ['games'], queryFn: api.games })
  const game = GAMES.find((g) => g.id === active)!
  return (
    <>
      <PageHeader title="Break games" crumbs={[['Games', '/games']]} intro="A short break between study. Your records are kept, but there is no XP here."><Segments label="Game" value={active} options={GAMES.map((g) => [g.id, g.name] as const)} onChange={setActive} /></PageHeader>
      <Panel title={game.name} className="mx-auto w-full max-w-2xl">
        <p className="mb-5">{game.how}</p>
        {active === 'tic-tac-toe' && <TicTacToe stats={data?.ticTacToe} />}
        {active === 'reaction' && <ReactionTest stats={data?.reaction} />}
        {active === 'sudoku' && <Sudoku stats={data?.sudoku} />}
      </Panel>
    </>
  )
}
