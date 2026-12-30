/** Questions: those added here, those from the code, and what students reported. */
import { useDeferredValue, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { UNITS, unitById } from '../../shared/syllabus'
import type { BuiltInQuestion, CustomQuestion } from '../../shared/types'
import { Button, Panel, QueryState, Segments, Sure } from '../components/ui'
import { api } from '../lib/api'
import { ChapterSelect, Options } from './shared'

type Draft = Omit<CustomQuestion, 'id' | 'live' | 'deleted'> & { id?: number }
const blank = (unit: string): Draft => ({ unit, topic: null, exam: null, difficulty: 'medium', prompt: '', options: ['', '', '', ''], answer: 0, explanation: '', source: null, year: null })
const EXAMPLE = '[{"unit": "laws", "exam": "jee", "difficulty": "medium", "prompt": "...", "options": ["...", "...", "...", "..."], "answer": 0, "explanation": "...", "source": "JEE Main, 24 January 2026, Shift 1", "year": 2026}]'
const Level = ({ value, onChange }: { value: Draft['difficulty']; onChange: (d: Draft['difficulty']) => void }) => <label className="grid gap-1"><strong>Difficulty</strong><select className="input" value={value} onChange={(e) => onChange(e.target.value as Draft['difficulty'])}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
const Area = ({ label, value, onChange }: { label: string; value: string; onChange: (text: string) => void }) => <label className="grid gap-1"><strong>{label}</strong><textarea className="input" rows={3} value={value} onChange={(e) => onChange(e.target.value)} /></label>

function Editor({ draft, onDone }: { draft: Draft; onDone: () => void }) {
  const [q, setQ] = useState(draft), set = (p: Partial<Draft>) => setQ({ ...q, ...p })
  const save = useMutation({ mutationFn: () => api.saveQuestion({ unit: q.unit, topic: q.topic, exam: q.exam, difficulty: q.difficulty, prompt: q.prompt, options: q.options, answer: q.answer, explanation: q.explanation, source: q.source, year: q.year }, q.id), onSuccess: () => { toast.success('Saved'); onDone() } })
  return (
    <form className="caption my-3 grid gap-4 !p-5" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      {save.isError && <p className="notice" role="alert">{save.error.message}</p>}
      <Area label="Question" value={q.prompt} onChange={(prompt) => set({ prompt })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1"><strong>Chapter</strong><select className="input" value={q.unit} onChange={(e) => set({ unit: e.target.value, topic: null })}>{UNITS.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
        <label className="grid gap-1"><strong>Topic</strong><select className="input" value={q.topic ?? ''} onChange={(e) => set({ topic: e.target.value || null })}><option value="">Whole chapter</option>{unitById.get(q.unit)!.topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <Level value={q.difficulty} onChange={(difficulty) => set({ difficulty })} />
        <label className="grid gap-1"><strong>Exam</strong><select className="input" value={q.exam ?? ''} onChange={(e) => set({ exam: (e.target.value || null) as Draft['exam'] })}><option value="">Both</option><option value="jee">Only JEE</option><option value="neet">Only NEET</option></select></label>
        <label className="grid gap-1"><strong>Answer type</strong><select className="input" value={q.options ? 'options' : 'number'} onChange={(e) => set(e.target.value === 'options' ? { options: ['', '', '', ''], answer: 0 } : { options: null, answer: 0 })}><option value="options">Four options</option><option value="number">A number</option></select></label>
      </div>
      {q.options ? <Options name="answer" value={q.options} answer={q.answer} onChange={(options, answer) => set({ options, answer })} /> : <label className="grid gap-1"><strong>Answer</strong><input className="input !w-48" type="number" step="any" value={q.answer} onChange={(e) => set({ answer: Number(e.target.value) })} /></label>}
      <Area label="Solution" value={q.explanation} onChange={(explanation) => set({ explanation })} />
      <fieldset className="grid gap-3"><legend className="mb-1 font-bold">Previous-year question</legend><p className="hint">Fill these in only when the question is copied exactly from an official paper. Leave them empty otherwise.</p><div className="flex flex-wrap gap-4"><label className="grid min-w-0 flex-1 gap-1">Paper<input className="input" placeholder="JEE Main, 24 January 2026, Shift 1" value={q.source ?? ''} onChange={(e) => set({ source: e.target.value || null })} /></label><label className="grid gap-1">Year<input className="input !w-28" type="number" value={q.year ?? ''} onChange={(e) => set({ year: e.target.value ? Number(e.target.value) : null })} /></label></div></fieldset>
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" variant="primary" busy={save.isPending}>Save</Button><Button onClick={onDone}>Cancel</Button></div>
    </form>
  )
}

const About = ({ q }: { q: CustomQuestion }) => <span className="hint block">{[q.difficulty, q.topic ? unitById.get(q.unit)?.topics.find((t) => t.id === q.topic)?.name ?? 'hidden topic' : 'whole chapter', q.source ?? 'practice question', !q.live && !q.deleted && 'hidden'].filter(Boolean).join(', ')}</span>
function Added({ unit }: { unit: string }) {
  const client = useQueryClient(), [draft, setDraft] = useState<Draft | null>(null), [topic, setTopic] = useState(''), [difficulty, setDifficulty] = useState(''), [state, setState] = useState('current'), [text, setText] = useState(''), q = useDeferredValue(text), [bulk, setBulk] = useState('')
  const list = useQuery({ queryKey: ['admin-questions', unit, topic, difficulty, state, q], queryFn: () => api.adminQuestions({ unit, topic, difficulty, state, q }), placeholderData: (old) => old })
  const refresh = () => { for (const k of ['admin', 'admin-questions', 'unit']) void client.invalidateQueries({ queryKey: [k] }) }, act = useMutation({ mutationFn: (work: () => Promise<unknown>) => work(), onSuccess: refresh, onError: (e) => toast.error(e.message) })
  const load = () => { let questions: unknown; try { questions = JSON.parse(bulk) } catch { return toast.error('That is not valid JSON.') } act.mutate(async () => { const r = await api.importQuestions(questions); toast.success(`${r.added} questions added`); setBulk('') }) }
  return <>
    <Panel title={`Questions added to ${unitById.get(unit)!.name}`} actions={<Button small variant="primary" onClick={() => setDraft({ ...blank(unit), topic: topic || null })}>New question</Button>}>
      <div className="mb-2 flex flex-wrap gap-3"><input className="input !w-56" type="search" placeholder="Search the text" aria-label="Search questions" value={text} onChange={(e) => setText(e.target.value)} /><select className="input !w-auto max-w-full" aria-label="Topic" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">All topics</option>{unitById.get(unit)!.topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select><select className="input !w-auto" aria-label="Difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}><option value="">Every difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select><select className="input !w-auto" aria-label="State" value={state} onChange={(e) => setState(e.target.value)}><option value="current">In use or hidden</option><option value="deleted">Deleted</option></select></div>
      {draft && !draft.id && <Editor draft={draft} onDone={() => { setDraft(null); refresh() }} />}
      <QueryState query={list} lines={4}>{(rows) => (rows.length ? <ul className="mt-3 grid gap-2">{rows.map((r) => <li key={r.id} className="caption"><div className="grid gap-3"><span><strong className="break-words">{r.prompt}</strong><About q={r} /></span><span className="flex flex-wrap gap-2">{r.deleted ? <Button small onClick={() => act.mutate(() => api.restoreQuestion(r.id))}>Bring back</Button> : <><Button small onClick={() => setDraft(draft?.id === r.id ? null : r)}>Edit</Button><Button small onClick={() => act.mutate(() => api.setQuestionLive(r.id, !r.live))}>{r.live ? 'Hide' : 'Show'}</Button><Sure text="Delete" title="Delete this question?" action="Delete" work={() => act.mutate(() => api.deleteQuestion(r.id))}><p>Students no longer get it. You can bring it back from the list of deleted questions.</p></Sure></>}</span></div>{draft?.id === r.id && <Editor draft={draft} onDone={() => { setDraft(null); refresh() }} />}</li>)}</ul> : <p className="soft mt-3">{state === 'deleted' ? 'No deleted questions.' : 'None yet. Questions from the code are under “Built in”.'}</p>)}</QueryState>
    </Panel>
    <Panel title="Add many questions"><p className="soft mb-3">Paste a JSON list. Everything is checked first, and nothing is saved if one question has a mistake.</p><textarea className="input font-mono text-sm" rows={6} aria-label="Questions as JSON" placeholder={EXAMPLE} value={bulk} onChange={(e) => setBulk(e.target.value)} /><Button className="mt-3" busy={act.isPending} disabled={!bulk.trim()} onClick={load}>Check and add</Button></Panel>
  </>
}

const KIND = { written: 'Written question', rule: 'Rule with new numbers each time. One example is shown', fact: 'From a table of facts. The other options change' }
function BuiltInEditor({ q, onDone }: { q: BuiltInQuestion; onDone: () => void }) {
  const [d, setD] = useState({ difficulty: q.difficulty, prompt: q.prompt, options: q.options!, answer: q.answer, explanation: q.explanation }), save = useMutation({ mutationFn: () => api.saveBuiltIn(q.key, d), onSuccess: () => { toast.success('Saved'); onDone() } })
  return <form className="mt-4 grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>{save.isError && <p className="notice" role="alert">{save.error.message}</p>}<Area label="Question" value={d.prompt} onChange={(prompt) => setD({ ...d, prompt })} /><Level value={d.difficulty} onChange={(difficulty) => setD({ ...d, difficulty })} /><Options name={q.key} value={d.options} answer={d.answer} onChange={(options, answer) => setD({ ...d, options, answer })} /><Area label="Solution" value={d.explanation} onChange={(explanation) => setD({ ...d, explanation })} /><Button type="submit" variant="primary" className="justify-self-start" busy={save.isPending}>Save</Button></form>
}
function BuiltIn({ unit }: { unit: string }) {
  const client = useQueryClient(), list = useQuery({ queryKey: ['admin-builtin', unit], queryFn: () => api.builtInQuestions(unit) }), [kind, setKind] = useState(''), [open, setOpen] = useState<string | null>(null), refresh = () => { setOpen(null); for (const k of ['admin-builtin', 'unit']) void client.invalidateQueries({ queryKey: [k] }) }, act = useMutation({ mutationFn: (work: () => Promise<unknown>) => work(), onSuccess: refresh, onError: (e) => toast.error(e.message) })
  return <QueryState query={list}>{(all) => { const rows = all.filter((q) => (kind === 'hidden' ? !q.live : !kind || q.kind === kind)); return (
    <Panel title={`Built in: ${rows.length} of ${all.length}`} actions={<select className="input !w-auto" aria-label="Kind" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Every kind</option><option value="written">Written</option><option value="rule">Rules</option><option value="fact">Facts</option><option value="hidden">Hidden</option></select>}>
      <p className="soft mb-4">Hidden questions are left out of practice, tests, matches and revision sets that start from now on. Written questions can be changed too. They are also used in the chapter quizzes, where a hidden one stays, so correct it instead.</p>
      <ul className="grid gap-2">{rows.map((q) => <li key={q.key} className="caption"><div className="grid gap-3"><span><strong className="break-words">{q.prompt}</strong><span className="hint block">{KIND[q.kind]}, {q.difficulty}. Answer: {q.options ? q.options[q.answer] : q.answer}</span></span><span className="flex flex-wrap items-center gap-2">{q.edited && <span className="badge">Changed</span>}<button type="button" className="toggle" aria-pressed={q.live} aria-label={`${q.live ? 'In use' : 'Hidden'}: ${q.prompt.slice(0, 60)}`} onClick={() => act.mutate(() => api.setBuiltInLive(q.key, !q.live))}>{q.live ? 'In use' : 'Hidden'}</button>{q.kind === 'written' && <Button small aria-expanded={open === q.key} onClick={() => setOpen(open === q.key ? null : q.key)}>{open === q.key ? 'Close' : 'Edit'}</Button>}{q.edited && <Sure text="Restore" title="Use the built-in question again?" action="Restore" work={() => act.mutate(() => api.resetBuiltIn(q.key))}><p>Your changes to this question are removed.</p></Sure>}</span></div>{open === q.key && <BuiltInEditor q={q} onDone={refresh} />}</li>)}</ul>
      {!rows.length && <p className="soft">None.</p>}
    </Panel>) }}</QueryState>
}

export default function Questions() {
  const client = useQueryClient(), [unit, setUnit] = useState(UNITS[0].id), [kind, setKind] = useState<'added' | 'builtin'>('added'), overview = useQuery({ queryKey: ['admin'], queryFn: api.adminOverview }), close = useMutation({ mutationFn: (id: number) => api.resolveReport(id), onSuccess: () => client.invalidateQueries({ queryKey: ['admin'] }), onError: (e) => toast.error(e.message) })
  return <>
    <QueryState query={overview} lines={2}>{(o) => <Panel title="Reports from students">{o.reports.length ? <ul className="recent wide">{o.reports.map((r) => <li key={r.id}><span className="min-w-0 break-words"><strong>{r.ref}</strong><span className="block">{r.message}</span></span><span className="hint">{r.name}</span><Button small onClick={() => close.mutate(r.id)}>Done</Button></li>)}</ul> : <p className="soft">No open reports.</p>}<p className="hint rule mt-4 pt-3">In the whole site: {o.questions.written} written questions, {o.questions.templates} rules that make new numbers, {o.questions.facts} from fact tables, and {o.questions.custom} added here.</p></Panel>}</QueryState>
    <div className="flex flex-wrap items-end justify-between gap-4"><ChapterSelect value={unit} onChange={setUnit} /><Segments label="Which questions" value={kind} options={[['added', 'Added here'], ['builtin', 'Built in']] as const} onChange={setKind} /></div>
    {kind === 'added' ? <Added key={unit} unit={unit} /> : <BuiltIn key={unit} unit={unit} />}
  </>
}
