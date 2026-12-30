/** Who helps to run the site, and what each of them may do. Only the super admin sees this. */
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PERMISSIONS, STANDARD_PERMISSIONS, type Permission } from '../../shared/types'
import { Button, Panel, QueryState, Sure } from '../components/ui'
import { api } from '../lib/api'
import { ROLE } from './People'

const MAY: Record<Permission, [name: string, about: string]> = {
  users: ['People', 'See accounts, suspend and restore them, make somebody a teacher'], passwords: ['Temporary passwords', 'Set one for a student. Whoever has it can sign in as that student, so give this to few people'],
  games: ['Games', 'Texts, categories, levels, show and hide'], questions: ['Questions', 'Add, change, hide and delete questions, and close reports'],
  content: ['Subjects and topics', 'Chapters, topics, explanations and lessons'], analytics: ['Numbers', 'Overview and activity'],
}
const Choices = ({ value, onChange }: { value: Permission[]; onChange: (p: Permission[]) => void }) => <fieldset className="grid gap-2.5"><legend className="mb-1 font-semibold">This admin may use</legend>{PERMISSIONS.map((p) => <label key={p} className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--brand)]" checked={value.includes(p)} onChange={(e) => onChange(e.target.checked ? [...value, p] : value.filter((x) => x !== p))} /><span><strong>{MAY[p][0]}</strong><span className="hint block">{MAY[p][1]}.</span></span></label>)}</fieldset>

function Rights({ id, name, now, onDone }: { id: number; name: string; now: Permission[]; onDone: () => void }) {
  const [may, setMay] = useState(now), save = useMutation({ mutationFn: () => api.changeAdmin(id, may), onSuccess: () => { toast.success('Saved'); onDone() }, onError: (e) => toast.error(e.message) }), remove = useMutation({ mutationFn: () => api.removeAdmin(id), onSuccess: () => { toast.success(`${name} is not an admin any more`); onDone() }, onError: (e) => toast.error(e.message) })
  return <div className="mt-4 grid gap-4"><Choices value={may} onChange={setMay} /><div className="flex flex-wrap gap-3"><Button small variant="primary" busy={save.isPending} onClick={() => save.mutate()}>Save</Button><Sure text="Take the role away" title={`Take the admin role away from ${name}?`} action="Take it away" work={() => remove.mutate()}><p>They lose access to the admin pages at once. Their account and progress stay.</p></Sure></div></div>
}

export default function Team() {
  const client = useQueryClient(), team = useQuery({ queryKey: ['admin-team'], queryFn: api.adminTeam }), [email, setEmail] = useState(''), [may, setMay] = useState<Permission[]>(STANDARD_PERMISSIONS), [open, setOpen] = useState<number | null>(null), refresh = () => { setOpen(null); for (const k of ['admin-team', 'admin-users', 'admin-user', 'admin-activity']) void client.invalidateQueries({ queryKey: [k] }) }
  const invite = useMutation({ mutationFn: () => api.inviteAdmin(email.trim(), may), onSuccess: (r) => { toast.success(r.state === 'admin' ? 'Done. They are an admin now.' : r.mailed ? 'Invited. An email is on its way.' : 'Invited, but no email could be sent. Tell them to sign in with this address.'); setEmail(''); setMay(STANDARD_PERMISSIONS); refresh() }, onError: (e) => toast.error(e.message) }), back = useMutation({ mutationFn: (address: string) => api.uninvite(address), onSuccess: refresh, onError: (e) => toast.error(e.message) })
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Panel title="Team"><QueryState query={team} lines={3}>{(t) => <>
        <ul className="grid gap-3">{t.admins.map((a) => <li key={a.id} className="caption"><div className="flex flex-wrap items-center justify-between gap-3"><span className="min-w-0 break-words"><strong>{a.name}</strong> <span className="hint">{a.email}</span></span><span className="flex items-center gap-2"><span className={a.role === 'super_admin' ? 'badge brand' : 'tag'}>{ROLE[a.role]}</span>{a.role === 'admin' && <Button small aria-expanded={open === a.id} onClick={() => setOpen(open === a.id ? null : a.id)}>{open === a.id ? 'Close' : 'Change'}</Button>}</span></div>
          {a.role === 'super_admin' ? <p className="hint mt-1.5">May do everything. This role comes from the server setting SUPER_ADMIN_EMAIL and cannot be changed or removed here.</p> : open === a.id ? <Rights id={a.id} name={a.name} now={a.permissions} onDone={refresh} /> : <p className="hint mt-1.5">{a.permissions.map((p) => MAY[p][0]).join(', ') || 'Nothing is allowed yet'}</p>}</li>)}</ul>
        {t.invites.length > 0 && <><h3 className="mb-3 mt-6 font-bold">Waiting</h3><ul className="grid gap-3">{t.invites.map((i) => <li key={i.email} className="caption flex flex-wrap items-center justify-between gap-3"><span className="min-w-0 break-words"><strong>{i.email}</strong><span className="hint block">Invited on {new Date(i.at).toLocaleDateString()}, valid for {t.days} days. {i.permissions.map((p) => MAY[p][0]).join(', ')}</span></span><Button small onClick={() => back.mutate(i.email)}>Take back</Button></li>)}</ul></>}
      </>}</QueryState></Panel>
      <Panel title="Add an admin"><form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); invite.mutate() }}>
        <p className="soft">Enter the email address your partner uses. If their address is proven, they are an admin at once. Otherwise they become one when they sign in with Google, or after using “Forgot password?” once.</p>
        <label className="grid gap-1.5"><span className="font-semibold">Email</span><input className="input" type="email" autoComplete="off" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <Choices value={may} onChange={setMay} />
        <Button type="submit" variant="primary" className="justify-self-start" busy={invite.isPending} disabled={!email.trim()}>Add admin</Button>
        <p className="hint">Admins can never make other admins, change your account, or see the log.</p>
      </form></Panel>
    </div>
  )
}
