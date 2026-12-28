/** Accounts, activity and the log of what admins changed. */
import { useDeferredValue, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AdminUser, Role } from '../../shared/types'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'
import { Button, Panel, QueryState } from './ui'

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'never')
function Account({ u, onDone }: { u: AdminUser; onDone: () => void }) {
  const [sure, setSure] = useState(''), [password, setPassword] = useState(''), act = useMutation({ mutationFn: (work: () => Promise<unknown>) => work(), onSuccess: onDone, onError: (e) => toast.error(e.message) })
  const ask = (k: string, text: string, question: string, work: () => Promise<unknown>) => (sure === k ? <span className="flex flex-wrap items-center gap-2"><span>{question}</span><Button small variant="danger" onClick={() => { setSure(''); act.mutate(work) }}>Yes</Button><Button small onClick={() => setSure('')}>No</Button></span> : <Button small onClick={() => setSure(k)}>{text}</Button>)
  return (
    <div className="grid gap-3 pt-3">
      <div className="flex flex-wrap items-center gap-3"><label className="flex items-center gap-2">Role<select className="input !w-auto !py-1.5" value={u.role} onChange={(e) => { const role = e.target.value as Role; act.mutate(() => api.changeUser(u.id, { role })) }}><option value="student">Student</option><option value="teacher">Teacher</option><option value="admin">Admin</option></select></label>
        {u.disabled ? <Button small onClick={() => act.mutate(() => api.changeUser(u.id, { disabled: false }))}>Restore account</Button> : ask('off', 'Suspend', 'Sign them out and block signing in?', () => api.changeUser(u.id, { disabled: true }))}
        {ask('out', 'Sign out everywhere', 'End all their sessions?', () => api.signOutUser(u.id))}
        {ask('pass', 'Temporary password', 'Replace their password?', async () => setPassword((await api.resetPassword(u.id)).password))}</div>
      {password && <p className="caption">Temporary password: <strong className="select-all tracking-wider">{password}</strong>. It is shown only now. Ask them to change it in Settings.</p>}
    </div>
  )
}

export function People() {
  const { user } = useMe(), client = useQueryClient(), [q, setQ] = useState(''), [role, setRole] = useState(''), [page, setPage] = useState(0), search = useDeferredValue(q), users = useQuery({ queryKey: ['admin-users', search, role, page], queryFn: () => api.adminUsers(search, role, page), placeholderData: (old) => old })
  return (
    <Panel title="Accounts">
      <div className="mb-4 flex flex-wrap gap-3"><input className="input !w-72" type="search" placeholder="Name or email" aria-label="Search accounts" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} /><select className="input !w-auto" aria-label="Role" value={role} onChange={(e) => { setRole(e.target.value); setPage(0) }}><option value="">All roles</option><option value="student">Students</option><option value="teacher">Teachers</option><option value="admin">Admins</option></select></div>
      <QueryState query={users}>{(d) => <>
        <ul className="grid gap-2">{d.users.map((u) => <li key={u.id} className="caption"><details><summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3"><span><strong>{u.name}</strong> <span className="hint">{u.email}</span></span><span className="flex flex-wrap items-center gap-2">{u.disabled && <span className="badge hard">Suspended</span>}<span className="tag">{u.role}</span><span className="hint tabular-nums">{u.xp} XP, last studied {when(u.lastSeen)}</span></span></summary>{u.id === user.id ? <p className="hint pt-3">This is you. Another admin has to change your account.</p> : <Account u={u} onDone={() => { for (const k of ['admin-users', 'admin-activity']) void client.invalidateQueries({ queryKey: [k] }) }} />}</details></li>)}</ul>
        {!d.users.length && <p className="soft">No account matches.</p>}
        <div className="mt-4 flex items-center gap-3"><Button small disabled={!page} onClick={() => setPage(page - 1)}>Back</Button><span className="hint">{d.total} account{d.total === 1 ? '' : 's'}, page {page + 1} of {Math.max(1, Math.ceil(d.total / 25))}</span><Button small disabled={(page + 1) * 25 >= d.total} onClick={() => setPage(page + 1)}>More</Button></div>
      </>}</QueryState>
    </Panel>
  )
}

export function Activity() {
  const activity = useQuery({ queryKey: ['admin-activity'], queryFn: api.adminActivity, refetchInterval: 20_000 })
  return (
    <QueryState query={activity}>{(a) => {
      const top = Math.max(1, ...a.days.map((d) => d.students))
      return <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Students who studied"><p className="soft mb-4">{a.online} on the match server now, in {a.rooms} room{a.rooms === 1 ? '' : 's'}.</p><ol className="week small" aria-label="Active students in the last 14 days">{a.days.map((d) => <li key={d.day} title={`${d.day}: ${d.students} students, ${d.plays} levels solved`}><span className="tabular-nums">{d.students || ''}</span><i style={{ height: `${Math.max(3, d.students / top * 70)}px` }} className={d.students ? 'met' : ''} /></li>)}</ol><p className="hint mt-2">The last 14 days. A day counts when somebody answers, plays or studies a topic.</p></Panel>
        <Panel title="Changes by admins">{a.log.length ? <ul className="recent wide">{a.log.map((l) => <li key={l.id}><span><strong>{l.action}</strong><span className="hint block">{l.about}</span></span><span className="hint">{l.admin ?? 'deleted account'}, {when(l.at)}</span></li>)}</ul> : <p className="soft">Nothing has been changed yet.</p>}</Panel>
        <Panel title="Classrooms" className="lg:col-span-2">{a.classrooms.length ? <div className="overflow-x-auto"><table className="plain"><thead><tr><th>Classroom</th><th>Teacher</th><th>Students</th><th>Assignments</th><th>Matches</th></tr></thead><tbody>{a.classrooms.map((c) => <tr key={c.id}><td>{c.name}{c.archived && <span className="hint">, archived</span>}</td><td>{c.teacher}</td><td>{c.students}</td><td>{c.assignments}</td><td>{c.matches}</td></tr>)}</tbody></table></div> : <p className="soft">No teacher has made a classroom yet.</p>}</Panel>
      </div>
    }}</QueryState>
  )
}
