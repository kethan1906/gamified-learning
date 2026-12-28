import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { EXAMS, SUBJECT_NAMES } from '../../shared/syllabus'
import { Button, PageHeader, Panel, QueryState } from '../components/ui'
import { useStartPaper } from '../hooks/usePaper'
import { useStudy } from '../hooks/useStudy'
import { api } from '../lib/api'

const FULL = { jee: ['75 questions, 180 minutes', '25 each in mathematics, physics and chemistry: 20 with options and 5 with a number to type. +4 for a right answer, −1 for a wrong one.'], neet: ['180 questions, 180 minutes', '45 in physics, 45 in chemistry and 90 in biology. +4 for a right answer, −1 for a wrong one.'] } as const
const SHORT = { jee: '15 questions, 36 minutes', neet: '20 questions, 20 minutes' } as const

export default function TestsPage() {
  const { exam, setExam } = useStudy(), start = useStartPaper(), papers = useQuery({ queryKey: ['papers'], queryFn: api.papers }), busy = start.isPending
  return (
    <>
      <PageHeader title="Tests" intro="The clock runs on the server, so you can close the page and come back while there is time left."><div className="flex gap-2" role="group" aria-label="Exam">{(['jee', 'neet'] as const).map((e) => <button key={e} type="button" className="toggle" aria-pressed={exam === e} onClick={() => setExam(e)}>{EXAMS[e].name}</button>)}</div></PageHeader>
      <div className="grid gap-6 md:grid-cols-[7fr_5fr]">
        <section className="mock"><h2>{EXAMS[exam].name} full mock</h2><p className="text-lg font-bold">{FULL[exam][0]}</p><p>{FULL[exam][1]}</p><div className="flex flex-wrap gap-3"><Button className="btn-pop" busy={busy} onClick={() => start.mutate({ kind: 'mock', pattern: exam })}>Start the full mock</Button><Button className="btn-ghost" busy={busy} onClick={() => start.mutate({ kind: 'mock', pattern: `${exam}-short` })}>Short mock: {SHORT[exam]}</Button></div></section>
        <Panel title="Subject tests"><p className="soft mb-4">20 questions from the whole subject, 40 minutes.</p><div className="grid gap-3">{EXAMS[exam].subjects.map((s) => <Button key={s} busy={busy} onClick={() => start.mutate({ kind: 'subject', subject: s, exam })}>{SUBJECT_NAMES[s]}</Button>)}</div></Panel>
      </div>
      <p className="hint max-w-[75ch]">The questions are practice questions made by JEEVERSE in the pattern of the exam. They are not taken from official papers. For a test on one unit, open it in the <Link className="link" to="/learn">syllabus</Link>. The three original <Link className="link" to="/subjects/neet">NEET practice papers</Link> are still here.</p>
      <Panel title="Your tests and practice">
        <QueryState query={papers}>{(list) => (list.length ? <ul className="recent wide">{list.map((p) => <li key={p.id}><Link className="link" to={`/paper/${p.id}`}>{p.title}</Link><span className="hint">{p.submittedAt ? new Date(p.submittedAt).toLocaleString() : 'Not finished: continue'}</span><b className="tabular-nums">{p.marks === null ? '' : `${p.marks} / ${p.maxMarks}`}</b></li>)}</ul> : <p className="soft">Finished tests will be listed here with your marks.</p>)}</QueryState>
      </Panel>
    </>
  )
}
