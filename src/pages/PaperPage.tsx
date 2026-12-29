/** Sitting a paper: practice with instant answers, or an exam with a clock, a palette and marks at the end. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import clsx from 'clsx'
import { Bookmark, Check, CloudOff, Flag, Maximize, X } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { BADGES } from '../../shared/progression'
import { SUBJECT_NAMES, unitById } from '../../shared/syllabus'
import type { Paper, PaperQuestion, Response, Solution } from '../../shared/types'
import { Button, Confirm, Meter, PageHeader, Panel, QueryState, Segments, useTitle } from '../components/ui'
import { api, ApiError } from '../lib/api'
import { dropPending, loadPending, useOutbox } from '../lib/outbox'

const KEYS = ['A', 'B', 'C', 'D']
const clock = (s: number) => { const t = Math.max(0, Math.ceil(s)), h = Math.floor(t / 3600); return `${h ? `${h}:` : ''}${String(Math.floor(t / 60) % 60).padStart(h ? 2 : 1, '0')}:${String(t % 60).padStart(2, '0')}` }
const REFRESH = ['me', 'dashboard', 'learning', 'unit', 'papers', 'revision', 'leaderboard', 'notifications', 'shop']
const typed = (q: PaperQuestion, v: number) => (q.options ? q.options[v] : `${String(v).replace('-', '−')}${q.unitLabel ? ` ${q.unitLabel}` : ''}`)

/** The arrow keys walk through the options, as in every group of radio buttons. Enter or Space chooses, so nothing is answered by accident. */
const arrows = (e: React.KeyboardEvent<HTMLElement>) => {
  const by = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
  if (!by) return
  const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')], at = all.indexOf(document.activeElement as HTMLButtonElement)
  if (at >= 0) { e.preventDefault(); all[(at + by + all.length) % all.length].focus() }
}

function Report({ id }: { id: string }) {
  const [open, setOpen] = useState(false), [text, setText] = useState(''), send = useMutation({ mutationFn: () => api.report(`question ${id}`, text), onSuccess: () => { toast.success('Thank you. The report was sent.'); setOpen(false); setText('') }, onError: (e) => toast.error(e.message) })
  if (!open) return <button type="button" className="link text-sm" onClick={() => setOpen(true)}>Report a mistake</button>
  return <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); send.mutate() }}><input className="input flex-1" aria-label="What is wrong?" placeholder="What is wrong?" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} autoFocus /><Button small type="submit" busy={send.isPending} disabled={text.trim().length < 3}>Send</Button></form>
}

function Question({ whole, q, n, response, solution, locked, saved, onAnswer, onSave }: { /** Every number in this paper is a whole one. */ whole?: boolean; q: PaperQuestion; n: number; response?: Response; solution?: Solution; locked: boolean; saved: boolean; onAnswer: (v: number | null) => void; onSave: () => void }) {
  const value = response?.value ?? null, [text, setText] = useState(value === null ? '' : String(value))
  const number = Number(text.replace(',', '.').replace('−', '-')), valid = text.trim() !== '' && Number.isFinite(number)
  return (
    <article className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2"><strong className="text-lg">Question {n}</strong><span className={clsx('badge capitalize', q.difficulty)}>{q.difficulty}</span><span className="badge min-w-0 !whitespace-normal">{unitById.get(q.unit)!.name}</span>{q.source && <span className="badge">{q.source}</span>}<span className="flex-1" /><button type="button" className="chip" aria-pressed={saved} aria-label={saved ? 'Remove bookmark' : 'Bookmark this question'} onClick={onSave}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} aria-hidden /></button></div>
      <h2 className="whitespace-pre-line text-[20px] font-semibold !leading-snug !tracking-[-0.01em]">{q.prompt}</h2>
      {q.options ? <div className="grid gap-3" role="radiogroup" aria-label="Options" onKeyDown={arrows}>{q.options.map((o, i) => {
        const right = solution?.answer === i, wrong = solution && value === i && !right
        return <button key={o} type="button" role="radio" aria-checked={value === i} className={clsx('option', right && 'right', wrong && 'wrong', !solution && value === i && 'chosen')} disabled={locked} onClick={() => onAnswer(i)}><span className="key">{right ? <Check size={18} aria-label="Right answer" /> : wrong ? <X size={18} aria-label="Your answer, wrong" /> : KEYS[i]}</span>{o}</button>
      })}</div> : <form className="flex flex-wrap items-center gap-3" onSubmit={(e) => { e.preventDefault(); if (valid) onAnswer(number) }}><label htmlFor="number" className="font-bold">Your answer</label><input id="number" className="input !w-40" inputMode="text" autoComplete="off" value={text} disabled={locked} onChange={(e) => setText(e.target.value)} />{q.unitLabel && <span>{q.unitLabel}</span>}{!locked && <Button small type="submit" disabled={!valid || number === value}>{value === null ? 'Save answer' : number === value ? 'Saved' : 'Change answer'}</Button>}<span className="hint w-full">{whole ? 'Round to the nearest whole number, as in the exam.' : 'Type a number. A whole-number answer has to be exact, others may be off by 1%.'}</span></form>}
      {solution && <div className="explain" aria-live="polite"><strong className="text-lg">{solution.correct === null ? 'Not answered.' : solution.correct ? 'Correct.' : 'Not quite.'}{!q.options && ` The answer is ${typed(q, solution.answer)}.`}</strong><p className="mt-1">{solution.explanation}</p><div className="mt-3"><Report id={q.id} /></div></div>}
    </article>
  )
}

