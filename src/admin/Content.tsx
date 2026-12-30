/** Subjects, chapters and topics: names, visibility, explanations, lessons, and new ones. */
import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { SUBJECT_NAMES, type Exam, type SubjectId } from '../../shared/syllabus'
import type { AdminChapter, AdminSyllabus, TopicText } from '../../shared/types'
import { Button, Panel, QueryState, Segments, Sure } from '../components/ui'
import { api, type NewTopic } from '../lib/api'
import { refreshContent } from '../lib/content'
import { lines, Options } from './shared'

interface Draft { goals: string; text: string; question: string; options: string[]; answer: number; why: string }
const EMPTY: Draft = { goals: '', text: '', question: '', options: ['', '', '', ''], answer: 0, why: '' }
const toDraft = (t: TopicText): Draft => ({ ...t, goals: t.goals.join('\n'), text: t.text.join('\n') }), fromDraft = (d: Draft): TopicText => ({ ...d, goals: lines(d.goals), text: lines(d.text) })
const Text = ({ label, rows, value, onChange }: { label: string; rows: number; value: string; onChange: (text: string) => void }) => <label className="grid gap-1"><strong>{label}</strong><textarea className="input" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} /></label>
const TopicFields = ({ d, name, onChange }: { d: Draft; name: string; onChange: (d: Draft) => void }) => <>
  <Text label="Goals, one per line. They finish the sentence “After this you can”" rows={3} value={d.goals} onChange={(goals) => onChange({ ...d, goals })} />
  <Text label="Explanation, one paragraph per line" rows={7} value={d.text} onChange={(text) => onChange({ ...d, text })} />
  <Text label="Check question" rows={2} value={d.question} onChange={(question) => onChange({ ...d, question })} />
  <Options name={name} value={d.options} answer={d.answer} onChange={(options, answer) => onChange({ ...d, options, answer })} />
  <Text label="Why that is right" rows={2} value={d.why} onChange={(why) => onChange({ ...d, why })} />
</>

function TopicEditor({ id, onDone }: { id: string; onDone: () => void }) {
  const client = useQueryClient(), detail = useQuery({ queryKey: ['admin-topic', id], queryFn: () => api.adminTopic(id) }), [d, setD] = useState(EMPTY)
  useEffect(() => { if (detail.data) setD(toDraft(detail.data)) }, [detail.data])
  const save = useMutation({ mutationFn: (back: boolean) => (back ? api.resetTopic(id) : api.saveTopic(id, fromDraft(d))), onSuccess: (_r, back) => { toast.success(back ? 'The built-in text is back' : 'Topic saved'); for (const k of ['admin-topic', 'topic']) void client.invalidateQueries({ queryKey: [k] }); onDone() }, onError: (e) => toast.error(e.message) })
  return <QueryState query={detail} lines={4}>{() => <form className="mt-4 grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(false) }}><TopicFields d={d} name={id} onChange={setD} /><div className="flex flex-wrap gap-3"><Button type="submit" variant="primary" busy={save.isPending}>Save topic</Button><Sure text="Use the built-in text" title="Use the built-in text?" action="Replace it" work={() => save.mutate(true)}><p>The text saved here for this topic is replaced.</p></Sure></div></form>}</QueryState>
}

function Lesson({ unit }: { unit: string }) {
  const client = useQueryClient(), detail = useQuery({ queryKey: ['unit', unit], queryFn: () => api.unit(unit) }), [notes, setNotes] = useState(''), [formulas, setFormulas] = useState(''), [video, setVideo] = useState(''), d = detail.data
  useEffect(() => { if (d) { setNotes(d.notes.join('\n')); setFormulas(d.formulas.join('\n')); setVideo(d.video ?? '') } }, [d])
  const refresh = () => void client.invalidateQueries({ queryKey: ['unit', unit] }), save = useMutation({ mutationFn: () => api.saveLesson(unit, { notes: lines(notes), formulas: lines(formulas), video: video.trim() || null }), onSuccess: () => { toast.success('Lesson saved'); refresh() }, onError: (e) => toast.error(e.message) }), reset = useMutation({ mutationFn: () => api.resetLesson(unit), onSuccess: () => { toast.success('The built-in lesson is back'); refresh() }, onError: (e) => toast.error(e.message) })
  return <Panel title="Lesson of this chapter"><QueryState query={detail} lines={4}>{() => <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}><Text label="Key ideas, one per line" rows={8} value={notes} onChange={setNotes} /><Text label="Formulas, one per line" rows={5} value={formulas} onChange={setFormulas} /><label className="grid gap-1"><strong>Video address</strong><input className="input" placeholder="https://www.youtube.com/watch?v=..." value={video} onChange={(e) => setVideo(e.target.value)} /></label><div className="flex flex-wrap items-center gap-3"><Button type="submit" variant="primary" busy={save.isPending}>Save lesson</Button><Sure text="Use the built-in lesson" title="Use the built-in lesson?" action="Replace it" work={() => reset.mutate()}><p>The text saved here for this chapter is replaced.</p></Sure></div></form>}</QueryState></Panel>
}

