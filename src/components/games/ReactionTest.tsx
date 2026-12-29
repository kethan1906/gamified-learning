import { useEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import type { GameStats } from '../../../shared/types'
import { useSaveGame } from '../../hooks/useSaveGame'

type Phase = 'idle' | 'waiting' | 'go' | 'early' | 'done'
const TEXT: Record<Phase, string> = {
  idle: 'Press here to start', waiting: 'Wait for green...', go: 'Now!', early: 'Too early. Press to try again', done: 'Press to go again',
}
/** Anything outside this range is a guess or a distraction, not a reaction. */
const VALID = { min: 80, max: 5000 }

export default function ReactionTest({ stats }: { stats?: GameStats['reaction'] }) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [time, setTime] = useState<number | null>(null)
  const shownAt = useRef(0)
  const save = useSaveGame('reaction')

  useEffect(() => {
    if (phase !== 'waiting') return undefined
    const timer = setTimeout(() => setPhase('go'), 1500 + Math.random() * 3000)
    return () => clearTimeout(timer)
  }, [phase])
  useEffect(() => { if (phase === 'go') shownAt.current = performance.now() }, [phase])

  const press = () => {
    if (phase === 'waiting') return setPhase('early')
    if (phase !== 'go') return setPhase('waiting')
    const ms = Math.round(performance.now() - shownAt.current)
    if (ms < VALID.min) return setPhase('early')
    setTime(ms)
    setPhase('done')
    if (ms <= VALID.max) save(ms)
  }
  return (
    <div className="grid gap-4 text-center">
      <button type="button" onPointerDown={press} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); press() } }}
        className={clsx('caption grid min-h-[280px] w-full cursor-pointer touch-manipulation select-none place-content-center gap-2', phase === 'go' && '!bg-[var(--good)] !text-[var(--on-state)]')}>
        {phase === 'done' && time !== null && <span className="text-4xl font-semibold">{time} ms</span>}
        <span className="text-xl font-semibold" role="status">{TEXT[phase]}</span>
      </button>
      {stats && <p className="hint">{stats.best === null ? 'No record yet' : `Best ${stats.best} ms in ${stats.plays} ${stats.plays === 1 ? 'try' : 'tries'}`}</p>}
    </div>
  )
}
