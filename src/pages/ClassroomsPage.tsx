/** All classrooms of a teacher or a student. */
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { EXAMS, type Exam } from '../../shared/syllabus'
import type { ClassSummary } from '../../shared/types'
import { Button, PageHeader, Panel, QueryState } from '../components/ui'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const Rooms = ({ list, mine }: { list: ClassSummary[]; mine: boolean }) => <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((c) => <li key={c.id}><Link to={`/classrooms/${c.id}`} className={`class-card ${c.exam}`}><strong>{c.name}</strong><span>{mine ? `${EXAMS[c.exam].name}. ${count(c.students, 'student')}, ${count(c.assignments, 'assignment')}` : `${EXAMS[c.exam].name}, with ${c.teacher}`}</span>{c.archived && <span className="badge">Archived</span>}</Link></li>)}</ul>

export default function ClassroomsPage() {
  const { user } = useMe(), client = useQueryClient(), navigate = useNavigate(), [params] = useSearchParams(), rooms = useQuery({ queryKey: ['classrooms'], queryFn: api.classrooms }), [name, setName] = useState(''), [exam, setExam] = useState<Exam>(user.exam), [code, setCode] = useState(params.get('join') ?? '')
  const go = (id: number) => { void client.invalidateQueries({ queryKey: ['classrooms'] }); void client.invalidateQueries({ queryKey: ['assignments'] }); navigate(`/classrooms/${id}`) }
  const create = useMutation({ mutationFn: () => api.createClassroom({ name, exam }), onSuccess: ({ id }) => go(id), onError: (e) => toast.error(e.message) }), join = useMutation({ mutationFn: () => api.joinClassroom(code), onSuccess: (c) => { toast.success(`You joined ${c.name}`); go(c.id) }, onError: (e) => toast.error(e.message) })
  const teacher = user.role !== 'student'
  return (
    <>
      <PageHeader title="Classrooms" intro={teacher ? 'Set work, run live matches and see how each student is doing.' : 'Join your teacher\'s classroom with its code. Your teacher then sees your progress in JEEVERSE.'} />
      <QueryState query={rooms}>{({ teaching, joined }) => <>
        {teacher && <Panel title="You teach">{teaching.length ? <Rooms list={teaching} mine /> : <p className="soft">You have no classroom yet. Make one below and give its code to your students.</p>}</Panel>}
        {(joined.length > 0 || !teacher) && <Panel title="You belong to">{joined.length ? <Rooms list={joined} mine={false} /> : <p className="soft">You are not in a classroom yet.</p>}</Panel>}
      </>}</QueryState>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {teacher && <Panel title="New classroom"><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); create.mutate() }}><label className="grid gap-1.5"><span className="font-bold">Name</span><input className="input" maxLength={60} placeholder="Class 12 B, Physics" value={name} onChange={(e) => setName(e.target.value)} /></label><div className="flex gap-2" role="group" aria-label="Exam">{(['jee', 'neet'] as const).map((x) => <button key={x} type="button" className="toggle" aria-pressed={exam === x} onClick={() => setExam(x)}>{EXAMS[x].name}</button>)}</div><Button type="submit" variant="primary" className="justify-self-start" busy={create.isPending} disabled={name.trim().length < 2}>Create classroom</Button></form></Panel>}
        <Panel title="Join a classroom"><form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); join.mutate() }}><label className="grid gap-1.5"><span className="font-bold">Classroom code</span><input className="input !w-44 uppercase tracking-widest" maxLength={10} value={code} onChange={(e) => setCode(e.target.value)} /></label><Button type="submit" variant={teacher ? undefined : 'primary'} busy={join.isPending} disabled={code.trim().length < 6}>Join</Button></form><p className="hint mt-3">Six letters and digits from your teacher. This is not the code of a match room.</p></Panel>
      </div>
    </>
  )
}
