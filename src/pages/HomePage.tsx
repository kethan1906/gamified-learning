/** The dashboard: what to do next first, then how it is going. Every number comes from the student's own work. */
import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { Check, Coins, Flame, Swords } from 'lucide-react'
import { Link } from 'react-router-dom'
import { gameById, levelOf, LIVE } from '../../shared/games'
import { EXAMS, SUBJECT_NAMES, unitById } from '../../shared/syllabus'
import type { Dashboard, Mission } from '../../shared/types'
import { Button, Meter, PageHeader, Panel, QueryState } from '../components/ui'
import Avatar from '../components/ui/Avatar'
import LevelMeter from '../components/ui/LevelMeter'
import { useMe } from '../hooks/useMe'
import { useStartPaper } from '../hooks/usePaper'
import { useStudy } from '../hooks/useStudy'
import { api } from '../lib/api'
import { cover } from '../topic/covers'

const weekday = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })
const hours = new Date().getHours(), greeting = hours < 12 ? 'Good morning' : hours < 17 ? 'Good afternoon' : 'Good evening'

function Goal({ d }: { d: Dashboard }) {
  const share = Math.min(1, d.today / d.goal), r = 52, top = Math.max(d.goal, ...d.xpWeek.map((x) => x.xp))
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label={`${d.today} of ${d.goal} XP today`}><circle cx="66" cy="66" r={r} fill="none" stroke="var(--track)" strokeWidth="13" />{share > 0 && <circle cx="66" cy="66" r={r} fill="none" stroke="var(--zap)" strokeWidth="13" strokeLinecap="round" strokeDasharray={`${share * 2 * Math.PI * r} 999`} transform="rotate(-90 66 66)" />}<text x="66" y="66" textAnchor="middle" fontSize="32" fontWeight="800" letterSpacing="-1.5">{d.today}</text><text x="66" y="86" textAnchor="middle" fontSize="14" fill="var(--ink-soft)">of {d.goal} XP</text></svg>
      <ol className="week" aria-label="XP in the last seven days">{d.xpWeek.map((x, i) => <li key={x.day} title={`${x.day}: ${x.xp} XP`}><span className="tabular-nums">{x.xp || ''}</span><i style={{ height: `${Math.max(3, (x.xp / top) * 74)}px` }} className={clsx(x.xp >= d.goal && 'met')} /><small>{i === 6 ? 'Today' : weekday(x.day)}</small></li>)}</ol>
    </div>
  )
}
const Missions = ({ list }: { list: Mission[] }) => <ul className="grid gap-3">{list.map((m) => <li key={m.id} className="grid gap-1.5"><span className="flex justify-between gap-3"><span className={clsx(m.have >= m.goal && 'font-bold')}>{m.text}</span><span className="flex items-center gap-1 tabular-nums">{m.have >= m.goal && <Check size={16} aria-label="Done" />}{m.have}/{m.goal}</span></span><Meter percent={Math.round((m.have / m.goal) * 100)} label={m.text} /></li>)}</ul>

/** Work set by a teacher comes before everything the page would suggest by itself. */
function Work() {
  const { user } = useMe(), work = useQuery({ queryKey: ['assignments'], queryFn: api.assignments }), rooms = useQuery({ queryKey: ['classrooms'], queryFn: api.classrooms })
  const teaching = rooms.data?.teaching.filter((c) => !c.archived) ?? []
  return (
    <>
      {user.role !== 'student' && <Panel title="Your classrooms" actions={<Link to="/classrooms" className="link">All</Link>}>{teaching.length ? <ul className="grid gap-3 sm:grid-cols-2">{teaching.slice(0, 4).map((c) => <li key={c.id}><Link to={`/classrooms/${c.id}`} className={`class-card ${c.exam}`}><strong>{c.name}</strong><span>{c.students} student{c.students === 1 ? '' : 's'}, {c.assignments} assignment{c.assignments === 1 ? '' : 's'}</span></Link></li>)}</ul> : <p className="soft"><Link className="link" to="/classrooms">Make a classroom</Link> to set work and run live matches.</p>}</Panel>}
      {Boolean(work.data?.length) && <Panel title="Set by your teacher" actions={<Link to="/classrooms" className="link">Classrooms</Link>}><ul className="grid gap-3">{work.data!.slice(0, 5).map((a) => <li key={a.id} className="caption flex flex-wrap items-center justify-between gap-3 !p-4"><span><strong>{a.title}</strong><span className="hint block">{a.classroom}{a.dueAt && `, due ${new Date(a.dueAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`}. {a.have} of {a.goal} done.</span></span><Link to={a.to} className="btn btn-small btn-primary">{a.have ? 'Go on' : 'Start'}</Link></li>)}</ul></Panel>}
    </>
  )
}

