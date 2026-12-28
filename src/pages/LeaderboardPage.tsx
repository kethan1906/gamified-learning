import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { Trophy } from 'lucide-react'
import type { LeaderboardRow } from '../../shared/types'
import { PageHeader, QueryState } from '../components/ui'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'

function Row({ row }: { row: LeaderboardRow }) {
  return (
    <tr className={clsx('rule', row.isYou && 'bg-[var(--caption)] font-bold')}>
      <td className="py-3 pl-3 pr-2"><span className={clsx('grid h-9 w-9 place-items-center rounded font-semibold tabular-nums', row.rank === 1 ? 'bg-pop text-[#14100a]' : 'bg-[var(--track)]')}>{row.rank}</span></td>
      <td className="break-words px-2 py-3">{row.name}{row.isYou && ' (you)'}<div className="hint font-normal sm:hidden">{row.level}</div></td>
      <td className="px-2 py-3 max-sm:hidden">{row.level}</td>
      <td className="py-3 pl-2 pr-3 text-right font-bold tabular-nums">{row.xp}</td>
    </tr>
  )
}

export default function LeaderboardPage() {
  const { user } = useMe()
  const [period, setPeriod] = useState<'all' | 'week'>('all'), [among, setAmong] = useState<'everyone' | 'friends'>('everyone')
  const board = useQuery({ queryKey: ['leaderboard', period, among], queryFn: () => api.leaderboard(period, among), refetchInterval: 30_000 })
  return (
    <>
      <PageHeader title="Leaderboard" intro={user.onLeaderboard ? 'Ranked by XP from quizzes, games, tests and matches.' : 'You are hidden from the leaderboard. You can change that in Settings.'}>
        {([['all', 'All time'], ['week', 'Last 7 days']] as const).map(([id, label]) => <button key={id} type="button" className="toggle" aria-pressed={period === id} onClick={() => setPeriod(id)}>{label}</button>)}
        <span className="w-2" />{([['everyone', 'Everyone'], ['friends', 'Friends']] as const).map(([id, label]) => <button key={id} type="button" className="toggle" aria-pressed={among === id} onClick={() => setAmong(id)}>{label}</button>)}
      </PageHeader>
      <QueryState query={board}>
        {({ rows, you }) => (rows.length === 0 ? <div className="empty"><Trophy size={34} aria-hidden /><p className="text-lg font-bold text-ink">Nobody is here yet</p><p>{among === 'friends' ? 'Add friends on the multiplayer page.' : 'Finish a quiz to take first place.'}</p></div> : (
          <div className="panel !p-2 sm:!p-4">
            <table className="w-full border-collapse text-left">
              <thead><tr className="soft text-sm"><th className="py-2 pl-3">Rank</th><th className="px-2">Name</th><th className="px-2 max-sm:hidden">Level</th><th className="pr-3 text-right">XP</th></tr></thead>
              <tbody>{rows.map((r) => <Row key={r.userId} row={r} />)}{you && !rows.some((r) => r.isYou) && <Row row={you} />}</tbody>
            </table>
          </div>
        ))}
      </QueryState>
    </>
  )
}
