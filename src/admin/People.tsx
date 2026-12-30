/** Accounts, activity and the log of what admins changed. */
import { useDeferredValue, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useMe } from '../hooks/useMe'
import { api } from '../lib/api'
import { Button, Panel, QueryState, Sure } from '../components/ui'

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'never')
export const ROLE = { student: 'Student', teacher: 'Teacher', admin: 'Admin', super_admin: 'Super admin' } as const
function Account({ id, onDone }: { id: number; onDone: () => void }) {
  const { user } = useMe(), client = useQueryClient(), detail = useQuery({ queryKey: ['admin-user', id], queryFn: () => api.adminUser(id) }), [password, setPassword] = useState('')
  const act = useMutation({ mutationFn: (work: () => Promise<unknown>) => work(), onSuccess: () => { void client.invalidateQueries({ queryKey: ['admin-user', id] }); onDone() }, onError: (e) => toast.error(e.message) })
  return <QueryState query={detail} lines={3}>{(u) => {
    const ask = (text: string, question: string, work: () => Promise<unknown>) => <Sure text={text} title={`${text}: ${u.name}?`} action={text} work={() => act.mutate(work)}><p>{question}</p></Sure>
    // The server decides the same way. This only leaves out what would be refused.
    const mine = u.id === user.id, closed = u.role === 'super_admin' || (u.role === 'admin' && user.role !== 'super_admin')
    const facts: [string, string][] = [['Joined', when(u.createdAt)], ['Last studied', when(u.lastSeen)], ['Email proven', u.emailProven ? 'Yes' : 'No'], ['Signs in with', [u.hasPassword && 'password', u.google && 'Google'].filter(Boolean).join(' and ') || 'nothing yet'], ['Devices signed in', String(u.sessions)], ['Exam', u.exam.toUpperCase() + (u.classLevel ? `, class ${u.classLevel}` : '')], ['XP', String(u.xp)], ['Rating', String(u.rating)], ['Games played', `${u.plays}, ${u.solved} levels solved`], ['Tests and practice', String(u.papers)], ['Topics finished', String(u.topics)], ['Matches', String(u.matches)], ['Classrooms', `member of ${u.classrooms}, teaches ${u.teaches}`]]
    return (
      <div className="grid gap-4 pt-4">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">{facts.map(([k, v]) => <div key={k}><dt className="hint">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}</dl>
        {mine ? <p className="hint">This is you. Change your own account in Settings.</p> : closed ? <p className="hint">{u.role === 'super_admin' ? 'Nobody can change the super admin here.' : 'Only the super admin can change an admin.'}</p> : <div className="flex flex-wrap items-center gap-3">
          {u.role === 'admin' ? <p className="hint">Admin rights are changed under Team.</p> : <label className="flex items-center gap-2">Role<select className="input !w-auto !py-1.5" value={u.role} onChange={(e) => { const role = e.target.value as 'student' | 'teacher'; act.mutate(() => api.changeUser(u.id, { role })) }}><option value="student">Student</option><option value="teacher">Teacher</option></select></label>}
          {u.disabled ? <Button small onClick={() => act.mutate(() => api.changeUser(u.id, { disabled: false }))}>Restore account</Button> : ask('Suspend', 'They are signed out and cannot sign in until you restore the account. Nothing is deleted.', () => api.changeUser(u.id, { disabled: true }))}
          {ask('Sign out everywhere', 'All their sessions end. They can sign in again.', () => api.signOutUser(u.id))}
          {user.permissions.includes('passwords') && ask('Temporary password', 'Their present password stops working. You get a temporary one to pass on. Only do this for somebody who cannot use the link by email.', async () => setPassword((await api.resetPassword(u.id)).password))}
        </div>}
        {password && <p className="caption">Temporary password: <strong className="select-all tracking-wider">{password}</strong>. It is shown only now. Ask them to change it in Settings.</p>}
      </div>
    )
  }}</QueryState>
}

export function People() {
  const client = useQueryClient(), [open, setOpen] = useState<number | null>(null), [q, setQ] = useState(''), [role, setRole] = useState(''), [page, setPage] = useState(0), search = useDeferredValue(q), users = useQuery({ queryKey: ['admin-users', search, role, page], queryFn: () => api.adminUsers(search, role, page), placeholderData: (old) => old })
  return (
    <Panel title="Accounts">
      <div className="mb-4 flex flex-wrap gap-3"><input className="input !w-72" type="search" placeholder="Name or email" aria-label="Search accounts" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} /><select className="input !w-auto" aria-label="Role" value={role} onChange={(e) => { setRole(e.target.value); setPage(0) }}><option value="">All roles</option><option value="student">Students</option><option value="teacher">Teachers</option><option value="admin">Admins</option><option value="super_admin">Super admin</option></select></div>
      <QueryState query={users}>{(d) => <>
        <ul className="grid gap-2">{d.users.map((u) => <li key={u.id} className="caption"><button type="button" className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 text-left" aria-expanded={open === u.id} onClick={() => setOpen(open === u.id ? null : u.id)}><span className="min-w-0 break-words"><strong>{u.name}</strong> <span className="hint">{u.email}</span></span><span className="flex flex-wrap items-center gap-2">{u.disabled && <span className="badge hard">Suspended</span>}<span className="tag">{ROLE[u.role]}</span><span className="hint tabular-nums">{u.xp} XP, last studied {when(u.lastSeen)}</span></span></button>{open === u.id && <Account id={u.id} onDone={() => { for (const k of ['admin-users', 'admin-activity']) void client.invalidateQueries({ queryKey: [k] }) }} />}</li>)}</ul>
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
        {a.log && <Panel title="Changes by admins">{a.log.length ? <ul className="recent wide">{a.log.map((l) => <li key={l.id}><span><strong>{l.action}</strong><span className="hint block">{l.about}</span></span><span className="hint">{l.admin ?? 'deleted account'}, {when(l.at)}</span></li>)}</ul> : <p className="soft">Nothing has been changed yet.</p>}</Panel>}
        <Panel title="Classrooms" className="lg:col-span-2">{a.classrooms.length ? <div className="scroll-x" tabIndex={0} role="region" aria-label="Classrooms"><table className="plain"><thead><tr><th>Classroom</th><th>Teacher</th><th>Students</th><th>Assignments</th><th>Matches</th></tr></thead><tbody>{a.classrooms.map((c) => <tr key={c.id}><td>{c.name}{c.archived && <span className="hint">, archived</span>}</td><td>{c.teacher}</td><td>{c.students}</td><td>{c.assignments}</td><td>{c.matches}</td></tr>)}</tbody></table></div> : <p className="soft">No teacher has made a classroom yet.</p>}</Panel>
      </div>
    }}</QueryState>
  )
}
