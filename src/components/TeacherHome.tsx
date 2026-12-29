/** The start page of a teacher: every class at a glance, and the students who may need a word. */
import { useQueries, useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { School, Swords } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EXAMS, unitById } from '../../shared/syllabus'
import { api } from '../lib/api'
import { FLAG } from './ClassInsight'
import { Empty, Panel, QueryState } from './ui'

const MOST = 8
const Figure = ({ label, value, about }: { label: string; value: string | number; about: string }) => <div className="panel !p-5"><span className="soft">{label}</span><p className="text-[30px] font-extrabold leading-tight tabular-nums tracking-tight">{value}</p><span className="hint">{about}</span></div>

export default function TeacherHome() {
  const rooms = useQuery({ queryKey: ['classrooms'], queryFn: api.classrooms }), classes = rooms.data?.teaching.filter((c) => !c.archived) ?? [], shown = classes.slice(0, MOST)
  const insights = useQueries({ queries: shown.map((c) => ({ queryKey: ['classroom', c.id, 'insight'], queryFn: () => api.classInsight(c.id) })) }), ready = insights.every((q) => !q.isPending)
  const students = insights.flatMap((q, i) => (q.data?.students ?? []).map((s) => ({ ...s, room: shown[i] }))), flagged = students.filter((s) => s.flags.length).sort((a, b) => b.flags.length - a.flags.length), people = new Set(students.map((s) => s.id)), week = new Set(students.filter((s) => s.lastSeen && Date.now() - Date.parse(s.lastSeen) < 7 * 86_400_000).map((s) => s.id))
  return (
    <QueryState query={rooms}>{() => !classes.length ? <Panel><Empty icon={School} title="Make your first classroom"><p>Students join with a code. Then you can set work, give tests and see how each one is doing.</p><Link to="/classrooms" className="btn btn-primary">Make a classroom</Link></Empty></Panel> : (
      <>
        <section className="grid gap-4 sm:grid-cols-3" aria-label="Overview"><Figure label="Students" value={ready ? people.size : '-'} about={`in ${classes.length} classroom${classes.length === 1 ? '' : 's'}`} /><Figure label="Studied this week" value={ready ? week.size : '-'} about={people.size ? `${Math.round(100 * week.size / people.size)}% of your students` : 'Nobody has joined yet'} /><Figure label="May need a word" value={ready ? new Set(flagged.map((s) => s.id)).size : '-'} about="quiet, late or with low mastery" /></section>
        <div className="grid items-start gap-6 xl:grid-cols-[7fr_5fr]">
          <Panel title="Your classes" actions={<Link to="/classrooms" className="link">All classrooms</Link>}><ul className="grid gap-4 sm:grid-cols-2">{shown.map((c, i) => { const d = insights[i].data, weak = d?.units[0], active = d?.students.filter((s) => s.lastSeen && Date.now() - Date.parse(s.lastSeen) < 7 * 86_400_000).length; return <li key={c.id}><Link to={`/classrooms/${c.id}`} className={`class-card h-full ${c.exam}`}><strong>{c.name}</strong><span>{EXAMS[c.exam].name}. {c.students} student{c.students === 1 ? '' : 's'}, {c.assignments} assignment{c.assignments === 1 ? '' : 's'}</span><span>{d ? c.students === 0 ? 'Waiting for students to join' : `${active} of ${c.students} studied this week${weak ? `. Weakest: ${unitById.get(weak.id)!.name}, ${weak.mastery}%` : ''}` : 'Loading'}</span></Link></li> })}</ul></Panel>
          <Panel title="Who may need a word">{!ready ? <div className="skeleton h-28" role="status" aria-label="Loading" /> : flagged.length ? <ul className="grid gap-3">{flagged.slice(0, 8).map((s) => <li key={`${s.room.id}-${s.id}`} className="caption"><Link to={`/classrooms/${s.room.id}?student=${s.id}`} className="topic-link">{s.name}</Link><span className="hint block">{s.room.name}{s.weakest ? `. Weakest: ${unitById.get(s.weakest)!.name}` : ''}</span><span className="mt-1.5 flex flex-wrap gap-1.5">{s.flags.map((f) => <span key={f} className={clsx('badge', f === 'quiet' ? 'medium' : 'hard')}>{FLAG[f]}</span>)}</span></li>)}</ul> : <p className="soft">{people.size ? 'Everybody is studying and on time.' : 'Students show up here after they join.'}</p>}</Panel>
        </div>
        <Link to={`/classrooms/${shown[0].id}`} className="mini-next mixed !p-4"><span className="mark"><Swords size={22} aria-hidden /></span><span><strong>Run a live match</strong><span>Open a classroom and choose Live match. Its students are called in by notification.</span></span></Link>
      </>
    )}</QueryState>
  )
}
