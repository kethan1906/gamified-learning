import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { GameId } from '../../shared/types'
import ReactionTest from '../components/games/ReactionTest'
import Sudoku from '../components/games/Sudoku'
import TicTacToe from '../components/games/TicTacToe'
import { PageHeader, Panel } from '../components/ui'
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
      <PageHeader title="Break games" intro="A short break between quizzes. Games save your records but do not give XP." />
      <div className="flex flex-wrap gap-2">{GAMES.map((g) => <button key={g.id} type="button" className="toggle" aria-pressed={active === g.id} onClick={() => setActive(g.id)}>{g.name}</button>)}</div>
      <Panel title={game.name} className="mx-auto w-full max-w-2xl">
        <p className="mb-5">{game.how}</p>
        {active === 'tic-tac-toe' && <TicTacToe stats={data?.ticTacToe} />}
        {active === 'reaction' && <ReactionTest stats={data?.reaction} />}
        {active === 'sudoku' && <Sudoku stats={data?.sudoku} />}
      </Panel>
    </>
  )
}
