import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { Link } from 'react-router-dom'
import { infoById, levelInfo } from '../../shared/games/catalogue'
import { BADGES } from '../../shared/progression'
import { Button, PageHeader, Panel, QueryState } from '../components/ui'
import Avatar from '../components/ui/Avatar'
import BadgeTile from '../components/ui/BadgeTile'
import AvatarShop from '../components/AvatarShop'
import LevelMeter from '../components/ui/LevelMeter'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'

const date = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

function GameHistory() {
  const list = useInfiniteQuery({ queryKey: ['plays'], queryFn: ({ pageParam }) => api.plays(pageParam || undefined), initialPageParam: 0, getNextPageParam: (last) => (last.length === 30 ? last.at(-1)!.id : undefined) }), all = list.data?.pages.flat() ?? []
  return <Panel title="Game history">{list.isPending ? <div className="skeleton h-28" role="status" aria-label="Loading" /> : all.length ? <><ul className="recent">{all.map((p) => <li key={p.id}><Link className="topic-link" to={`/play/${p.game}?level=${p.level}`}>{infoById.get(p.game)?.name ?? p.game}</Link><span className="hint">{levelInfo(p.game, p.level)?.title}, {p.solved ? `solved in ${p.tries} tr${p.tries === 1 ? 'y' : 'ies'}` : 'not solved'}, {date(p.at)}</span><b className="tabular-nums">{p.score}</b></li>)}</ul>{list.hasNextPage && <Button small className="mt-4" busy={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>Show older games</Button>}</> : <p className="soft">Every game you play will be listed here.</p>}</Panel>
}

export default function ProfilePage() {
  const { user, stats } = useMe()
  const progress = useQuery({ queryKey: ['progress'], queryFn: api.progress })
  const earned = new Map(stats.badges.map((b) => [b.id, b.earnedAt]))
  const figures = [['Day streak', stats.streak], ['Match rating', user.rating], ['Quizzes finished', stats.quizzes], ['Average quiz score', stats.averageScore === null ? '-' : `${stats.averageScore}%`]]
  return (
    <>
      <PageHeader title="Profile"><Link to="/settings" className="btn btn-small">Settings</Link></PageHeader>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_336px]">
        <Panel className="grid content-between gap-6"><div className="flex items-center gap-5"><Avatar value={user.avatar} size={92} /><div className="min-w-0"><h2 className="break-words text-[26px] font-extrabold leading-tight">{user.name}</h2><p className="soft">{user.exam.toUpperCase()}{user.classLevel ? `, class ${user.classLevel}` : ''}. Learning since {date(user.createdAt)}.</p></div></div>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{figures.map(([label, value]) => <div key={label} className="caption"><dt className="hint">{label}</dt><dd className="text-[24px] font-extrabold tabular-nums leading-tight">{value}</dd></div>)}</dl></Panel>
        <LevelMeter xp={stats.xp} />
      </div>
      <Panel title="Badges" actions={<span className="hint tabular-nums">{stats.badges.length} of {BADGES.length} earned</span>}>
        <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          {BADGES.map((b) => { const at = earned.get(b.id); return <li key={b.id} className={clsx('flex gap-3.5', !at && 'soft')}><BadgeTile id={b.id} earned={Boolean(at)} /><div className="grid content-start gap-0.5"><strong className="font-semibold">{b.name}</strong><span className="text-[15px] leading-snug">{b.how}</span>{at && <span className="hint">Earned {date(at)}</span>}</div></li> })}
        </ul>
      </Panel>
      <AvatarShop />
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
