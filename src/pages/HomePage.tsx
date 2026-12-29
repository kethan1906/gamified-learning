/** The dashboard: what to do next first, then today, then how it is going. Every number comes from the student's own work. */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { ArrowRight, Check, Coins, Flame, MessageCircleQuestion, RotateCcw, Swords, Target, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { gameById, levelOf, LIVE } from '../../shared/games'
import { BADGES } from '../../shared/progression'
import { SUBJECT_NAMES, topicById, unitById } from '../../shared/syllabus'
import type { Dashboard, Mission } from '../../shared/types'
import { Button, ExamSwitch, Meter, PageHeader, Panel, QueryState, Ring, Segments, SubjectMark } from '../components/ui'
import Avatar from '../components/ui/Avatar'
import BadgeTile from '../components/ui/BadgeTile'
import LevelMeter from '../components/ui/LevelMeter'
import { useMe } from '../hooks/useMe'
import { useStartPaper } from '../hooks/usePaper'
import { useStudy } from '../hooks/useStudy'
import { api } from '../lib/api'
import { cover } from '../topic/covers'

const weekday = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening' }
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

const Missions = ({ list }: { list: Mission[] }) => <ul className="grid gap-4">{list.map((m) => { const done = m.have >= m.goal; return <li key={m.id} className="grid gap-1.5"><span className="flex justify-between gap-3 text-[15.5px]"><span className="flex items-center gap-2">{done && <Check size={17} className="shrink-0 text-[var(--good)]" aria-label="Done" />}{m.text}</span><span className="soft tabular-nums">{Math.min(m.have, m.goal)}/{m.goal}</span></span><Meter percent={Math.min(100, Math.round((m.have / m.goal) * 100))} label={m.text} /></li> })}</ul>

/** The goal of the day, the last seven days, and the daily and weekly challenges. */
function Today({ d }: { d: Dashboard }) {
  const { stats } = useMe(), [tab, setTab] = useState<'day' | 'week'>('day'), top = Math.max(d.goal, ...d.xpWeek.map((x) => x.xp)), left = d.goal - d.today
  return (
    <Panel title="Your day" actions={<Segments label="Challenges of" value={tab} options={[['day', 'Today'], ['week', 'This week']]} onChange={setTab} />}>
      <div className="grid gap-x-9 gap-y-7 md:grid-cols-2">
        <div className="grid content-start gap-5"><div className="flex items-center gap-5"><Ring share={d.today / d.goal} size={104} width={11} label={`${d.today} of ${d.goal} XP today`}><strong className="block text-[26px] leading-none tracking-tight">{d.today}</strong><span className="hint text-[13px]">of {d.goal} XP</span></Ring><p className="soft text-[15.5px]">{left > 0 ? <><strong className="block text-[17px] text-ink">{left} XP to go today</strong>One or two solved levels will do it.</> : <><strong className="block text-[17px] text-ink">Daily goal reached</strong>Anything more is a head start on tomorrow.</>}</p></div>
          <ol className="week" aria-label="XP in the last seven days">{d.xpWeek.map((x, i) => <li key={x.day} title={`${x.day}: ${x.xp} XP`}><span className="tabular-nums">{x.xp || ''}</span><i style={{ height: `${Math.max(4, (x.xp / top) * 62)}px` }} className={clsx(x.xp >= d.goal && 'met')} /><small>{i === 6 ? 'Today' : weekday(x.day)}</small></li>)}</ol></div>
        <div className="grid content-start gap-5"><Missions list={tab === 'day' ? d.daily : d.weekly} />{tab === 'day' && <div className="caption flex items-center justify-between gap-3"><span><strong className="block">Daily quiz</strong><span className="hint">Five mixed questions, new every day</span></span>{stats.dailyDone ? <span className="badge good"><Check size={14} aria-hidden />Done</span> : <Link to="/quiz/daily" className="btn btn-small btn-primary">Start</Link>}</div>}</div>
      </div>
    </Panel>
  )
}

/** Work set by a teacher comes before everything the page would suggest by itself. */
function Work() {
  const { user } = useMe(), work = useQuery({ queryKey: ['assignments'], queryFn: api.assignments }), rooms = useQuery({ queryKey: ['classrooms'], queryFn: api.classrooms, enabled: user.role !== 'student' })
  const teaching = rooms.data?.teaching.filter((c) => !c.archived) ?? []
  return (
    <>
      {user.role !== 'student' && <Panel title="Your classrooms" actions={<Link to="/classrooms" className="link">All classrooms</Link>}>{teaching.length ? <ul className="grid gap-3 sm:grid-cols-2">{teaching.slice(0, 4).map((c) => <li key={c.id}><Link to={`/classrooms/${c.id}`} className={`class-card ${c.exam}`}><strong>{c.name}</strong><span>{plural(c.students, 'student')}, {plural(c.assignments, 'assignment')}</span></Link></li>)}</ul> : <p className="soft"><Link className="link" to="/classrooms">Make a classroom</Link> to set work and run live matches.</p>}</Panel>}
      {Boolean(work.data?.length) && <Panel title="Set by your teacher" actions={<Link to="/classrooms" className="link">Classrooms</Link>}><ul className="grid gap-3">{work.data!.slice(0, 5).map((a) => <li key={a.id} className="caption flex flex-wrap items-center justify-between gap-3"><span><strong>{a.title}</strong><span className="hint block">{a.classroom}{a.dueAt && `, due ${new Date(a.dueAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`}. {a.have} of {a.goal} done.</span></span><Link to={a.to} className="btn btn-small btn-primary">{a.have ? 'Continue' : 'Start'}</Link></li>)}</ul></Panel>}
    </>
  )
}

function Recent({ d }: { d: Dashboard }) {
  const [tab, setTab] = useState<'games' | 'tests'>('games')
  return (
    <Panel title="Recently played" actions={<Segments label="Show" value={tab} options={[['games', 'Games'], ['tests', 'Tests']]} onChange={setTab} />}>
      {tab === 'games' ? (d.recentGames.length ? <ul className="recent">{d.recentGames.map((g) => { const game = gameById.get(g.game), unit = game && topicById.get(game.topic)?.unit; return <li key={g.at + g.level}><span className="flex min-w-0 items-center gap-3">{unit && <SubjectMark subject={unit.subject} size="small" />}<Link className="topic-link truncate" to={`/play/${g.game}?level=${g.level}`}>{game?.name ?? g.game}</Link></span><span className="hint">{levelOf(g.game, g.level)?.title}</span><b className="tabular-nums">{g.score}<span className="hint font-normal">/100</span></b></li> })}</ul> : <p className="soft">Your last five games will be listed here. <Link className="link" to="/games">Pick one to start.</Link></p>)
        : d.recentPapers.length ? <ul className="recent">{d.recentPapers.map((p) => <li key={p.id}><Link className="topic-link" to={`/paper/${p.id}`}>{p.title}</Link><span className="hint">{p.submittedAt ? new Date(p.submittedAt).toLocaleDateString() : 'Not finished'}</span><b className="tabular-nums">{p.marks === null ? '' : `${p.marks}/${p.maxMarks}`}</b></li>)}</ul> : <p className="soft">Take a <Link className="link" to="/tests">short mock</Link> to see where you stand.</p>}
    </Panel>
  )
}

function Standing() {
  const cup = useQuery({ queryKey: ['cup'], queryFn: api.cup }), board = useQuery({ queryKey: ['leaderboard', 'week', 'everyone'], queryFn: () => api.leaderboard('week') }), you = board.data?.you, played = cup.data?.rounds.filter((r) => r.tries).length ?? 0
  return (
    <Panel title="Compete"><ul className="grid gap-3">
      <li><Link to="/leaderboard" className="mini-next mixed">{you ? <span className={clsx('rank', `r${you.rank}`)}>{you.rank}</span> : <span className="mark small"><Target size={19} aria-hidden /></span>}<span><strong>{you ? `Rank ${you.rank} this week` : 'Leaderboard'}</strong><span>{you ? `${you.xp} XP in the last 7 days` : board.isPending ? 'Loading' : 'Earn XP this week to get a rank'}</span></span></Link></li>
      <li><Link to="/cup" className="mini-next mixed"><span className="mark small"><Trophy size={19} aria-hidden /></span><span><strong>Weekly cup{cup.data && `: ${cup.data.name}`}</strong><span>{cup.data ? `${played} of 5 rounds played, ends ${new Date(cup.data.endsAt).toLocaleDateString(undefined, { weekday: 'long' })}` : 'Five rounds, the same for everybody'}</span></span></Link></li>
      <li><Link to="/multiplayer" className="mini-next mixed"><span className="mark small"><Swords size={19} aria-hidden /></span><span><strong>Play a match</strong><span>With a friend, a class or a stranger</span></span></Link></li>
    </ul></Panel>
  )
}

export default function HomePage() {
  const { user, stats } = useMe(), { exam, setExam } = useStudy(), start = useStartPaper(), earned = new Set(stats.badges.map((b) => b.id))
  const board = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard }), friends = useQuery({ queryKey: ['friends'], queryFn: api.friends }), shown = [...BADGES.filter((b) => earned.has(b.id)), ...BADGES.filter((b) => !earned.has(b.id))].slice(0, 4)
  return (
    <>
      <PageHeader title={`${greeting()}, ${user.name.split(' ')[0]}`}><ExamSwitch exam={exam} onChange={setExam} /></PageHeader>
      <QueryState query={board}>
        {(d) => {
          const [first, ...rest] = d.next, unit = first && unitById.get(first.unit)!, game = first?.kind === 'game' ? Object.values(LIVE).find((g) => g.to === first.to) : undefined
          return (
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_336px]">
              <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
                {first && <Link to={first.to} className={`next-up ${unit.subject}`}>{game && <img src={cover(game.id)} alt="" />}<span><span className="opacity-90">{first.reason}</span><strong>{first.title}</strong><span className="opacity-90">{unit.name}</span><span className="btn btn-pop mt-1">{first.kind === 'game' ? 'Play' : first.kind === 'practice' ? 'Practise' : 'Study'}<ArrowRight size={17} aria-hidden /></span></span></Link>}
                <Work />
                {d.revisionDue > 0 && <div className="caption mixed flex flex-wrap items-center gap-4 !p-4"><span className="mark small"><RotateCcw size={19} aria-hidden /></span><span className="min-w-[200px] flex-1"><strong>{plural(d.revisionDue, 'question')} to revise today</strong><span className="hint block">You missed {d.revisionDue === 1 ? 'it' : 'them'} before. Now is the best moment to try again.</span></span><Button small variant="primary" busy={start.isPending} onClick={() => start.mutate({ kind: 'revision' })}>Revise now</Button></div>}
                <Today d={d} />
                {rest.length > 0 && <section className="grid gap-3"><h2 className="panel-title">Recommended for you</h2><ul className="grid gap-3 md:grid-cols-3">{rest.map((n) => { const s = unitById.get(n.unit)!.subject; return <li key={n.to}><Link to={n.to} className={`mini-next ${s}`}><SubjectMark subject={s} /><span className="min-w-0"><strong>{n.title}</strong><span>{n.reason}</span></span></Link></li> })}</ul></section>}
                <Panel title="Subjects" actions={<Link to="/learn" className="link">All subjects</Link>}>
                  <ul className="grid gap-5">{d.subjects.map((s) => <li key={s.id} className={s.id}><Link to={`/learn?subject=${s.id}`} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 no-underline"><SubjectMark subject={s.id} /><span className="grid gap-1.5"><span className="flex justify-between gap-3"><strong>{SUBJECT_NAMES[s.id]}</strong><span className="hint tabular-nums">Mastery {s.mastery}%</span></span><Meter percent={s.mastery} label={`${SUBJECT_NAMES[s.id]} mastery`} /><span className="hint">{s.touched} of {s.units} chapters started</span></span></Link></li>)}</ul>
                  {d.weak.length > 0 && <div className="rule mt-5 pt-4"><h3 className="mb-2 font-bold">Chapters that need work</h3><ul className="flex flex-wrap gap-2">{d.weak.map((w) => <li key={w.unit}><Link className="chip" to={`/learn/${w.unit}`}>{unitById.get(w.unit)!.name}<span className="soft tabular-nums">{w.mastery}%</span></Link></li>)}</ul></div>}
                </Panel>
                <Recent d={d} />
              </div>
              <aside className="grid gap-6 md:grid-cols-2 xl:grid-cols-1">
                <LevelMeter xp={stats.xp}><Link to="/profile" className="flex items-center gap-3 rounded-xl bg-white/10 p-2.5 no-underline hover:bg-white/20"><Avatar value={user.avatar} size={42} /><span className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-[14.5px] font-semibold"><span className="flex items-center gap-1.5"><Flame size={16} aria-hidden />{plural(stats.streak, 'day')}</span><span className="flex items-center gap-1.5"><Coins size={16} aria-hidden />{plural(d.coins, 'coin')}</span><span className="flex items-center gap-1.5"><Swords size={16} aria-hidden />{user.rating}</span></span></Link></LevelMeter>
                <Link to="/ask" className="subject-card mixed !grid-cols-[auto_1fr] items-center"><span className="mark"><MessageCircleQuestion size={24} aria-hidden /></span><span><strong className="block">Stuck on something?</strong><span className="hint">Ask, and get it explained.</span></span></Link>
                <Standing />
                <Panel title="Badges" actions={<Link to="/profile" className="link">{stats.badges.length} of {BADGES.length}</Link>}><ul className="grid grid-cols-4 gap-2">{shown.map((b) => <li key={b.id} title={`${b.name}: ${b.how}`} className="grid content-start justify-items-center gap-1.5 text-center text-[13px] font-semibold leading-tight"><BadgeTile id={b.id} earned={earned.has(b.id)} /><span className={clsx(!earned.has(b.id) && 'soft')}>{b.name}</span></li>)}</ul></Panel>
                <Panel title="Friends" actions={<Link to="/multiplayer" className="link">Play</Link>}>{friends.data?.friends.length ? <ul className="grid gap-3">{[...friends.data.friends].sort((a, b) => b.xpWeek - a.xpWeek).slice(0, 5).map((f) => <li key={f.id} className="flex items-center gap-3"><Avatar value={f.avatar} size={36} /><span className="min-w-0 flex-1 truncate font-semibold">{f.name}{f.online && <span className="hint font-normal"> online</span>}</span><span className="hint tabular-nums">{f.xpWeek} XP</span></li>)}</ul> : <p className="soft">Add a friend by code to study and play together.</p>}</Panel>
              </aside>
            </div>
          )
        }}
      </QueryState>
    </>
  )
}
