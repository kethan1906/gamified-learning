/** One classroom. The teacher runs it here; a student sees the work that is set and how the class is doing. */
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { Check, Copy } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ACTION_GAMES, gameById, TOPIC_GAMES } from '../../shared/games'
import { MODES, type Mode } from '../../shared/match'
import { EXAMS, SUBJECT_NAMES, topicById, unitById, unitsFor, type Exam } from '../../shared/syllabus'
import type { AssignmentKind, ClassAssignment, ClassDetail } from '../../shared/types'
import { Button, Meter, PageHeader, Panel, QueryState } from '../components/ui'
import Avatar from '../components/ui/Avatar'
import { api } from '../lib/api'

const TEAMS = ['Orange', 'Blue'] as const
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const copy = (text: string, what: string) => navigator.clipboard.writeText(text).then(() => toast.success(`${what} copied`), () => toast.error('Your browser blocked copying. Select the text instead.'))
/** Games for the exam of this class, grouped by subject. */
const gamesFor = (exam: Exam) => TOPIC_GAMES.filter((g) => topicById.get(g.topic)!.unit.exams.includes(exam))
const GameOptions = ({ exam }: { exam: Exam }) => <>{ACTION_GAMES.map((g) => <option key={g.id} value={g.id}>{g.name}: parachute, recoil and battle</option>)}{EXAMS[exam].subjects.map((s) => <optgroup key={s} label={SUBJECT_NAMES[s]}>{gamesFor(exam).filter((g) => topicById.get(g.topic)!.unit.subject === s).map((g) => <option key={g.id} value={g.id}>{g.name}: {topicById.get(g.topic)!.topic.name}</option>)}</optgroup>)}</>
const UnitOptions = ({ exam }: { exam: Exam }) => <>{EXAMS[exam].subjects.map((s) => <optgroup key={s} label={SUBJECT_NAMES[s]}>{unitsFor(exam, s).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</optgroup>)}</>
const Due = ({ a }: { a: { dueAt: string | null } }) => (a.dueAt ? <span className={clsx('badge', new Date(a.dueAt) < new Date() ? 'hard' : 'medium')}>{new Date(a.dueAt) < new Date() ? 'Was due' : 'Due'} {when(a.dueAt)}</span> : null)

function NewAssignment({ c, onDone }: { c: ClassDetail; onDone: () => void }) {
  const units = unitsFor(c.exam), [kind, setKind] = useState<AssignmentKind>('game'), [game, setGame] = useState(gamesFor(c.exam)[0].id), [unit, setUnit] = useState(units[0].id), [topic, setTopic] = useState(units[0].topics[0].id), [goal, setGoal] = useState(3), [note, setNote] = useState(''), [due, setDue] = useState('')
  const levels = gameById.get(game)!.levels.length, target = kind === 'game' ? game : kind === 'topic' ? topic : unit
  const save = useMutation({ mutationFn: () => api.assign(c.id, { kind, target, goal: kind === 'topic' ? 1 : goal, note, dueAt: due ? new Date(`${due}T23:59:00`).toISOString() : null }), onSuccess: () => { toast.success('Set. Everybody in the class has been told.'); onDone() }, onError: (e) => toast.error(e.message) })
  return (
    <form className="caption mb-4 grid gap-4 !p-5" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Kind of work">{([['game', 'Play a game'], ['topic', 'Study a topic'], ['practice', 'Answer questions']] as const).map(([k, text]) => <button key={k} type="button" className="toggle" aria-pressed={kind === k} onClick={() => { setKind(k); setGoal(k === 'practice' ? 10 : 3) }}>{text}</button>)}</div>
      {kind === 'game' && <label className="grid gap-1.5"><span className="font-bold">Game</span><select className="input" value={game} onChange={(e) => setGame(e.target.value)}><GameOptions exam={c.exam} /></select></label>}
      {kind !== 'game' && <label className="grid gap-1.5"><span className="font-bold">Unit</span><select className="input" value={unit} onChange={(e) => { setUnit(e.target.value); setTopic(unitById.get(e.target.value)!.topics[0].id) }}><UnitOptions exam={c.exam} /></select></label>}
      {kind === 'topic' && <label className="grid gap-1.5"><span className="font-bold">Topic</span><select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>{unitById.get(unit)!.topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
      <div className="flex flex-wrap gap-4">
        {kind !== 'topic' && <label className="grid gap-1.5"><span className="font-bold">{kind === 'game' ? 'Levels to solve' : 'Right answers needed'}</span><input className="input !w-36" type="number" min={1} max={kind === 'game' ? levels : 100} value={goal} onChange={(e) => setGoal(Number(e.target.value))} /></label>}
        <label className="grid gap-1.5"><span className="font-bold">Due date (optional)</span><input className="input !w-48" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
      </div>
      <label className="grid gap-1.5"><span className="font-bold">Note to the class (optional)</span><input className="input" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <div className="flex gap-3"><Button type="submit" variant="primary" busy={save.isPending}>Set this work</Button><Button onClick={onDone}>Cancel</Button></div>
    </form>
  )
}

function LiveMatch({ c }: { c: ClassDetail }) {
  const navigate = useNavigate(), [mode, setMode] = useState<Mode>('duel'), [game, setGame] = useState(gamesFor(c.exam)[0].id), [unit, setUnit] = useState<string>(c.exam), [teams, setTeams] = useState(false)
  return (
    <Panel title="Live match">
      <div className="grid gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kind of match">{(['duel', 'arena'] as const).map((k) => <button key={k} type="button" className="toggle" aria-pressed={mode === k} onClick={() => setMode(k)}>{MODES[k].name}</button>)}</div>
        {mode === 'duel' ? <label className="grid gap-1.5"><span className="font-bold">Game</span><select className="input" value={game} onChange={(e) => setGame(e.target.value)}><GameOptions exam={c.exam} /></select></label>
          : <label className="grid gap-1.5"><span className="font-bold">Questions from</span><select className="input" value={unit} onChange={(e) => setUnit(e.target.value)}><option value={c.exam}>{EXAMS[c.exam].name}: all subjects</option><UnitOptions exam={c.exam} /></select></label>}
        <label className="flex items-center gap-2.5"><input type="checkbox" className="h-5 w-5 accent-black" checked={teams} onChange={(e) => setTeams(e.target.checked)} />Play in the teams set below</label>
        <Button variant="primary" className="justify-self-start" disabled={!c.board.length} onClick={() => navigate(`/multiplayer?${new URLSearchParams({ class: String(c.id), mode, subject: mode === 'duel' ? game : unit, ...(teams && { teams: '1' }) })}`)}>Open the room</Button>
        <p className="hint">{c.board.length ? 'Every student gets a notification with the room. You start the match when they are in, and you watch while they play.' : 'Students have to join the classroom first.'}</p>
      </div>
    </Panel>
  )
}

function Report({ classId, student, onClose }: { classId: number; student: number; onClose: () => void }) {
  const report = useQuery({ queryKey: ['student', classId, student], queryFn: () => api.studentReport(classId, student) })
  return (
    <Panel title={report.data ? report.data.name : 'Student'} actions={<Button small onClick={onClose}>Close</Button>}>
      <QueryState query={report}>{(r) => {
        const top = Math.max(1, ...r.xp.map((x) => x.xp)), sum = r.xp.reduce((s, x) => s + x.xp, 0)
        return (
          <div className="grid gap-6">
            <p className="soft">{r.lastSeen ? `Last studied ${when(r.lastSeen)}. ` : 'Has not studied yet. '}{sum} XP in 14 days, {r.topics} topic{r.topics === 1 ? '' : 's'} finished.</p>
            <ol className="week small" aria-label="XP in the last 14 days">{r.xp.map((x) => <li key={x.day} title={`${x.day}: ${x.xp} XP`}><i style={{ height: `${Math.max(3, x.xp / top * 60)}px` }} className={clsx(x.xp > 0 && 'met')} /></li>)}</ol>
            <div><h3 className="mb-2 font-bold">Mastery by unit</h3>{r.units.length ? <ul className="grid gap-3">{r.units.map((u) => <li key={u.id} className="grid gap-1"><span className="flex justify-between gap-3"><span>{unitById.get(u.id)!.name}</span><span className="tabular-nums">{u.mastery}%</span></span><Meter percent={u.mastery} label={unitById.get(u.id)!.name} /><span className="hint">{u.answers} results, {u.topics} of {u.of} topics finished</span></li>)}</ul> : <p className="soft">Nothing yet.</p>}</div>
            <div><h3 className="mb-2 font-bold">Latest games</h3>{r.games.length ? <ul className="recent">{r.games.map((g) => <li key={g.at + g.title}><span>{gameById.get(g.game)?.name}</span><span className="hint">{g.title}{g.solved ? '' : ', not solved'}</span><b className="tabular-nums">{g.score}</b></li>)}</ul> : <p className="soft">No games yet.</p>}</div>
          </div>
        )
      }}</QueryState>
    </Panel>
  )
}

const Progress = ({ a }: { a: ClassAssignment }) => <ul className="mt-3 grid gap-x-10 gap-y-1.5 sm:grid-cols-2">{a.progress.map((p) => <li key={p.id} className="flex items-center justify-between gap-3"><span className="truncate">{p.name}</span><span className="flex items-center gap-1 tabular-nums">{p.have >= a.goal && <Check size={16} aria-label="Done" />}{p.have}/{a.goal}</span></li>)}</ul>

export default function ClassroomPage() {
  const id = Number(useParams().id), client = useQueryClient(), navigate = useNavigate(), room = useQuery({ queryKey: ['classroom', id], queryFn: () => api.classroom(id), refetchInterval: 30_000 }), [adding, setAdding] = useState(false), [student, setStudent] = useState<number | null>(null), [sure, setSure] = useState<string | null>(null)
  const refresh = () => { for (const k of ['classroom', 'classrooms', 'assignments']) void client.invalidateQueries({ queryKey: [k] }) }, act = useMutation({ mutationFn: (work: () => Promise<unknown>) => work(), onSuccess: refresh, onError: (e) => toast.error(e.message) })
  /** Ask once more before something that cannot be taken back. */
  const Twice = ({ k, text, ask, work }: { k: string; text: string; ask: string; work: () => Promise<unknown> }) => (sure === k ? <span className="flex flex-wrap items-center gap-2"><span>{ask}</span><Button small variant="danger" onClick={() => { setSure(null); act.mutate(work) }}>Yes</Button><Button small onClick={() => setSure(null)}>No</Button></span> : <Button small onClick={() => setSure(k)}>{text}</Button>)
  return (
    <>
      <Link to="/classrooms" className="link justify-self-start">Classrooms</Link>
      <QueryState query={room}>{(c) => (
        <>
          <PageHeader title={c.name} intro={c.teaching ? `${EXAMS[c.exam].name}. ${c.board.length} student${c.board.length === 1 ? '' : 's'}.${c.archived ? ' Archived: students no longer see it.' : ''}` : `${EXAMS[c.exam].name}, with ${c.teacher}`}>
            {c.teaching ? <div className="flex items-center gap-3"><div className="text-right"><span className="hint">Classroom code</span><p className="code">{c.code}</p></div><Button small onClick={() => copy(`${location.origin}/classrooms?join=${c.code}`, 'Invite link')}><Copy size={16} aria-hidden />Copy the link</Button></div> : <Twice k="leave" text="Leave" ask="Leave this classroom?" work={async () => { await api.leaveClassroom(id); navigate('/classrooms') }} />}
          </PageHeader>
          <div className="grid items-start gap-6 lg:grid-cols-[7fr_5fr]">
            <div className="grid gap-6">
              <Panel title={c.teaching ? 'Assignments' : 'Your work'} actions={c.teaching && !adding && !c.archived && <Button small variant="primary" onClick={() => setAdding(true)}>Set work</Button>}>
                {adding && <NewAssignment c={c} onDone={() => { setAdding(false); refresh() }} />}
                {c.assignments.length ? <ul className="grid gap-3">{c.assignments.map((a) => (
                  <li key={a.id} className="caption !p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3"><span><strong>{a.title}</strong>{a.note && <span className="hint block">{a.note}</span>}</span><span className="flex flex-wrap items-center gap-2"><Due a={a} />{!c.teaching && (a.have >= a.goal ? <span className="badge easy"><Check size={14} aria-hidden />Done</span> : <Link className="btn btn-small btn-primary" to={a.to}>{a.have ? 'Go on' : 'Start'}</Link>)}</span></div>
                    {c.teaching ? <details className="mt-2"><summary className="cursor-pointer">{a.finished} of {a.progress.length} finished</summary><Progress a={a} /><div className="mt-3"><Twice k={`a${a.id}`} text="Delete this assignment" ask="Delete it? Students keep their scores and XP." work={() => api.unassign(id, a.id)} /></div></details> : <div className="mt-3"><Meter percent={Math.round(a.have / a.goal * 100)} label={a.title} /><span className="hint">{a.have} of {a.goal}</span></div>}
                  </li>
                ))}</ul> : !adding && <p className="soft">{c.teaching ? 'Nothing set yet. Progress is counted from what students really do, so there is nothing to mark.' : 'Your teacher has not set anything yet.'}</p>}
              </Panel>
              {c.teaching && !c.archived && <LiveMatch c={c} />}
              <Panel title="Matches of this class">{c.matches.length ? <div className="grid gap-3">{c.matches.map((m) => <details key={m.id} className="caption"><summary className="cursor-pointer"><strong>{m.subject}</strong>, {MODES[m.mode as Mode].name}, {when(m.at)}. {m.players[0] && `Won by ${m.players.filter((p) => p.place === 1).map((p) => p.name).join(' and ')}`}</summary><table className="plain mt-3"><thead><tr><th>Place</th><th>Student</th><th>Score</th></tr></thead><tbody>{m.players.map((p) => <tr key={p.name + p.place + p.score}><td>{p.place}</td><td>{p.name}{p.team !== null && <span className="hint">, {TEAMS[p.team]}</span>}</td><td>{p.score}</td></tr>)}</tbody></table></details>)}</div> : <p className="soft">Live matches of this class will be listed here.</p>}</Panel>
            </div>
            <div className="grid gap-6">
              {student !== null && <Report classId={id} student={student} onClose={() => setStudent(null)} />}
              <Panel title={c.teaching ? 'Students' : 'This week'} actions={c.teaching && c.board.length > 1 && <Button small onClick={() => act.mutate(() => api.mixTeams(id))}>Mix two even teams</Button>}>
                {c.board.length ? <ol className="grid gap-3">{c.board.map((s) => (
                  <li key={s.id} className={clsx('flex flex-wrap items-center gap-3', s.isYou && 'font-bold')}>
                    <span className="w-6 text-right tabular-nums">{s.rank}</span><Avatar value={s.avatar} size={36} />
                    <span className="min-w-0 flex-1">{c.teaching ? <button type="button" className="link text-left" onClick={() => setStudent(s.id)}>{s.name}</button> : <span>{s.name}{s.isYou && ' (you)'}</span>}<span className="hint block tabular-nums">{s.xpWeek} XP this week{!c.teaching && s.team !== null && `, team ${TEAMS[s.team].toLowerCase()}`}</span></span>
                    {c.teaching && <span className="flex flex-wrap items-center gap-2"><select className="input !w-auto !py-1.5" aria-label={`Team of ${s.name}`} value={s.team ?? ''} onChange={(e) => act.mutate(() => api.setTeam(id, s.id, e.target.value === '' ? null : Number(e.target.value) as 0 | 1))}><option value="">No team</option><option value="0">Orange</option><option value="1">Blue</option></select><Twice k={`s${s.id}`} text="Remove" ask="Remove from the class?" work={async () => { if (student === s.id) setStudent(null); await api.removeStudent(id, s.id) }} /></span>}
                  </li>
                ))}</ol> : <p className="soft">Nobody has joined yet. Give your students the code <strong>{c.code}</strong>.</p>}
              </Panel>
              {c.teaching && <Panel title="Manage"><div className="flex flex-wrap gap-3"><Twice k="code" text="New code" ask="The old code stops working. Go on?" work={() => api.changeClassroom(id, { newCode: true })} />{c.archived ? <Button small onClick={() => act.mutate(() => api.changeClassroom(id, { archived: false }))}>Open it again</Button> : <Twice k="archive" text="Archive" ask="Hide it from students? You can open it again." work={() => api.changeClassroom(id, { archived: true })} />}</div></Panel>}
            </div>
          </div>
        </>
      )}</QueryState>
    </>
  )
}