function Review({ paper, onSave }: { paper: Paper; onSave: (id: string) => void }) {
  const [only, setOnly] = useState<'all' | 'wrong' | 'skipped'>('all')
  const rows = paper.questions.map((q, i) => ({ q, n: i + 1, s: paper.solutions[q.id], r: paper.responses[q.id] })), right = rows.filter((x) => x.s.correct).length, wrong = rows.filter((x) => x.s.correct === false).length, seconds = rows.reduce((s, x) => s + (x.r?.seconds ?? 0), 0)
  const group = (key: (q: PaperQuestion) => string) => [...new Map(rows.map((x) => [key(x.q), null])).keys()].map((k) => { const list = rows.filter((x) => key(x.q) === k); return { k, total: list.length, right: list.filter((x) => x.s.correct).length, wrong: list.filter((x) => x.s.correct === false).length, seconds: list.reduce((s, x) => s + (x.r?.seconds ?? 0), 0) } })
  const subjects = group((q) => q.subject), units = group((q) => q.unit).sort((a, b) => a.right / a.total - b.right / b.total), shown = rows.filter((x) => only === 'all' || (only === 'wrong' ? x.s.correct === false : x.s.correct === null))
  return (
    <>
      <PageHeader title={paper.title}><Link to={paper.kind === 'practice' || paper.kind === 'unit' ? `/learn/${paper.questions[0].unit}` : '/tests'} className="btn">Done</Link></PageHeader>
      <section className="marks"><div><span>{paper.timed ? 'Marks' : 'Right answers'}</span><strong>{paper.marks}<small> / {paper.maxMarks}</small></strong></div><dl>{[['Right', right], ['Wrong', wrong], ['Skipped', rows.length - right - wrong], ['Accuracy', right + wrong ? `${Math.round((right / (right + wrong)) * 100)}%` : '-'], ['Time', clock(seconds)]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
      {Boolean(paper.xp || paper.newBadges?.length) && <p className="caption"><strong>+{paper.xp} XP.</strong>{paper.newBadges?.map((b) => ` New badge: ${BADGES.find((x) => x.id === b)!.name}.`)}</p>}
      {(subjects.length > 1 || units.length > 1) && <div className="grid items-start gap-6 md:grid-cols-2">
        {subjects.length > 1 && <Panel title="By subject"><div className="scroll-x" tabIndex={0} role="region" aria-label="Marks by subject"><table className="plain"><thead><tr><th>Subject</th><th>Right</th><th>Wrong</th><th>Marks</th><th>Time</th></tr></thead><tbody>{subjects.map((s) => <tr key={s.k}><td>{SUBJECT_NAMES[s.k as 'physics']}</td><td>{s.right}/{s.total}</td><td>{s.wrong}</td><td>{s.right * paper.right + s.wrong * paper.wrong}</td><td>{clock(s.seconds)}</td></tr>)}</tbody></table></div></Panel>}
        <Panel title="Chapters to look at first"><ul className="recent">{units.slice(0, 6).map((u) => <li key={u.k}><Link className="link" to={`/learn/${u.k}`}>{unitById.get(u.k)!.name}</Link><span /><b className="tabular-nums">{u.right}/{u.total}</b></li>)}</ul></Panel>
      </div>}
      <div className="flex flex-wrap items-center gap-2"><h2 className="panel-title mr-3">Solutions</h2><Segments label="Show" value={only} options={[['all', 'All'], ['wrong', `Wrong (${wrong})`], ['skipped', `Skipped (${rows.length - right - wrong})`]]} onChange={setOnly} /></div>
      {wrong > 0 && <p className="hint">The {wrong} you got wrong {wrong === 1 ? 'is' : 'are'} on your <Link className="link" to="/revise">revision list</Link> for tomorrow.</p>}
      {shown.length === 0 && <p className="soft">None.</p>}
      {shown.map(({ q, n, s, r }) => <Panel key={q.id}><Question q={q} n={n} response={r} solution={s} locked saved={paper.saved.includes(q.id)} onAnswer={() => {}} onSave={() => onSave(q.id)} /></Panel>)}
    </>
  )
}

function Sitting({ paper }: { paper: Paper }) {
  const client = useQueryClient(), key = ['paper', paper.id], patch = (f: (p: Paper) => Paper) => client.setQueryData<Paper>(key, (p) => p && f(p))
  const [index, setIndex] = useState(() => Math.max(0, paper.questions.findIndex((q) => paper.responses[q.id]?.value == null))), [ask, setAsk] = useState(false), [now, setNow] = useState(Date.now())
  const q = paper.questions[index], response = paper.responses[q.id], solution = paper.solutions[q.id], since = useRef(Date.now()), spent = useRef<Record<string, number>>({}), palette = useRef<HTMLDialogElement>(null)
  useTitle(paper.title)
  // The page may have the wrong time. Only the difference to the server's clock matters.
  const offset = useMemo(() => Date.parse(paper.now) - Date.now(), [paper.now]), left = paper.endsAt ? (Date.parse(paper.endsAt) - now - offset) / 1000 : null

  const closed = () => { toast.error('Time was up on the server, so the last change could not count.'); void client.invalidateQueries({ queryKey: key }) }
  const outbox = useOutbox(paper.id, { closed, refused: (_q, message) => toast.error(`Not saved: ${message}`) })
  const finish = useMutation({ mutationFn: () => api.submitPaper(paper.id, paper.timed ? outbox.waiting() : {}), onSuccess: (p) => { outbox.clear(); if (document.fullscreenElement) void document.exitFullscreen(); client.setQueryData(key, p); window.scrollTo(0, 0); REFRESH.forEach((k) => void client.invalidateQueries({ queryKey: [k] })) }, onError: (e) => toast.error(e instanceof ApiError && e.status === 0 ? 'No connection. Your answers are kept on this device. Submit again when you are back online.' : e.message, { id: 'submit' }) })
  const { mutate: submit, isPending: submitting } = finish
  useEffect(() => { if (left === null) return; const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t) }, [left === null]) // eslint-disable-line react-hooks/exhaustive-deps
  const over = left !== null && left <= 0
  // When the time is up the paper hands itself in. Without a connection it keeps trying.
  useEffect(() => { if (!over) return; submit(); const t = setInterval(() => submit(), 6000); return () => clearInterval(t) }, [over, submit])

  /** Time counts for the question that is on the screen. */
  const seconds = (id: string) => { const add = (Date.now() - since.current) / 1000; since.current = Date.now(); spent.current[id] = (spent.current[id] ?? paper.responses[id]?.seconds ?? 0) + Math.min(add, 900); return spent.current[id] }
  const send = async (id: string, change: Partial<Response>) => {
    const before = client.getQueryData<Paper>(key)!.responses[id], next: Response = { value: before?.value ?? null, marked: before?.marked ?? false, ...change, seconds: seconds(id) }
    patch((p) => ({ ...p, responses: { ...p.responses, [id]: next } }))
    if (paper.timed) return outbox.put(id, next)
    try { const r = await api.respond(paper.id, id, next); if (r.solution) { patch((p) => ({ ...p, solutions: { ...p.solutions, [id]: r.solution! } })); if (r.xp) toast.success(`+${r.xp} XP`) } } catch (e) { if (e instanceof ApiError && e.status === 409) { void client.invalidateQueries({ queryKey: key }); return } patch((p) => ({ ...p, responses: { ...p.responses, [id]: before! } })); toast.error(`Not saved: ${(e as Error).message}`) }
  }
  const go = (i: number) => { if (paper.timed && response) void send(q.id, {}); else seconds(q.id); setIndex(i); palette.current?.close() }
  const save = async (id: string) => { const on = !paper.saved.includes(id); patch((p) => ({ ...p, saved: on ? [...p.saved, id] : p.saved.filter((x) => x !== id) })); try { await api.bookmark(paper.id, id, on); void client.invalidateQueries({ queryKey: ['revision'] }) } catch (e) { toast.error((e as Error).message) } }
  const answered = paper.questions.filter((x) => paper.responses[x.id]?.value != null).length, marked = paper.questions.filter((x) => paper.responses[x.id]?.marked).length, last = index === paper.questions.length - 1
  const grid = [...new Map(paper.questions.map((x) => [x.subject, null])).keys()].map((s) => <div key={s} className="grid gap-2">{paper.timed && <strong>{SUBJECT_NAMES[s]}</strong>}<div className="palette">{paper.questions.map((x, i) => x.subject === s && <button key={x.id} type="button" aria-current={i === index} aria-label={`Question ${i + 1}${paper.responses[x.id]?.value != null ? ', answered' : ''}${paper.responses[x.id]?.marked ? ', marked' : ''}`} className={clsx(paper.responses[x.id]?.value != null && 'done', paper.responses[x.id]?.marked && 'flag', paper.solutions[x.id]?.correct === false && 'bad')} onClick={() => go(i)}>{i + 1}</button>)}</div></div>)

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_290px]">
      <div className="grid gap-5">
        <div className="exam-bar"><h1>{paper.title}</h1>{left !== null && <span role="timer" className={clsx('exam-clock', left < 300 && 'low')}>{clock(left)}</span>}{paper.timed && <span className={clsx('save-state', outbox.state)} role="status">{outbox.state === 'offline' ? <><CloudOff size={15} aria-hidden />Offline: kept on this device</> : outbox.state === 'saving' ? 'Saving' : <><Check size={15} aria-hidden />Saved</>}</span>}{paper.timed && document.fullscreenEnabled && <button type="button" className="chip max-lg:hidden" aria-label="Full screen" title="Full screen" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}><Maximize size={16} aria-hidden /></button>}<Button small className="lg:hidden" onClick={() => palette.current?.showModal()}>Questions</Button></div>
        <Meter percent={Math.round((answered / paper.questions.length) * 100)} label="Answered" />
        <Panel><Question key={q.id} whole={paper.kind === 'mock' || paper.kind === 'subject'} q={q} n={index + 1} response={response} solution={solution} locked={Boolean(solution) || submitting} saved={paper.saved.includes(q.id)} onAnswer={(v) => void send(q.id, { value: v })} onSave={() => void save(q.id)} /></Panel>
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={index === 0} onClick={() => go(index - 1)}>Previous</Button>
          {paper.timed && <><Button onClick={() => void send(q.id, { marked: !response?.marked })}><Flag size={17} fill={response?.marked ? 'currentColor' : 'none'} aria-hidden />{response?.marked ? 'Unmark' : 'Mark for review'}</Button>{response?.value != null && <Button onClick={() => void send(q.id, { value: null })}>Clear answer</Button>}</>}
          <span className="flex-1" />
          {last || (!paper.timed && answered === paper.questions.length) ? <Button variant="primary" busy={submitting} onClick={() => (paper.timed ? setAsk(true) : submit())}>{paper.timed ? 'Submit' : 'Finish'}</Button> : <Button variant="primary" onClick={() => go(index + 1)}>{paper.timed ? 'Save and next' : 'Next'}</Button>}
        </div>
      </div>
      <aside className="panel hidden !p-5 lg:grid lg:gap-5"><p className="hint">{answered} answered, {paper.questions.length - answered} left{paper.timed ? `, ${marked} marked` : ''}</p><div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1">{grid}</div><Button variant="primary" busy={submitting} onClick={() => (paper.timed ? setAsk(true) : submit())}>{paper.timed ? 'Submit paper' : 'Finish'}</Button></aside>
      <dialog ref={palette} className="sheet" aria-label="Questions"><div className="grid gap-4">{grid}<Button variant="primary" onClick={() => { palette.current?.close(); if (paper.timed) setAsk(true); else submit() }}>{paper.timed ? 'Submit paper' : 'Finish'}</Button><Button onClick={() => palette.current?.close()}>Close</Button></div></dialog>
      <Confirm open={ask} title="Submit the paper?" action="Submit" primary busy={submitting} onYes={() => { setAsk(false); submit() }} onNo={() => setAsk(false)}><p>{answered} of {paper.questions.length} answered{marked ? `, ${marked} still marked for review` : ''}. You cannot change anything afterwards.</p></Confirm>
    </div>
  )
}

export default function PaperPage() {
  const id = Number(useParams().id), client = useQueryClient(), paper = useQuery({ queryKey: ['paper', id], queryFn: async () => { const p = await api.paper(id); /* Answers from before a reload that the server does not have yet. */ if (p.submittedAt) dropPending(id); return p.submittedAt || !p.timed ? p : { ...p, responses: { ...p.responses, ...loadPending(id) } } }, staleTime: Infinity, refetchOnWindowFocus: false, enabled: Number.isInteger(id) })
  const save = (p: Paper) => async (q: string) => { const on = !p.saved.includes(q); client.setQueryData<Paper>(['paper', id], { ...p, saved: on ? [...p.saved, q] : p.saved.filter((x) => x !== q) }); await api.bookmark(id, q, on).catch((e: Error) => toast.error(e.message)) }
  return <QueryState query={paper} page="This paper did not open">{(p) => (p.submittedAt ? <Review paper={p} onSave={(q) => void save(p)(q)} /> : <Sitting key={p.id} paper={p} />)}</QueryState>
}
