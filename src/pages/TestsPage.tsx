/** Mocks, subject tests, tests set by a teacher, and how the marks have moved. */
import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { Link, useSearchParams } from 'react-router-dom'
import { EXAMS, SUBJECT_NAMES } from '../../shared/syllabus'
import { testOf } from '../../shared/tests'
import type { PaperSummary } from '../../shared/types'
import { Button, ExamSwitch, PageHeader, Panel, QueryState, SubjectMark } from '../components/ui'
import { useStartPaper } from '../hooks/usePaper'
import { useStudy } from '../hooks/useStudy'
import { api } from '../lib/api'

const FULL = { jee: ['75 questions, 180 minutes', '25 each in mathematics, physics and chemistry: 20 with options and 5 with a whole number to type. +4 for a right answer, −1 for a wrong one, in both parts.'], neet: ['180 questions, 180 minutes', '45 in physics, 45 in chemistry and 90 in biology. +4 for a right answer, −1 for a wrong one.'] } as const
const SHORT = { jee: '15 questions, 36 minutes', neet: '20 questions, 20 minutes' } as const
const SOURCE = { jee: 'The pattern is the one in NTA\'s bulletin for JEE (Main) 2027.', neet: 'The pattern is that of NEET (UG) 2026. NTA had not published the one for 2027 on 29 December 2026.' } as const

/** Marks of the last timed tests as a share of the maximum. Below zero is shown as zero, with the true figure under it. */
function Trend({ list }: { list: PaperSummary[] }) {
  const tests = list.filter((p) => p.timed && p.submittedAt).slice(0, 12).reverse(), share = (p: PaperSummary) => Math.round(100 * (p.marks ?? 0) / p.maxMarks)
  if (tests.length < 2) return null
  const all = tests.map(share), mean = Math.round(all.reduce((s, x) => s + x, 0) / all.length)
  return (
    <Panel title="How your marks are moving" actions={<span className="hint tabular-nums">Best {Math.max(...all)}%, average {mean}%</span>}>
      <ol className="week" aria-label="Marks in your last timed tests">{tests.map((p) => <li key={p.id} title={`${p.title}: ${p.marks} of ${p.maxMarks}`}><span className="tabular-nums">{share(p)}%</span><i className={clsx(share(p) >= mean && 'met')} style={{ height: `${Math.max(4, share(p) * 0.8)}px` }} /><small>{new Date(p.submittedAt!).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></li>)}</ol>
      <p className="hint mt-2">Your last {tests.length} timed tests. Colour marks the ones at or above your average.</p>
    </Panel>
  )
}

export default function TestsPage() {
  const { exam, setExam } = useStudy(), start = useStartPaper(), papers = useQuery({ queryKey: ['papers'], queryFn: api.papers }), busy = start.isPending, [params] = useSearchParams(), set = testOf(params.get('take') ?? '')
  return (
    <>
      <PageHeader title="Tests" intro="The clock runs on the server, so you can close the page and come back while there is time left."><ExamSwitch exam={exam} onChange={setExam} /></PageHeader>
      {set && <div className="caption mixed flex flex-wrap items-center gap-4 !p-4"><span className="min-w-[220px] flex-1"><strong className="block">{set.name}</strong><span className="hint">Set by your teacher, who sees your best marks. The clock starts when you press Start.</span></span><Button variant="primary" busy={busy} onClick={() => start.mutate(set.request)}>Start the test</Button></div>}
      <div className="grid gap-6 md:grid-cols-[7fr_5fr]">
        <section className="mock"><h2>{EXAMS[exam].name} full mock</h2><p className="text-lg font-bold">{FULL[exam][0]}</p><p>{FULL[exam][1]}</p><div className="flex flex-wrap gap-3"><Button className="btn-pop" busy={busy} onClick={() => start.mutate({ kind: 'mock', pattern: exam })}>Start the full mock</Button><Button className="btn-ghost" busy={busy} onClick={() => start.mutate({ kind: 'mock', pattern: `${exam}-short` })}>Short mock: {SHORT[exam]}</Button></div></section>
        <Panel title="Subject tests"><p className="soft mb-4">20 questions from the whole subject, 40 minutes.</p><div className="grid gap-3">{EXAMS[exam].subjects.map((s) => <button key={s} type="button" disabled={busy} className={`mini-next cursor-pointer text-left ${s}`} onClick={() => start.mutate({ kind: 'subject', subject: s, exam })}><SubjectMark subject={s} size="small" /><strong>{SUBJECT_NAMES[s]}</strong></button>)}</div></Panel>
      </div>
      <p className="hint max-w-[75ch]">{SOURCE[exam]} The questions are practice questions made by JEEVERSE. They are not taken from official papers. For a test on one chapter, open it under <Link className="link" to="/learn">Subjects</Link>. The three original <Link className="link" to="/subjects/neet">NEET practice papers</Link> are still here.</p>
      <QueryState query={papers} lines={4}>{(list) => <>
        <Trend list={list} />
        <Panel title="Your tests and practice">{list.length ? <ul className="recent wide">{list.map((p) => <li key={p.id}><Link className="topic-link" to={`/paper/${p.id}`}>{p.title}</Link><span className="hint">{p.submittedAt ? new Date(p.submittedAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'Not finished: continue'}</span><b className="tabular-nums">{p.marks === null ? '' : `${p.marks} / ${p.maxMarks}`}</b></li>)}</ul> : <p className="soft">Finished tests will be listed here with your marks.</p>}</Panel>
      </>}</QueryState>
    </>
  )
}
