import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { LeaderboardRow } from '../../shared/types'
import { Empty, PageHeader, QueryState, Segments } from '../components/ui'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'

const Row = ({ row }: { row: LeaderboardRow }) => <li className={clsx('!grid-cols-[auto_minmax(0,1fr)_auto]', row.isYou && 'you')}><span className={clsx('rank', `r${row.rank}`)}><span className="sr-only">Rank </span>{row.rank}</span><span className="min-w-0"><strong className="block truncate">{row.name}{row.isYou && ' (you)'}</strong><span className="hint">{row.level}</span></span><b className="tabular-nums">{row.xp.toLocaleString()} <span className="hint font-normal">XP</span></b></li>

export default function LeaderboardPage() {
  const { user } = useMe(), [period, setPeriod] = useState<'all' | 'week'>('all'), [among, setAmong] = useState<'everyone' | 'friends'>('everyone')
  const board = useQuery({ queryKey: ['leaderboard', period, among], queryFn: () => api.leaderboard(period, among), refetchInterval: 30_000 })
  return (
    <div className="mx-auto grid w-full max-w-[820px] gap-6">
      <PageHeader title="Leaderboard" intro={user.onLeaderboard ? 'Ranked by XP from quizzes, games, tests and matches.' : <>You are hidden from the leaderboard. You can change that in <Link to="/settings" className="link">Settings</Link>.</>} />
      <div className="flex flex-wrap gap-3"><Segments label="Period" value={period} options={[['all', 'All time'], ['week', 'Last 7 days']]} onChange={setPeriod} /><Segments label="Among" value={among} options={[['everyone', 'Everyone'], ['friends', 'Friends']]} onChange={setAmong} /></div>
      <QueryState query={board}>
        {({ rows, you }) => (rows.length === 0 ? <Empty icon={Trophy} title="Nobody is here yet">{among === 'friends' ? <p>Add friends on the <Link className="link" to="/multiplayer">multiplayer page</Link>.</p> : <p>Earn some XP to take first place.</p>}</Empty>
          : <ol className="panel board !p-2 sm:!p-3">{rows.map((r) => <Row key={r.userId} row={r} />)}{you && !rows.some((r) => r.isYou) && <Row row={you} />}</ol>)}
      </QueryState>
    </div>
  )
}
