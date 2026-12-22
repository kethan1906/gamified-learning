import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { Award, Lock } from 'lucide-react'
import { BADGES } from '../../shared/progression'
import { PageHeader, Panel, QueryState } from '../components/ui'
import LevelMeter from '../components/ui/LevelMeter'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'

const date = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export default function ProfilePage() {
  const { user, stats } = useMe()
  const progress = useQuery({ queryKey: ['progress'], queryFn: api.progress })
  const earned = new Map(stats.badges.map((b) => [b.id, b.earnedAt]))
  const figures = [['Quizzes finished', stats.quizzes], ['Average score', stats.averageScore === null ? '-' : `${stats.averageScore}%`], ['Day streak', stats.streak], ['Badges', `${stats.badges.length}/${BADGES.length}`]]
  return (
    <>
      <PageHeader title={user.name} intro={`Learning since ${date(user.createdAt)}`} />
      <section aria-label="Totals" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {figures.map(([label, value]) => <div key={label} className="panel !px-4 !py-3.5"><div className="soft text-[15px] font-bold">{label}</div><div className="font-display text-[clamp(24px,3vw,36px)] leading-tight">{value}</div></div>)}
      </section>
      <Panel><LevelMeter xp={stats.xp} /></Panel>
      <Panel title="Badges">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {BADGES.map((b) => {
            const at = earned.get(b.id)
            return (
              <li key={b.id} className={clsx('grid content-start gap-1 rounded-lg border-2 border-ink p-3', at ? 'bg-pop text-[#16213e]' : 'border-dashed')}>
                {at ? <Award size={26} aria-hidden /> : <Lock size={26} className="soft" aria-label="Not earned yet" />}
                <strong>{b.name}</strong><span className="text-sm">{b.how}</span>{at && <span className="text-sm font-bold">{date(at)}</span>}
              </li>
            )
          })}
        </ul>
      </Panel>
      <QueryState query={progress}>
        {({ history, accuracy }) => (
          <div className="grid items-start gap-6 lg:grid-cols-[5fr_7fr]">
            <Panel title="Accuracy by subject">
              <ul className="grid gap-3">
                {accuracy.map(({ subject, answered, correct }) => {
                  const percent = answered ? Math.round((correct / answered) * 100) : 0
                  return <li key={subject} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1"><span>{subject}</span><strong className="tabular-nums">{answered ? `${percent}%` : '-'}</strong><div className="bar-track col-span-2"><div className="bar-fill" style={{ width: `${percent}%` }} /></div><span className="hint col-span-2">{answered ? `${correct} of ${answered} answers correct` : 'No answers yet'}</span></li>
                })}
              </ul>
            </Panel>
            <Panel title="Recent quizzes">
              {history.length === 0 ? <p className="soft">Finished quizzes will be listed here.</p> : (
                <ul>{history.map((h) => <li key={h.id} className="rule flex items-center justify-between gap-4 py-2.5 first:border-0 first:pt-0"><div><strong>{h.title}</strong><div className="hint">{date(h.completedAt)}</div></div><div className="text-right tabular-nums"><strong>{h.score}/{h.total}</strong><div className="hint">+{h.xp} XP</div></div></li>)}</ul>
              )}
            </Panel>
          </div>
        )}
      </QueryState>
    </>
  )
}
