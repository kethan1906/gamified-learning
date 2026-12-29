/** Content management: questions, lessons, games and reports. */
import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { ACTION_LIST, TOPIC_LIST } from '../../shared/games/catalogue'
import { SUBJECT_NAMES, UNITS, unitById } from '../../shared/syllabus'
import type { CustomQuestion } from '../../shared/types'
import AdminOverview from '../components/AdminOverview'
import { Activity, People } from '../components/AdminPeople'
import { Button, PageHeader, Panel, QueryState, Segments, Sure, useTitle } from '../components/ui'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'

type Draft = Omit<CustomQuestion, 'id' | 'live'> & { id?: number }
const blank = (unit: string): Draft => ({ unit, exam: null, difficulty: 'medium', prompt: '', options: ['', '', '', ''], answer: 0, explanation: '', source: null, year: null })
const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean)
const EXAMPLE = '[{"unit": "laws", "exam": "jee", "difficulty": "medium", "prompt": "...", "options": ["...", "...", "...", "..."], "answer": 0, "explanation": "...", "source": "JEE Main, 24 January 2026, Shift 1", "year": 2026}]'

function Claim() {
  const client = useQueryClient(), [token, setToken] = useState(''), claim = useMutation({ mutationFn: () => api.claimAdmin(token), onSuccess: (me) => client.setQueryData(['me'], me) })
  return <><PageHeader title="Admin" /><Panel className="max-w-lg"><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); claim.mutate() }}><p>Enter the value of <code>ADMIN_TOKEN</code> from the server settings to make this account an admin.</p>{claim.isError && <p className="notice" role="alert">{claim.error.message}</p>}<input className="input" type="password" autoComplete="off" aria-label="Admin token" value={token} onChange={(e) => setToken(e.target.value)} /><Button type="submit" variant="primary" className="justify-self-start" busy={claim.isPending} disabled={!token}>Continue</Button></form></Panel></>
}

function Editor({ draft, onDone }: { draft: Draft; onDone: () => void }) {
  const [q, setQ] = useState(draft), set = (p: Partial<Draft>) => setQ({ ...q, ...p }), save = useMutation({ mutationFn: () => { const { id, ...body } = q; return api.saveQuestion(body, id) }, onSuccess: () => { toast.success('Saved'); onDone() } })
  return (
    <form className="caption grid gap-4 !p-5" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      {save.isError && <p className="notice" role="alert">{save.error.message}</p>}
      <label className="grid gap-1"><strong>Question</strong><textarea className="input" rows={3} value={q.prompt} onChange={(e) => set({ prompt: e.target.value })} /></label>
      <div className="flex flex-wrap gap-4"><label className="grid gap-1"><strong>Difficulty</strong><select className="input" value={q.difficulty} onChange={(e) => set({ difficulty: e.target.value as Draft['difficulty'] })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label><label className="grid gap-1"><strong>Answer type</strong><select className="input" value={q.options ? 'options' : 'number'} onChange={(e) => set(e.target.value === 'options' ? { options: ['', '', '', ''], answer: 0 } : { options: null })}><option value="options">Four options</option><option value="number">A number</option></select></label></div>
      {q.options ? <fieldset className="grid gap-2"><legend className="mb-1 font-bold">Options. Mark the right one.</legend>{q.options.map((o, i) => <div key={i} className="flex items-center gap-3"><input type="radio" name="answer" aria-label={`Option ${i + 1} is right`} checked={q.answer === i} onChange={() => set({ answer: i })} /><input className="input" aria-label={`Option ${i + 1}`} value={o} onChange={(e) => set({ options: q.options!.map((x, k) => (k === i ? e.target.value : x)) })} /></div>)}</fieldset> : <label className="grid gap-1"><strong>Answer</strong><input className="input !w-48" type="number" step="any" value={q.answer} onChange={(e) => set({ answer: Number(e.target.value) })} /></label>}
      <label className="grid gap-1"><strong>Solution</strong><textarea className="input" rows={3} value={q.explanation} onChange={(e) => set({ explanation: e.target.value })} /></label>
      <fieldset className="grid gap-3"><legend className="mb-1 font-bold">Previous-year question</legend><p className="hint">Fill these in only when the question is copied exactly from an official paper. Leave them empty otherwise.</p><div className="flex flex-wrap gap-4"><label className="grid flex-1 gap-1">Paper<input className="input" placeholder="JEE Main, 24 January 2026, Shift 1" value={q.source ?? ''} onChange={(e) => set({ source: e.target.value || null })} /></label><label className="grid gap-1">Year<input className="input !w-28" type="number" value={q.year ?? ''} onChange={(e) => set({ year: e.target.value ? Number(e.target.value) : null })} /></label></div></fieldset>
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" variant="primary" busy={save.isPending}>Save</Button><Button onClick={onDone}>Cancel</Button></div>
    </form>
  )
}

function Lessons({ unit }: { unit: string }) {
  const client = useQueryClient(), detail = useQuery({ queryKey: ['unit', unit], queryFn: () => api.unit(unit) }), [notes, setNotes] = useState(''), [formulas, setFormulas] = useState(''), [video, setVideo] = useState(''), d = detail.data
  useEffect(() => { if (d) { setNotes(d.notes.join('\n')); setFormulas(d.formulas.join('\n')); setVideo(d.video ?? '') } }, [d])
  const refresh = () => void client.invalidateQueries({ queryKey: ['unit', unit] }), save = useMutation({ mutationFn: () => api.saveLesson(unit, { notes: lines(notes), formulas: lines(formulas), video: video.trim() || null }), onSuccess: () => { toast.success('Lesson saved'); refresh() }, onError: (e) => toast.error(e.message) }), reset = useMutation({ mutationFn: () => api.resetLesson(unit), onSuccess: () => { toast.success('The built-in lesson is back'); refresh() } })
  return <Panel title="Lesson"><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}><label className="grid gap-1"><strong>Key ideas, one per line</strong><textarea className="input" rows={8} value={notes} onChange={(e) => setNotes(e.target.value)} /></label><label className="grid gap-1"><strong>Formulas, one per line</strong><textarea className="input" rows={5} value={formulas} onChange={(e) => setFormulas(e.target.value)} /></label><label className="grid gap-1"><strong>Video address</strong><input className="input" placeholder="https://www.youtube.com/watch?v=..." value={video} onChange={(e) => setVideo(e.target.value)} /></label><div className="flex flex-wrap items-center gap-3"><Button type="submit" variant="primary" busy={save.isPending}>Save lesson</Button><Sure text="Use the built-in lesson" title="Use the built-in lesson?" action="Replace it" work={() => reset.mutate()}><p>The text saved here for this chapter is replaced.</p></Sure></div></form></Panel>
}

