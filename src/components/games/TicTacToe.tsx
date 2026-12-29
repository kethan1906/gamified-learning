import { useEffect, useState } from 'react'
import clsx from 'clsx'
import type { GameStats } from '../../../shared/types'
import { useSaveGame } from '../../hooks/useSaveGame'
import { bestMove, easyMove, outcome, place, winningLine, type Board } from '../../lib/ticTacToe'
import { Button } from '../ui'

const EMPTY: Board = Array(9).fill(null)
const RESULT = { X: ['You win!', 1], O: ['The computer wins.', -1], draw: ['A draw.', 0] } as const

export default function TicTacToe({ stats }: { stats?: GameStats['ticTacToe'] }) {
  const [board, setBoard] = useState(EMPTY)
  const [hard, setHard] = useState(false)
  const save = useSaveGame('tic-tac-toe')
  const result = outcome(board)
  const marks = board.filter(Boolean).length
  const computersTurn = marks % 2 === 1 && !result
  const line = winningLine(board)

  useEffect(() => {
    if (!computersTurn) return undefined
    const timer = setTimeout(() => setBoard((b) => place(b, hard ? bestMove(b) : easyMove(b), 'O')), 350)
    return () => clearTimeout(timer)
  }, [computersTurn, hard, board])
  useEffect(() => { if (result) save(RESULT[result][1]) }, [result, save])

  return (
    <div className="grid justify-items-center gap-4">
      <div className="flex gap-2">
        {[false, true].map((h) => <button key={String(h)} type="button" className="toggle" aria-pressed={hard === h} onClick={() => { setHard(h); setBoard(EMPTY) }}>{h ? 'Hard' : 'Easy'}</button>)}
      </div>
      <p className="text-lg font-bold" role="status">{result ? RESULT[result][0] : computersTurn ? 'Computer is thinking...' : 'Your turn. You are X.'}</p>
      <div className="grid w-full max-w-[320px] grid-cols-3 gap-2">
        {board.map((mark, i) => (
          <button key={i} type="button" className={clsx('cell aspect-square rounded-lg text-4xl', line?.includes(i) && '!bg-[var(--gold)] !text-[var(--on-gold)]')} disabled={Boolean(mark || result || computersTurn)}
            aria-label={`Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${mark ?? 'empty'}`} onClick={() => setBoard(place(board, i, 'X'))}>{mark}</button>
        ))}
      </div>
      <Button variant={result ? 'primary' : undefined} onClick={() => setBoard(EMPTY)}>New game</Button>
      {stats && <p className="hint">Won {stats.wins}, drawn {stats.draws}, lost {stats.losses}</p>}
    </div>
  )
}
