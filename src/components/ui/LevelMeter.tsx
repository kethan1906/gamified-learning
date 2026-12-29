import { levelProgress } from '../../../shared/progression'
import { Meter } from '.'

/** Level, XP and the way to the next level, on the highlight colour. */
export default function LevelMeter({ xp, children }: { xp: number; children?: React.ReactNode }) {
  const { current, next, needed, percent } = levelProgress(xp)
  return (
    <div className="level-card">
      <div className="flex items-center gap-4"><span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl font-extrabold">{current.level}</span><div className="min-w-0"><strong className="block text-xl leading-tight tracking-tight">{current.name}</strong><span className="tabular-nums opacity-90">{xp.toLocaleString()} XP</span></div></div>
      <div className="grid gap-2"><Meter percent={percent} label="Progress to the next level" /><p className="text-[14.5px] tabular-nums opacity-90">{next ? `${needed.toLocaleString()} XP to level ${next.level}, ${next.name}` : 'You have reached the top level.'}</p></div>
      {children}
    </div>
  )
}
