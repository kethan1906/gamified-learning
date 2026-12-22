import { levelProgress } from '../../../shared/progression'
import { Meter } from '.'

export default function LevelMeter({ xp }: { xp: number }) {
  const { current, next, needed, percent } = levelProgress(xp)
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4"><strong className="font-display text-lg font-normal">Level {current.level}: {current.name}</strong><span className="tabular-nums">{xp} XP</span></div>
      <Meter percent={percent} label="Progress to the next level" />
      <p className="hint">{next ? `${needed} XP to ${next.name}` : 'You have reached the top level.'}</p>
    </div>
  )
}
