/** The weekly cup: the same five rounds for everybody, three tries each, one table. */
import { useCallback, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { ArrowLeft } from 'lucide-react'
import '../jeeverse/ui/jeeverse.css'
import '../topic/topic.css'
import { gameById, seededLevel } from '../../shared/games'
import { topicById } from '../../shared/syllabus'
import type { Cup } from '../../shared/types'
import { Button, PageHeader, Panel, QueryState } from '../components/ui'
import Avatar from '../components/ui/Avatar'
import { api } from '../lib/api'
import { cover } from '../topic/covers'
import { SUBJECT_COLORS } from '../topic/diorama'
import Workbench from '../topic/Workbench'

const TRIES = 3, STEPS = [1, 1, 2, 2, 3] as const

function Round({ cup, round, onBack }: { cup: Cup; round: number; onBack: () => void }) {
  const client = useQueryClient(), game = gameById.get(cup.game)!, level = useMemo(() => seededLevel(game, `cup|${cup.id}|${round}`, STEPS[round]), [cup.id, game, round]), [mine, setMine] = useState(cup.rounds[round])
  const judge = useCallback(async (move: number[]) => { const r = await api.cupMove(round, move); setMine({ round, score: r.score, tries: r.tries }); for (const k of ['cup', 'me', 'dashboard', 'learning', 'notifications']) void client.invalidateQueries({ queryKey: [k] }); return { verdict: r.verdict, note: r.xp ? <p><b className="note">+{r.xp} XP</b></p> : undefined } }, [client, round])
  const over = mine.tries >= TRIES
  return (
    <div className="jv tg" style={{ '--night': SUBJECT_COLORS[topicById.get(game.topic)!.unit.subject] } as React.CSSProperties}>
      <Workbench game={game} level={level} judge={judge} closed={over} top={<><button type="button" className="icon" aria-label="Back to the cup" onClick={onBack}><ArrowLeft size={20} /></button><h1>{game.name}<small>Weekly cup, round {round + 1} of 5</small></h1></>}
        after={<p className="dim">{over ? `Your score for this round is ${mine.score}.` : `Tries left: ${TRIES - mine.tries}. The first counts in full, the second 85%, the third 70%.`}</p>} foot={over ? <button type="button" className="go" onClick={onBack}>Back to the cup</button> : undefined} />
    </div>
  )
}

export default function CupPage() {
  const cup = useQuery({ queryKey: ['cup'], queryFn: api.cup, refetchInterval: 60_000 }), [round, setRound] = useState<number | null>(null)
  return <QueryState query={cup}>{(c) => (round !== null ? <Round cup={c} round={round} onBack={() => { setRound(null); void cup.refetch() }} /> : (
    <>
      <PageHeader title="Weekly cup" intro="One game a week, five rounds, the same for everybody. Three tries in each round, and the best counts." />
      <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr]">
        <section className={`cup ${topicById.get(gameById.get(c.game)!.topic)!.unit.subject}`}><img src={cover(c.game)} alt="" /><div><h2>{c.name}</h2><p>Ends {new Date(c.endsAt).toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}</p>
          <ol>{c.rounds.map((r) => <li key={r.round}><strong>Round {r.round + 1}</strong><span>{['Warm-up', 'Warm-up', 'Medium', 'Medium', 'Hard'][r.round]}</span><b className="tabular-nums">{r.tries ? r.score : ''}</b><Button small className={r.tries >= TRIES ? '' : 'btn-pop'} onClick={() => setRound(r.round)}>{r.tries >= TRIES ? 'Look again' : r.tries ? `${TRIES - r.tries} tries left` : 'Play'}</Button></li>)}</ol></div></section>
        <Panel title="Table">{c.table.length ? <ol className="grid gap-2">{c.table.map((t) => <li key={`${t.rank}${t.name}`} className={clsx('flex items-center gap-3 rounded-full py-1.5 pl-3 pr-5', t.isYou && 'bg-white font-bold')}><b className="w-7 tabular-nums">{t.rank}</b><Avatar value={t.avatar} size={34} /><span className="min-w-0 flex-1 truncate">{t.name}{t.isYou && ' (you)'}</span><b className="tabular-nums">{t.score}</b></li>)}</ol> : <p className="soft">Nobody has played this week yet. The first score goes to the top.</p>}</Panel>
      </div>
    </>))}</QueryState>
}