export default function HomePage() {
  const { user, stats } = useMe(), { exam, setExam } = useStudy(), start = useStartPaper()
  const board = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard }), friends = useQuery({ queryKey: ['friends'], queryFn: api.friends }), cup = useQuery({ queryKey: ['cup'], queryFn: api.cup })
  return (
    <>
      <PageHeader title={`${greeting}, ${user.name.split(' ')[0]}`}>
        <div className="flex gap-2" role="group" aria-label="Exam">{(['jee', 'neet'] as const).map((e) => <button key={e} type="button" className="toggle" aria-pressed={exam === e} onClick={() => setExam(e)}>{EXAMS[e].name}</button>)}</div>
      </PageHeader>
      <QueryState query={board}>
        {(d) => {
          const [first, ...rest] = d.next, unit = first && unitById.get(first.unit)!, game = first?.kind === 'game' ? Object.values(LIVE).find((g) => g.to === first.to) : undefined
          return (
            <div className="grid items-start gap-6 lg:grid-cols-[8fr_4fr]">
              <div className="grid gap-6">
                <Work />
                {first && <Link to={first.to} className={`next-up ${unit.subject}`}>{game && <img src={cover(game.id)} alt="" />}<span><span>{first.reason}</span><strong>{first.title}</strong><span className="btn btn-pop">{first.kind === 'game' ? 'Play' : 'Study'}</span></span></Link>}
                <ul className="grid gap-3 sm:grid-cols-3">{rest.map((n) => <li key={n.to}><Link to={n.to} className={`mini-next ${unitById.get(n.unit)!.subject}`}><strong>{n.title}</strong><span>{n.reason}</span></Link></li>)}</ul>
                <Panel title="Today"><Goal d={d} /></Panel>
                <Panel title="Mastery by subject" actions={<Link to="/learn" className="link">Syllabus</Link>}>
                  <ul className="grid gap-4">{d.subjects.map((s) => <li key={s.id} className={clsx('subject-bar', s.id)}><span className="flex justify-between gap-3"><strong>{SUBJECT_NAMES[s.id]}</strong><span className="tabular-nums">{s.mastery}%</span></span><div className="track"><div style={{ width: `${s.mastery}%` }} /></div><span className="hint">{s.touched} of {s.units} units started</span></li>)}</ul>
                </Panel>
                <div className="grid gap-6 sm:grid-cols-2">
                  <Panel title="Needs work">{d.weak.length ? <ul className="grid gap-2">{d.weak.map((w) => <li key={w.unit} className="flex items-center justify-between gap-3"><Link className="link" to={`/learn/${w.unit}`}>{unitById.get(w.unit)!.name}</Link><span className="tabular-nums">{w.mastery}%</span></li>)}</ul> : <p className="soft">After four answers in a unit, the ones below 70% show up here.</p>}</Panel>
                  <Panel title="Revision">{d.revisionDue ? <><p className="mb-3">{d.revisionDue} question{d.revisionDue === 1 ? '' : 's'} you missed before {d.revisionDue === 1 ? 'is' : 'are'} due today.</p><Button variant="primary" busy={start.isPending} onClick={() => start.mutate({ kind: 'revision' })}>Revise now</Button></> : <p className="soft">Nothing is due today. Questions you miss come back here after 1, 3, 7, 16 and 35 days.</p>}</Panel>
                </div>
                <div className="grid gap-6 sm:grid-cols-2">
                  <Panel title="Recent games">{d.recentGames.length ? <ul className="recent">{d.recentGames.map((g) => <li key={g.at + g.level}><Link className="link" to={`/play/${g.game}?level=${g.level}`}>{gameById.get(g.game)?.name}</Link><span className="hint">{levelOf(g.game, g.level)?.title}</span><b className="tabular-nums">{g.score}</b></li>)}</ul> : <p className="soft">Your last five games will be listed here.</p>}</Panel>
                  <Panel title="Recent tests" actions={<Link to="/tests" className="link">All tests</Link>}>{d.recentPapers.length ? <ul className="recent">{d.recentPapers.map((p) => <li key={p.id}><Link className="link" to={`/paper/${p.id}`}>{p.title}</Link><span className="hint">{p.submittedAt ? new Date(p.submittedAt).toLocaleDateString() : 'Not finished'}</span><b className="tabular-nums">{p.marks === null ? '' : `${p.marks}/${p.maxMarks}`}</b></li>)}</ul> : <p className="soft">Take a <Link className="link" to="/tests">short mock</Link> to see where you stand.</p>}</Panel>
                </div>
              </div>
              <aside className="grid gap-6">
                <Panel><div className="mb-4 flex items-center gap-4"><Avatar value={user.avatar} size={60} /><div className="flex flex-wrap gap-x-4 gap-y-1"><span className="flex items-center gap-1.5"><Flame size={18} aria-hidden />{stats.streak}-day streak</span><span className="flex items-center gap-1.5"><Coins size={18} aria-hidden />{d.coins} coin{d.coins === 1 ? '' : 's'}</span><span className="flex items-center gap-1.5"><Swords size={18} aria-hidden />Rating {user.rating}</span></div></div><LevelMeter xp={stats.xp} /></Panel>
                <Panel title="Today's missions"><Missions list={d.daily} /></Panel>
                <Panel title="This week"><Missions list={d.weekly} /></Panel>
                <Panel title="Weekly cup">{cup.data && <><p>{cup.data.name}, five rounds, three tries each. {cup.data.rounds.filter((r) => r.tries).length} played.</p><Link to="/cup" className="btn mt-3">Open the cup</Link></>}</Panel>
                <Panel title="Friends" actions={<Link to="/multiplayer" className="link">Play</Link>}>{friends.data?.friends.length ? <ul className="grid gap-3">{[...friends.data.friends].sort((a, b) => b.xpWeek - a.xpWeek).slice(0, 5).map((f) => <li key={f.id} className="flex items-center gap-3"><Avatar value={f.avatar} size={36} /><span className="min-w-0 flex-1 truncate">{f.name}{f.online && <span className="hint"> online</span>}</span><span className="hint tabular-nums">{f.xpWeek} XP this week</span></li>)}</ul> : <p className="soft">Add a friend by code to study and play together.</p>}</Panel>
                <Panel title="Daily quiz">{stats.dailyDone ? <span className="badge easy !text-[15px]"><Check size={16} aria-hidden />Done for today</span> : <><p className="mb-3">Five mixed questions, new every day.</p><Link to="/quiz/daily" className="btn">Start</Link></>}</Panel>
              </aside>
            </div>
          )
        }}
      </QueryState>
    </>
  )
}
