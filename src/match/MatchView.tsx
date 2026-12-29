/** A match on the whole screen: the arena, or a duel on the workbench. */
import { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import clsx from 'clsx'
import { LogOut, Wifi, WifiOff } from 'lucide-react'
import '../jeeverse/ui/jeeverse.css'
import '../topic/topic.css'
import './match.css'
import { gameById, seededLevel, type Level } from '../../shared/games'
import type { Mission } from '../../shared/dropzone/sim'
import type { RoomInfo } from '../../shared/match'
import { topicById, unitById } from '../../shared/syllabus'
import { Confirm } from '../components/ui'
import Avatar from '../components/ui/Avatar'
import { play, wakeAudio } from '../jeeverse/core/audio'
import { isTouch } from '../jeeverse/core/settings'
import { SUBJECT_COLORS } from '../topic/diorama'
import Workbench from '../topic/Workbench'
import { Arena } from './arena'
import type { Match } from './useMatch'

const useClock = (ends: number | null) => { const [now, setNow] = useState(Date.now()); useEffect(() => { if (!ends) return; setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t) }, [ends]); return ends ? Math.max(0, (ends - now) / 1000) : null }

const Line = ({ m }: { m: Match }) => <span className="ping" title="Time to the server and back">{m.line === 'open' ? <Wifi size={16} aria-hidden /> : <WifiOff size={16} aria-hidden />}{m.line === 'open' ? `${m.ping ?? '-'} ms` : 'Reconnecting'}</span>

function Scores({ room, others }: { room: RoomInfo; others?: Match['others'] }) {
  const list = room.players.filter((p) => !(room.classroom && p.host)).sort((a, b) => b.score - a.score)
  return <ol className="scores" aria-label="Scores">{list.slice(0, 8).map((p) => { const o = others?.find(([id]) => id === p.id); return <li key={p.id} className={clsx(p.id === room.you && 'me', !p.online && 'away', p.team !== null && `team${p.team}`)}><Avatar value={p.avatar} size={26} /><span>{p.name}</span>{o && <small>{o[2] ? 'done' : o[1] ? `try ${o[1] + 1}` : 'thinking'}</small>}<b className="num">{p.score}</b></li> })}</ol>
}

function Stick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const [at, setAt] = useState({ x: 0, y: 0 }), move = (e: React.PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / 48, y = (e.clientY - b.top - b.height / 2) / 48, n = Math.max(1, Math.hypot(x, y)); setAt({ x: x / n, y: y / n }); onMove(x / n, y / n) }, stop = () => { setAt({ x: 0, y: 0 }); onMove(0, 0) }
  return <div className="stick" aria-label="Move" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e) }} onPointerMove={(e) => e.buttons && move(e)} onPointerUp={stop} onPointerCancel={stop}><i style={{ transform: `translate(${at.x * 34}px, ${at.y * 34}px)` }} /></div>
}

