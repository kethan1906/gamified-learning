import { levelProgress } from '../../../shared/progression'
import { Element, Meter, symbolOf } from '.'

export default function LevelMeter({ xp }: { xp: number }) {
  const { current, next, needed, percent } = levelProgress(xp)
  return (
    <div className="grid gap-2">
      <div className="mb-2 flex items-center gap-4"><Element symbol={symbolOf(current.name)} number={current.level} className="reward" /><div><strong className="text-lg font-semibold">Quiz level {current.level}: {current.name}</strong><div className="tabular-nums">{xp} quiz XP</div></div></div>
      <Meter percent={percent} label="Progress to the next level" />
      <p className="hint">{next ? `${needed} XP to ${next.name}` : 'You have reached the top level.'}</p>
    </div>
  )
}
