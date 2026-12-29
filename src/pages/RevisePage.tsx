import { useQuery } from '@tanstack/react-query'
import { Bookmark, CalendarDays } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, PageHeader, Panel, QueryState } from '../components/ui'
import { useStartPaper } from '../hooks/usePaper'
import { api } from '../lib/api'

const STEPS = ['next day', '3 days', '7 days', '16 days', '35 days']
export default function RevisePage() {
  const state = useQuery({ queryKey: ['revision'], queryFn: api.revision }), start = useStartPaper()
  return (
    <>
      <PageHeader title="Revise" intro="A question you miss comes back. Each time you get it right, it waits longer, until it is done." />
      <QueryState query={state}>
        {(r) => (
          <>
            <section className="mock md:!grid-cols-[1fr_auto] md:items-center">
              <div className="grid gap-1.5"><h2>{r.due ? `${r.due} question${r.due === 1 ? '' : 's'} due today` : 'Nothing is due today'}</h2><p>{r.waiting ? `${r.waiting} question${r.waiting === 1 ? '' : 's'} on your list in all.` : 'Your list is empty. It fills by itself as you practise.'}</p></div>
              {r.due ? <Button className="btn-pop btn-large" busy={start.isPending} onClick={() => start.mutate({ kind: 'revision' })}>Revise now</Button> : <Link to="/learn" className="btn btn-pop btn-large">Practise a chapter</Link>}
              <ol className="flex flex-wrap gap-2 md:col-span-2" aria-label="How long a question waits">{STEPS.map((s) => <li key={s} className="rounded-full bg-white/15 px-3.5 py-1.5 text-[14.5px] font-semibold">{s}</li>)}</ol>
            </section>
            <div className="grid items-start gap-6 md:grid-cols-2">
              <Panel title="Coming up">{r.upcoming.length ? <ul className="recent">{r.upcoming.map((u) => <li key={u.day}><span>{new Date(`${u.day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</span><span /><b className="tabular-nums">{u.count}</b></li>)}</ul> : <p className="soft flex items-center gap-3"><CalendarDays size={22} className="shrink-0" aria-hidden />No question is waiting for a later day.</p>}</Panel>
              <Panel title="Saved questions"><p className="soft mb-4 flex items-center gap-3"><Bookmark size={22} className="shrink-0" aria-hidden />{r.saved ? `You have saved ${r.saved}.` : 'Press the bookmark on any question to keep it here.'}</p><Button disabled={!r.saved} busy={start.isPending} onClick={() => start.mutate({ kind: 'saved' })}>Practise saved questions</Button></Panel>
            </div>
            <p className="soft">Still not clear why an answer is right? <Link to="/ask" className="link">Ask a doubt</Link>.</p>
          </>
        )}
      </QueryState>
    </>
  )
}