/** A new topic, or a new chapter with its first topic. Everything is needed, because students see it at once. */
function Create({ chapter, onDone, onCancel }: { chapter: AdminChapter | null; onDone: (chapter: string) => void; onCancel: () => void }) {
  const [subject, setSubject] = useState<SubjectId>('physics'), [title, setTitle] = useState(''), [exams, setExams] = useState<Exam[]>(['jee']), [name, setName] = useState(''), [level, setLevel] = useState<11 | 12>(11), [d, setD] = useState(EMPTY)
  const save = useMutation({ mutationFn: async () => { const topic: NewTopic = { ...fromDraft(d), name, classLevel: level }; if (chapter) { await api.addTopic(chapter.id, topic); return chapter.id } return (await api.addChapter({ subject, name: title, exams, topic })).id }, onSuccess: (id) => { toast.success(chapter ? 'Topic added' : 'Chapter added'); onDone(id) } })
  return <Panel title={chapter ? `New topic in ${chapter.name}` : 'New chapter'}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
    {save.isError && <p className="notice" role="alert">{save.error.message}</p>}
    {!chapter && <><label className="grid gap-1"><strong>Name of the chapter</strong><input className="input" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} /></label><div className="flex flex-wrap gap-6"><label className="grid gap-1"><strong>Subject</strong><select className="input" value={subject} onChange={(e) => { const s = e.target.value as SubjectId; setSubject(s); setExams(s === 'biology' ? ['neet'] : ['jee']) }}>{(Object.keys(SUBJECT_NAMES) as SubjectId[]).map((s) => <option key={s} value={s}>{SUBJECT_NAMES[s]}</option>)}</select></label><ExamBoxes subject={subject} value={exams} onChange={setExams} /></div><h3 className="panel-title mt-2">Its first topic</h3></>}
    <label className="grid gap-1"><strong>Name of the topic</strong><input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
    <label className="grid gap-1"><strong>Class</strong><select className="input !w-auto justify-self-start" value={level} onChange={(e) => setLevel(Number(e.target.value) as 11 | 12)}><option value={11}>11</option><option value={12}>12</option></select></label>
    <TopicFields d={d} name="new-topic" onChange={setD} />
    <div className="flex flex-wrap gap-3"><Button type="submit" variant="primary" busy={save.isPending}>{chapter ? 'Add topic' : 'Add chapter'}</Button><Button onClick={onCancel}>Cancel</Button></div>
  </form></Panel>
}
const ExamBoxes = ({ subject, value, onChange }: { subject: SubjectId; value: Exam[]; onChange: (e: Exam[]) => void }) => <fieldset><legend className="mb-1 font-bold">Exams</legend><div className="flex gap-5 py-2">{(['jee', 'neet'] as const).filter((e) => !(e === 'jee' && subject === 'biology') && !(e === 'neet' && subject === 'mathematics')).map((e) => <label key={e} className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--brand)]" checked={value.includes(e)} onChange={(x) => onChange(x.target.checked ? [...value, e] : value.filter((v) => v !== e))} />{e.toUpperCase()}</label>)}</div></fieldset>