function TopicText({ unit }: { unit: string }) {
  const topics = unitById.get(unit)!.topics, [id, setId] = useState(topics[0].id), client = useQueryClient(), detail = useQuery({ queryKey: ['admin-topic', id], queryFn: () => api.adminTopic(id) }), [goals, setGoals] = useState(''), [text, setText] = useState(''), d = detail.data
  useEffect(() => { if (d) { setGoals(d.goals.join('\n')); setText(d.text.join('\n')) } }, [d])
  const refresh = () => { for (const k of ['admin-topic', 'topic', 'admin-activity']) void client.invalidateQueries({ queryKey: [k] }) }, save = useMutation({ mutationFn: (back: boolean) => (back ? api.resetTopic(id) : api.saveTopic(id, { goals: lines(goals), text: lines(text) })), onSuccess: (_r, back) => { toast.success(back ? 'The built-in text is back' : 'Topic saved'); refresh() }, onError: (e) => toast.error(e.message) })
  return <Panel title="Topic pages"><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(false) }}><label className="grid gap-1"><strong>Topic</strong><select className="input" value={id} onChange={(e) => setId(e.target.value)}>{topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label><label className="grid gap-1"><strong>Goals, one per line</strong><textarea className="input" rows={3} value={goals} onChange={(e) => setGoals(e.target.value)} /></label><label className="grid gap-1"><strong>Explanation, one paragraph per line</strong><textarea className="input" rows={7} value={text} onChange={(e) => setText(e.target.value)} /></label><div className="flex flex-wrap items-center gap-3"><Button type="submit" variant="primary" busy={save.isPending}>Save topic</Button><Sure text="Use the built-in text" title="Use the built-in text?" action="Replace it" work={() => save.mutate(true)}><p>The text saved here for this topic is replaced.</p></Sure></div></form></Panel>
}

const TABS = [['overview', 'Overview'], ['people', 'People'], ['activity', 'Activity'], ['content', 'Content']] as const
function Manage() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('overview')
  useTitle('Admin')
  return <><header className="admin-head"><ShieldCheck size={26} aria-hidden /><div className="flex-1"><h1>Admin</h1><p>Changes here apply to everybody, and each one is written to the log.</p></div><Segments label="Section" value={tab} options={TABS} onChange={setTab} /></header>{tab === 'overview' ? <AdminOverview /> : tab === 'people' ? <People /> : tab === 'activity' ? <Activity /> : <Content />}</>
}

