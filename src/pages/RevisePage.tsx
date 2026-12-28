import { useQuery } from '@tanstack/react-query'
import { Button, PageHeader, Panel, QueryState } from '../components/ui'
import Doubts from '../components/Doubts'
import { useStartPaper } from '../hooks/usePaper'
import { api } from '../lib/api'

export default function RevisePage() {
  const state = useQuery({ queryKey: ['revision'], queryFn: api.revision }), start = useStartPaper()
  return (
    <>
      <PageHeader title="Revise" intro="A question you miss comes back the next day. Each time you get it right it waits longer: 3, 7, 16, then 35 days. Then it is done." />
      <QueryState query={state}>
        {(r) => (
          <div className="grid items-start gap-6 md:grid-cols-2">
            <Panel title="Due today"><p className="font-display text-[64px] font-extrabold leading-none tracking-[-0.05em]">{r.due}</p><p className="soft mb-4 mt-2">{r.waiting ? `${r.waiting} question${r.waiting === 1 ? '' : 's'} on the list in all.` : 'Your list is empty. It fills as you practise.'}</p><Button variant="primary" busy={start.isPending} disabled={!r.due} onClick={() => start.mutate({ kind: 'revision' })}>Revise now</Button></Panel>
            <Panel title="Coming up">{r.upcoming.length ? <ul className="recent">{r.upcoming.map((u) => <li key={u.day}><span>{new Date(`${u.day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</span><span /><b className="tabular-nums">{u.count}</b></li>)}</ul> : <p className="soft">Nothing is scheduled yet.</p>}</Panel>
            <Panel title="Saved questions"><p className="soft mb-4">{r.saved ? `You have saved ${r.saved}.` : 'Press the bookmark on any question to keep it here.'}</p><Button disabled={!r.saved} busy={start.isPending} onClick={() => start.mutate({ kind: 'saved' })}>Practise saved questions</Button></Panel>
            <Panel title="Ask a doubt"><Doubts /></Panel>
          </div>
        )}
      </QueryState>
    </>
  )
}