function ArenaView({ m, room, leave }: { m: Match; room: RoomInfo; leave: () => void }) {
  const host = useRef<HTMLDivElement>(null), ask = useRef<HTMLElement>(null), arena = useRef<Arena | null>(null), left = useClock(m.ends), { send, positions } = m, { you } = room, teacher = room.classroom ? room.players.find((p) => p.host)?.id ?? null : null
  useEffect(() => {
    const canvas = document.createElement('canvas'); canvas.className = 'stage'; host.current!.append(canvas)
    try { arena.current = new Arena(canvas, you, () => positions.current, (dx, dz) => send({ t: 'walk', dx, dz })) } catch (e) { console.error(e) }
    return () => { arena.current?.dispose(); arena.current = null; canvas.remove() }
  }, [you, send, positions])
  useEffect(() => { arena.current?.players(room.players, teacher) }, [room.players, teacher])
  useEffect(() => { if (m.reveal) { arena.current?.show(m.reveal.answer); arena.current?.picks(m.reveal.picks, m.reveal.answer); const mine = m.reveal.picks.find(([id]) => id === you); if (mine) play(mine[1] === m.reveal.answer ? 'good' : 'bad') } else arena.current?.show(null) }, [m.reveal, you])
  const asking = Boolean(m.question)
  useEffect(() => {
    const cover = () => { const a = host.current?.getBoundingClientRect(), b = ask.current?.getBoundingClientRect(); if (!a) return; const wide = !b || b.width < a.width * 0.8; arena.current?.cover(b && wide ? (b.width + 16) / a.width : 0, b && !wide ? b.height / a.height : 0) }, watch = new ResizeObserver(cover)
    cover(); watch.observe(host.current!); if (ask.current) watch.observe(ask.current)
    return () => watch.disconnect()
  }, [asking])
  const q = m.question, r = m.reveal, mine = r?.gained.find(([id]) => id === you)
  return (
    <>
      <div ref={host} className="view" />
      <header className="bar-top"><button type="button" className="icon" aria-label="Leave the match" onClick={leave}><LogOut size={19} /></button><h1>{room.title}<small>{room.phase === 'countdown' ? 'Get ready' : `Question ${room.round + 1} of ${room.rounds}`}</small></h1><span className="fill" /><Line m={m} />{left !== null && <span className={clsx('timer num', left < 5 && 'low')}>{Math.ceil(left)}</span>}</header>
      <Scores room={room} />
      {q && <section ref={ask} className="ask" aria-live="polite">
        <p className="dim">{unitById.get(q.unit)?.name}</p><h2>{q.prompt}</h2>
        <ol>{q.options.map((o, i) => <li key={o} className={clsx(`pad${i}`, r && (r.answer === i ? 'right' : 'off'))}><b>{'ABCD'[i]}</b>{o}</li>)}</ol>
        {r ? <p><b className={mine?.[1] ? 't-good' : 't-bad'}>{mine ? (mine[1] ? `Right, +${mine[1]}. ` : 'Not this time. ') : ''}</b>{r.explanation}</p> : teacher !== you && <p className="dim">{isTouch() ? 'Use the stick' : 'Use the arrow keys or WASD'} to stand on the pad with the right answer before the time is up.</p>}
      </section>}
      {!q && left !== null && <div className="big-count">{Math.ceil(left)}</div>}
      {isTouch() && teacher !== you && <Stick onMove={(x, y) => arena.current?.steer(x, y)} />}
    </>
  )
}