function Content() {
  const client = useQueryClient(), [unit, setUnit] = useState('laws'), [draft, setDraft] = useState<Draft | null>(null), [text, setText] = useState(''), overview = useQuery({ queryKey: ['admin'], queryFn: api.adminOverview }), questions = useQuery({ queryKey: ['admin-questions', unit], queryFn: () => api.adminQuestions(unit) })
  const refresh = () => { for (const k of ['admin', 'admin-questions', 'learning', 'unit']) void client.invalidateQueries({ queryKey: [k] }) }, act = useMutation({ mutationFn: (f: () => Promise<unknown>) => f(), onSuccess: refresh, onError: (e) => toast.error(e.message) })
  const load = () => { let list: unknown; try { list = JSON.parse(text) } catch { return toast.error('That is not valid JSON.') } act.mutate(async () => { const r = await api.importQuestions(list); toast.success(`${r.added} questions added`); setText('') }) }
  return (
    <>
      <QueryState query={overview}>{(o) => <>
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[['Accounts', o.users], ['Games played', o.plays], ['Papers', o.papers], ['Matches', o.matches]].map(([k, v]) => <div key={k} className="panel !p-4"><span className="soft">{k}</span><p className="text-[28px] font-extrabold leading-tight tabular-nums">{v}</p></div>)}</section>
        <p className="hint">Questions: {o.questions.written} written, {o.questions.templates} computed rules, {o.questions.facts} from fact tables, {o.questions.custom} added here. Database: {o.database === 'postgres' ? 'PostgreSQL' : 'SQLite file'}. AI answers: {o.ai ? 'on' : 'off, no key is set'}.</p>
        <Panel title="Reports from students">{o.reports.length ? <ul className="recent wide">{o.reports.map((r) => <li key={r.id}><span><strong>{r.ref}</strong><span className="block">{r.message}</span></span><span className="hint">{r.name}</span><Button small onClick={() => act.mutate(() => api.resolveReport(r.id))}>Done</Button></li>)}</ul> : <p className="soft">No open reports.</p>}</Panel>
        <Panel title="Games"><ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...TOPIC_LIST, ...ACTION_LIST].map((g) => { const live = !o.hidden.includes(g.id); return <li key={g.id} className="flex items-center justify-between gap-3"><span>{g.name}</span><button type="button" className="toggle" aria-pressed={live} onClick={() => act.mutate(() => api.setGameLive(g.id, !live))}>{live ? 'Live' : 'Hidden'}</button></li> })}</ul></Panel>
      </>}</QueryState>
      <label className="grid gap-1.5"><span className="panel-title">Chapter</span><select className="input max-w-xl" value={unit} onChange={(e) => { setUnit(e.target.value); setDraft(null) }}>{(['physics', 'chemistry', 'mathematics', 'biology'] as const).map((s) => <optgroup key={s} label={SUBJECT_NAMES[s]}>{UNITS.filter((u) => u.subject === s).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</optgroup>)}</select></label>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title={`Questions added to ${unitById.get(unit)!.name}`} actions={<Button small variant="primary" onClick={() => setDraft(blank(unit))}>New question</Button>}>
          {draft && <Editor key={draft.id ?? 'new'} draft={draft} onDone={() => { setDraft(null); refresh() }} />}
          <QueryState query={questions}>{(list) => (list.length ? <ul className="recent wide mt-3">{list.map((q) => <li key={q.id}><span><strong>{q.prompt}</strong><span className="hint block">{q.source ?? 'Practice question'}{q.live ? '' : ', hidden'}</span></span><Button small onClick={() => setDraft(q)}>Edit</Button><Button small onClick={() => act.mutate(() => api.setQuestionLive(q.id, !q.live))}>{q.live ? 'Hide' : 'Show'}</Button></li>)}</ul> : !draft && <p className="soft">None yet. The built-in questions are not listed here.</p>)}</QueryState>
        </Panel>
        <Lessons unit={unit} />
      </div>
      <TopicText key={unit} unit={unit} />
      <Panel title="Add many questions"><p className="soft mb-3">Paste a JSON list. Everything is checked first, and nothing is saved if one question has a mistake.</p><textarea className="input font-mono text-sm" rows={6} aria-label="Questions as JSON" placeholder={EXAMPLE} value={text} onChange={(e) => setText(e.target.value)} /><Button className="mt-3" busy={act.isPending} disabled={!text.trim()} onClick={load}>Check and add</Button></Panel>
    </>
  )
}
export default function AdminPage() { return useMe().user.role === 'admin' ? <Manage /> : <Claim /> }
