/** Texts, categories, levels and visibility of every game. How a game works stays in the code. */
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { SUBJECT_NAMES, type SubjectId } from '../../shared/syllabus'
import type { AdminGame, AdminGames } from '../../shared/types'
import { Button, Panel, QueryState, Sure } from '../components/ui'
import { api } from '../lib/api'
import { refreshContent } from '../lib/content'
import { lines } from './shared'

function Editor({ g, categories, onDone }: { g: AdminGame; categories: AdminGames['categories']; onDone: () => void }) {
  const [name, setName] = useState(g.name), [tagline, setTagline] = useState(g.tagline), [how, setHow] = useState(g.how.join('\n')), [category, setCategory] = useState(g.category ?? 0), [off, setOff] = useState(g.levels.filter((l) => !l.on).map((l) => l.id))
  const save = useMutation({ mutationFn: () => api.editGame(g.id, { name, tagline, category: category || null, ...(!g.fixed && { how: lines(how), levelsOff: off }) }), onSuccess: () => { toast.success('Saved. Students see it with their next page.'); onDone() } }), reset = useMutation({ mutationFn: () => api.resetGame(g.id), onSuccess: () => { toast.success('The built-in texts are back'); onDone() }, onError: (e) => toast.error(e.message) })
  return (
    <form className="mt-4 grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
      {save.isError && <p className="notice" role="alert">{save.error.message}</p>}
      <label className="grid gap-1"><strong>Name</strong><input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
      <label className="grid gap-1"><strong>Description, shown below the name</strong><textarea className="input" rows={2} maxLength={160} value={tagline} onChange={(e) => setTagline(e.target.value)} /></label>
      {g.fixed ? <p className="hint">The steps and missions of this game are part of its own screens and are changed in the code.</p> : <>
        <label className="grid gap-1"><strong>How to play, one step per line</strong><textarea className="input" rows={4} value={how} onChange={(e) => setHow(e.target.value)} /></label>
        <fieldset className="grid gap-2"><legend className="mb-1 font-bold">Levels that students can play</legend>{g.levels.map((l, i) => <label key={l.id} className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-[var(--brand)]" checked={!off.includes(l.id)} onChange={(e) => setOff(e.target.checked ? off.filter((x) => x !== l.id) : [...off, l.id])} />{i + 1}. {l.title}</label>)}</fieldset>
      </>}
      <label className="grid gap-1"><strong>Category</strong><select className="input" value={category} onChange={(e) => setCategory(Number(e.target.value))}><option value={0}>None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <div className="flex flex-wrap items-center gap-3"><Button type="submit" variant="primary" busy={save.isPending}>Save game</Button><Link className="btn" to={`/play/${g.id}`}>Open the game</Link>{g.edited && <Sure text="Use the built-in texts" title={`Use the built-in texts for ${g.name}?`} action="Replace them" work={() => reset.mutate()}><p>The name, description and steps saved here are replaced.</p></Sure>}</div>
    </form>
  )
}

function Categories({ list, act }: { list: AdminGames['categories']; act: (work: () => Promise<unknown>) => void }) {
  const [name, setName] = useState('')
  return <Panel title="Categories"><p className="soft mb-4">Students can filter the Games page by these, for example “Good first games” or “Hard numericals”. A category is shown once a game is in it.</p>
    {list.length > 0 && <ul className="mb-4 grid gap-2">{list.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-3"><input className="input min-w-0 flex-1" aria-label={`Name of category ${c.name}`} defaultValue={c.name} maxLength={40} onBlur={(e) => { const next = e.target.value.trim(); if (next && next !== c.name) act(() => api.renameCategory(c.id, next)) }} /><span className="hint">{c.games} game{c.games === 1 ? '' : 's'}</span><Sure text="Remove" title={`Remove ${c.name}?`} action="Remove" work={() => act(() => api.removeCategory(c.id))}><p>The games in it stay. They only lose the category.</p></Sure></li>)}</ul>}
    <form className="flex flex-wrap gap-3" onSubmit={(e) => { e.preventDefault(); act(() => api.addCategory(name)); setName('') }}><input className="input min-w-0 flex-1" aria-label="New category" placeholder="New category" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /><Button type="submit" disabled={name.trim().length < 2}>Add</Button></form></Panel>
}

export default function Games() {
  const client = useQueryClient(), games = useQuery({ queryKey: ['admin-games'], queryFn: api.adminGames }), [text, setText] = useState(''), [subject, setSubject] = useState(''), [state, setState] = useState(''), [open, setOpen] = useState<string | null>(null)
  const refresh = () => { void refreshContent().catch(() => {}).finally(() => { for (const k of ['admin-games', 'admin-insight', 'learning', 'dashboard']) void client.invalidateQueries({ queryKey: [k] }) }) }, act = useMutation({ mutationFn: (work: () => Promise<unknown>) => work(), onSuccess: refresh, onError: (e) => toast.error(e.message) })
  return <QueryState query={games}>{(d) => {
    const q = text.trim().toLowerCase(), shown = d.games.filter((g) => (!q || `${g.name} ${g.topicName}`.toLowerCase().includes(q)) && (!subject || g.subject === subject) && (!state || (state === 'hidden' ? !g.live : state === 'edited' ? g.edited : g.levels.some((l) => !l.on))))
    return <>
      <Categories key={d.categories.map((c) => c.id + c.name).join()} list={d.categories} act={(work) => act.mutate(work)} />
      <Panel title={`Games: ${shown.length} of ${d.games.length}`}>
        <div className="mb-4 flex flex-wrap gap-3"><label className="search"><Search size={18} aria-hidden /><input type="search" placeholder="Game or topic" aria-label="Search games" value={text} onChange={(e) => setText(e.target.value)} /></label><select className="input !w-auto" aria-label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All subjects</option>{(Object.keys(SUBJECT_NAMES) as SubjectId[]).filter((s) => d.games.some((g) => g.subject === s)).map((s) => <option key={s} value={s}>{SUBJECT_NAMES[s]}</option>)}</select><select className="input !w-auto" aria-label="State" value={state} onChange={(e) => setState(e.target.value)}><option value="">All games</option><option value="hidden">Hidden</option><option value="edited">With changed texts</option><option value="levels">With levels switched off</option></select></div>
        <ul className="grid gap-2">{shown.map((g) => <li key={g.id} className="caption"><div className="flex flex-wrap items-center justify-between gap-3"><span className="min-w-0"><strong>{g.name}</strong><span className="hint block">{SUBJECT_NAMES[g.subject]}: {g.topicName}</span></span><span className="flex flex-wrap items-center gap-2">{g.edited && <span className="badge">Changed</span>}<button type="button" className="toggle" aria-pressed={g.live} aria-label={`${g.name}: ${g.live ? 'live' : 'hidden'}`} onClick={() => act.mutate(() => api.editGame(g.id, { live: !g.live }))}>{g.live ? 'Live' : 'Hidden'}</button><Button small aria-expanded={open === g.id} onClick={() => setOpen(open === g.id ? null : g.id)}>{open === g.id ? 'Close' : 'Edit'}</Button></span></div>{open === g.id && <Editor g={g} categories={d.categories} onDone={() => { setOpen(null); refresh() }} />}</li>)}</ul>
        {!shown.length && <p className="soft">No game matches.</p>}
      </Panel>
    </>
  }}</QueryState>
}