function Chapter({ c, act, refresh, onNewTopic }: { c: AdminChapter; act: (work: () => Promise<unknown>) => void; refresh: () => void; onNewTopic: () => void }) {
  const [name, setName] = useState(c.name), [exams, setExams] = useState(c.exams), [open, setOpen] = useState<string | null>(null), changed = name.trim() !== c.name || exams.join() !== c.exams.join()
  return <div className="grid items-start gap-6 lg:grid-cols-2">
    <div className="grid gap-6">
      <Panel title="Chapter" actions={<button type="button" className="toggle" aria-pressed={c.live} onClick={() => act(() => api.changeChapter(c.id, { live: !c.live }))}>{c.live ? 'Live' : 'Hidden'}</button>}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); act(() => api.changeChapter(c.id, { name, exams })) }}><label className="grid gap-1"><strong>Name</strong><input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label><ExamBoxes subject={c.subject} value={exams} onChange={setExams} /><Button type="submit" variant="primary" className="justify-self-start" disabled={!changed}>Save chapter</Button></form></Panel>
      <Panel title="Topics" actions={<Button small variant="primary" onClick={onNewTopic}>New topic</Button>}><ul className="grid gap-2">{c.topics.map((t) => <li key={t.id} className="caption"><div className="flex flex-wrap items-center gap-3"><input className="input min-w-0 flex-[1_1_200px]" aria-label={`Name of topic ${t.name}`} defaultValue={t.name} maxLength={80} onBlur={(e) => { const next = e.target.value.trim(); if (next && next !== t.name) act(() => api.changeTopic(t.id, { name: next })) }} /><button type="button" className="toggle" aria-pressed={t.live} aria-label={`${t.name}: ${t.live ? 'live' : 'hidden'}`} onClick={() => act(() => api.changeTopic(t.id, { live: !t.live }))}>{t.live ? 'Live' : 'Hidden'}</button><Button small aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)}>{open === t.id ? 'Close' : 'Text'}</Button></div>{open === t.id && <TopicEditor id={t.id} onDone={refresh} />}</li>)}</ul><p className="hint mt-3">A name is saved when you leave its field. Hiding keeps every result of students.</p></Panel>
    </div>
    {c.live ? <Lesson unit={c.id} /> : <Panel title="Lesson of this chapter"><p className="soft">Show the chapter to edit its lesson.</p></Panel>}
  </div>
}

const Subjects = ({ list, act }: { list: AdminSyllabus['subjects']; act: (work: () => Promise<unknown>) => void }) => <Panel title="Names of the subjects"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{list.map((s) => <label key={s.id} className="grid gap-1"><span className="hint">{s.builtIn}</span><input className="input" defaultValue={s.name} maxLength={30} onBlur={(e) => { const next = e.target.value.trim(); if (next && next !== s.name) act(() => api.renameSubject(s.id, next)) }} /></label>)}</div><p className="hint mt-3">A name is saved when you leave its field. The four subjects themselves are fixed, because colours, tests and exams are built on them.</p></Panel>

export default function Content() {
  const client = useQueryClient(), syllabus = useQuery({ queryKey: ['admin-syllabus'], queryFn: api.adminSyllabus }), [subject, setSubject] = useState<SubjectId>('physics'), [chapter, setChapter] = useState(''), [making, setMaking] = useState<'chapter' | 'topic' | null>(null)
  const refresh = () => { void refreshContent().catch(() => {}).finally(() => { for (const k of ['admin-syllabus', 'learning', 'dashboard', 'topic', 'unit']) void client.invalidateQueries({ queryKey: [k] }) }) }, act = useMutation({ mutationFn: (work: () => Promise<unknown>) => work(), onSuccess: () => { toast.success('Saved'); refresh() }, onError: (e) => { toast.error(e.message); void client.invalidateQueries({ queryKey: ['admin-syllabus'] }) } })
  return <QueryState query={syllabus}>{(s) => {
    const list = s.chapters.filter((c) => c.subject === subject), c = list.find((x) => x.id === chapter) ?? list[0]
    return <>
      <div className="flex flex-wrap items-end justify-between gap-4"><Segments label="Subject" value={subject} options={s.subjects.map((x) => [x.id, x.name] as const)} onChange={(x) => { setSubject(x); setChapter(''); setMaking(null) }} /><Button onClick={() => setMaking('chapter')}>New chapter</Button></div>
      <label className="grid gap-1.5"><span className="panel-title">Chapter</span><select className="input max-w-xl" value={c.id} onChange={(e) => { setChapter(e.target.value); setMaking(null) }}>{list.map((x) => <option key={x.id} value={x.id}>{x.name}{x.live ? '' : ' (hidden)'}</option>)}</select></label>
      {making && <Create key={making + c.id} chapter={making === 'topic' ? c : null} onCancel={() => setMaking(null)} onDone={(id) => { const made = id; setMaking(null); refresh(); setChapter(made) }} />}
      {!making && <Chapter key={JSON.stringify(c)} c={c} act={(work) => act.mutate(work)} refresh={refresh} onNewTopic={() => setMaking('topic')} />}
      <Subjects key={s.subjects.map((x) => x.name).join()} list={s.subjects} act={(work) => act.mutate(work)} />
    </>
  }}</QueryState>
}
