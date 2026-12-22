import { useEffect, useState, type KeyboardEvent } from 'react'
import clsx from 'clsx'
import { Eraser } from 'lucide-react'
import type { GameStats } from '../../../shared/types'
import { useSaveGame } from '../../hooks/useSaveGame'
import { generate, hasClash, isSolved, PEERS, type Grid } from '../../lib/sudoku'
import { Button } from '../ui'

const CLUES = { Easy: 42, Medium: 34, Hard: 28 }
type Level = keyof typeof CLUES
const MOVES: Record<string, number> = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
const newGame = (level: Level) => {
  const { puzzle } = generate(CLUES[level])
  return { level, puzzle, grid: puzzle as Grid, startedAt: Date.now() }
}

export default function Sudoku({ stats }: { stats?: GameStats['sudoku'] }) {
  const [game, setGame] = useState(() => newGame('Easy'))
  const [selected, setSelected] = useState<number | null>(null)
  const [seconds, setSeconds] = useState(0)
  const save = useSaveGame('sudoku')
  const { grid, puzzle, startedAt, level } = game
  const solved = isSolved(grid)

  useEffect(() => {
    if (solved) return undefined
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [solved, startedAt])
  useEffect(() => { if (solved) save(Math.max(20, Math.floor((Date.now() - startedAt) / 1000))) }, [solved, save, startedAt])

  const start = (next: Level) => { setGame(newGame(next)); setSelected(null); setSeconds(0) }
  const enter = (digit: number) => {
    if (selected === null || puzzle[selected] || solved) return
    setGame({ ...game, grid: grid.map((d, i) => (i === selected ? digit : d)) })
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (/^[1-9]$/.test(e.key)) enter(Number(e.key))
    else if (['Backspace', 'Delete', '0'].includes(e.key)) enter(0)
    else if (e.key in MOVES && selected !== null) {
      e.preventDefault()
      const next = selected + MOVES[e.key]
      const sideways = Math.abs(MOVES[e.key]) === 1
      if (next < 0 || next > 80 || (sideways && Math.floor(next / 9) !== Math.floor(selected / 9))) return
      setSelected(next)
      ;(e.currentTarget.children[next] as HTMLElement).focus()
    }
  }

  return (
    <div className="grid justify-items-center gap-4">
      <div className="flex flex-wrap justify-center gap-2">{(Object.keys(CLUES) as Level[]).map((l) => <button key={l} type="button" className="toggle" aria-pressed={level === l} onClick={() => start(l)}>{l}</button>)}</div>
      <p className="text-lg font-bold tabular-nums" role="status">{solved ? `Solved in ${clock(seconds)}!` : clock(seconds)}</p>
      <div className="sudoku w-full max-w-[460px]" role="group" aria-label="Sudoku grid" onKeyDown={onKey}>
        {grid.map((digit, i) => (
          <button key={i} type="button" aria-label={`Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}: ${digit || 'empty'}`} aria-pressed={selected === i} onClick={() => setSelected(i)}
            className={clsx(puzzle[i] ? 'given' : 'entered', selected !== null && PEERS[selected].includes(i) && 'related', hasClash(grid, i) && 'clash', selected === i && 'selected')}>{digit || ''}</button>
        ))}
      </div>
      <div className="grid w-full max-w-[460px] grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <Button key={d} className="!px-0 !text-lg" aria-label={`Enter ${d}`} onClick={() => enter(d)}>{d}</Button>)}
        <Button className="!px-0" aria-label="Erase" onClick={() => enter(0)}><Eraser size={20} /></Button>
      </div>
      <Button variant={solved ? 'primary' : undefined} onClick={() => start(level)}>New puzzle</Button>
      {stats && <p className="hint">{stats.best === null ? 'No puzzle solved yet' : `Best time ${clock(stats.best)}, ${stats.plays} solved`}</p>}
    </div>
  )
}