const DropZone = lazy(() => import('../dropzone/DropZone'))
function DuelView({ m, room, leave }: { m: Match; room: RoomInfo; leave: () => void }) {
  const left = useClock(m.ends), game = gameById.get(room.subject)!, l = m.level, teacher = room.classroom && room.players.find((p) => p.id === room.you)?.host
  // Worked out while rendering, not afterwards: the workbench makes its answer slots from the first level it is given.
  const seed = l?.seed, difficulty = l?.difficulty, level = useMemo(() => (seed && difficulty ? seededLevel(game, seed, difficulty) : null), [game, seed, difficulty])
  const { move } = m, judge = useCallback(async (values: number[]) => ({ verdict: (await move(values)).verdict }), [move])
  const done = m.verdict?.done ?? l?.done ?? false, tries = m.verdict?.tries ?? l?.tries ?? 0, mine = m.solution?.gained.find(([id]) => id === room.you)
  const top = <><button type="button" className="icon" aria-label="Leave the match" onClick={leave}><LogOut size={19} /></button><h1>{game.name}<small>{l ? `Level ${l.round + 1} of ${room.rounds}` : 'Get ready'}</small></h1><span className="fill" /><Line m={m} />{left !== null && <span className={clsx('timer num', left < 15 && 'low')}>{left > 60 ? `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : Math.ceil(left)}</span>}</>
  if (!l || !level) return <><header className="bar-top">{top}</header><div className="big-count">{left === null ? '' : Math.ceil(left)}</div><Scores room={room} /></>
  if (teacher) return <><header className="bar-top">{top}</header><div className="watch"><h2>{level.title}</h2><p className="lead">{level.brief}</p><div className="given">{level.given.map((g) => <span key={g}>{g}</span>)}</div>{m.solution && <ul className="working">{m.solution.lines.map((x) => <li key={x}>{x}</li>)}</ul>}</div><Scores room={room} others={m.others} /></>
  if (game.action) return (
    <>
      <Suspense fallback={null}><DropZone key={l.seed} level={level as Level<Mission>} judge={judge} guide={false} top={top} closed={done || Boolean(m.solution)} deadline={m.ends}
        after={m.solution ? <p><b className="note">{mine?.[1] ? `+${mine[1]} points` : 'No points this time'}</b></p> : <p className="note">Done. Waiting for the others.</p>} /></Suspense>
      <Scores room={room} others={m.others} />
    </>
  )
  return (
    <>
      <Workbench key={l.seed} game={game} level={level} judge={judge} closed={done || Boolean(m.solution)} top={top}
        after={m.solution ? <div style={{ display: 'grid', gap: 10 }}><p><b className="note">{mine?.[1] ? `+${mine[1]} points` : 'No points this time'}</b></p><p className="dim">One way to solve it:</p><ul className="working">{m.solution.lines.map((x) => <li key={x}>{x}</li>)}</ul></div> : done ? <p className="note">Done. Waiting for the others.</p> : <p className="dim">Three tries. The first counts most, and speed adds at most 10 points.{tries > 0 && ` Tries used: ${tries}.`}</p>} />
      <Scores room={room} others={m.others} />
    </>
  )
}

function Over({ m, room, leave }: { m: Match; room: RoomInfo; leave: () => void }) {
  const { table, teams } = m.over!, me = table.find((p) => p.id === room.you), host = room.players.find((p) => p.id === room.you)?.host
  useEffect(() => { play(me?.place === 1 && me.score ? 'finish' : 'medal') }, [me?.place, me?.score])
  return (
    <div className="over"><div>
      <h1>{me && table.every((p) => !p.score) ? 'Nobody scored' : me ? (me.place === 1 ? (teams ? 'Your team wins' : table.length > 1 ? 'You win' : 'Finished') : `You are number ${me.place}`) : 'Finished'}</h1>
      {teams && <p className="lead">Orange {teams[0]}, blue {teams[1]}. A team scores the average of its players.</p>}
      <ol>{table.map((p) => <li key={p.id} className={clsx(p.id === room.you && 'me', p.team !== null && `team${p.team}`)}><b className="num">{p.place}</b><Avatar value={p.avatar} size={38} /><span>{p.name}<small>{p.right} of {room.rounds} right{p.ratingChange ? `, rating ${p.ratingChange > 0 ? '+' : '−'}${Math.abs(p.ratingChange)}` : ''}</small></span><b className="num">{p.score}</b></li>)}</ol>
      {me && <b className="earned">+{me.xp} XP</b>}
      <div className="given">{host && !room.ranked ? <button type="button" className="go" onClick={() => m.send({ t: 'again' })}>Play again</button> : !room.ranked && <p className="dim">The host can start another match.</p>}<button type="button" className="alt" onClick={leave}>Leave</button></div>
    </div></div>
  )
}

export default function MatchView({ m }: { m: Match }) {
  const room = m.room!, [going, setGoing] = useState(false), leave = () => (room.phase === 'over' ? m.send({ t: 'leave' }) : setGoing(true))
  useEffect(() => { wakeAudio() }, [])
  const subject = room.mode === 'duel' ? topicById.get(gameById.get(room.subject)!.topic)!.unit.subject : 'physics'
  return (<>
    <Confirm open={going} title="Leave this match?" action="Leave" onNo={() => setGoing(false)} onYes={() => { setGoing(false); m.send({ t: 'leave' }) }}><p>You cannot come back to it.</p></Confirm>
    <div className="jv tg match" style={{ '--night': SUBJECT_COLORS[subject] } as React.CSSProperties}>
      {room.phase === 'over' && m.over ? <Over m={m} room={room} leave={leave} /> : room.mode === 'arena' ? <ArenaView m={m} room={room} leave={leave} /> : <DuelView m={m} room={room} leave={leave} />}
      {m.line === 'lost' && <p className="lost" role="alert">The connection dropped. Your place is kept for 45 seconds.</p>}
    </div>
  </>)
}
