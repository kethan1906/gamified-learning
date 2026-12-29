import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { gameById, levelOf } from '../../shared/games'
import { BADGES } from '../../shared/progression'
import { Button, Element, PageHeader, Panel, QueryState, symbolOf } from '../components/ui'
import AvatarShop from '../components/AvatarShop'
import LevelMeter from '../components/ui/LevelMeter'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'

const date = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

function GameHistory() {
  const list = useInfiniteQuery({ queryKey: ['plays'], queryFn: ({ pageParam }) => api.plays(pageParam || undefined), initialPageParam: 0, getNextPageParam: (last) => (last.length === 30 ? last.at(-1)!.id : undefined) }), all = list.data?.pages.flat() ?? []
  return <Panel title="Game history">{list.isPending ? <p className="soft">Loading...</p> : all.length ? <><ul className="recent">{all.map((p) => <li key={p.id}><Link className="link" to={`/play/${p.game}?level=${p.level}`}>{gameById.get(p.game)?.name ?? p.game}</Link><span className="hint">{levelOf(p.game, p.level)?.title}, {p.solved ? `solved in ${p.tries} tr${p.tries === 1 ? 'y' : 'ies'}` : 'not solved'}, {date(p.at)}</span><b className="tabular-nums">{p.score}</b></li>)}</ul>{list.hasNextPage && <Button small className="mt-4" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>Show older games</Button>}</> : <p className="soft">Every game you play will be listed here.</p>}</Panel>
}

export default function ProfilePage() {
  const { user, stats } = useMe()
  const progress = useQuery({ queryKey: ['progress'], queryFn: api.progress })
  const earned = new Map(stats.badges.map((b) => [b.id, b.earnedAt]))
  const figures = [['Quizzes finished', stats.quizzes], ['Average score', stats.averageScore === null ? '-' : `${stats.averageScore}%`], ['Day streak', stats.streak], ['Badges', `${stats.badges.length}/${BADGES.length}`]]
  return (
    <>
      <PageHeader title={user.name} intro={`Learning since ${date(user.createdAt)}`} />
      <section aria-label="Totals" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {figures.map(([label, value]) => <div key={label} className="panel !px-4 !py-3.5"><div className="soft text-[15px]">{label}</div><div className="font-display text-[clamp(22px,2.6vw,30px)] font-semibold leading-snug tracking-[-0.03em]">{value}</div></div>)}
      </section>
      <Panel><LevelMeter xp={stats.xp} /></Panel>
      <AvatarShop />
      <Panel title="Badges">
        <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {BADGES.map((b, i) => {
            const at = earned.get(b.id)
            return (
              <li key={b.id} className={clsx('flex gap-3.5', !at && 'soft')}>
                <Element symbol={symbolOf(b.name)} number={i + 1} className={at ? 'reward' : 'locked'} />
                <div className="grid content-start gap-0.5"><strong className="font-semibold">{b.name}</strong><span className="text-[15px] leading-snug">{b.how}</span><span className="hint">{at ? `Earned ${date(at)}` : 'Not earned yet'}</span></div>
              </li>
            )
          })}
        </ul>
      </Panel>
      <GameHistory />
      <QueryState query={progress}>
        {({ history, accuracy }) => (
          <div className="grid items-start gap-6 lg:grid-cols-[5fr_7fr]">
            <Panel title="Quiz accuracy by subject">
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
