/** The state of the whole site in numbers. Nothing here names a student. */
import { useMutation, useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { Check, X } from 'lucide-react'
import { infoById } from '../../shared/games/catalogue'
import { SUBJECT_NAMES, unitById } from '../../shared/syllabus'
import { toast } from 'sonner'
import { api } from '../lib/api'
import { Button, Panel, QueryState } from '../components/ui'

const KIND = { practice: 'Chapter practice', pyq: 'Previous years', revision: 'Revision', saved: 'Saved questions', unit: 'Chapter tests', subject: 'Subject tests', mock: 'Mocks' }
const Service = ({ on, name, off }: { on: boolean; name: string; off: string }) => <li className="flex items-center gap-2.5">{on ? <Check size={18} className="text-[var(--good)]" aria-hidden /> : <X size={18} className="text-[var(--bad)]" aria-hidden />}<span><strong>{name}</strong><span className="hint">{on ? ': on' : `: off. ${off}`}</span></span></li>
const n = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : word.endsWith('ch') ? 'es' : 's'}`
const since = (iso: string) => { const h = (Date.now() - Date.parse(iso)) / 3_600_000; return h < 1 ? n(Math.max(1, Math.round(h * 60)), 'minute') : h < 48 ? n(Math.round(h), 'hour') : n(Math.round(h / 24), 'day') }

export default function AdminOverview() {
  const insight = useQuery({ queryKey: ['admin-insight'], queryFn: api.adminInsight, refetchInterval: 60_000 })
  const test = useMutation({ mutationFn: api.testEmail, onSuccess: () => toast.success('Sent. Look in your own inbox, and in Spam.'), onError: (e) => toast.error(e.message) })
  return (
    <QueryState query={insight}>{(a) => {
      const top = Math.max(1, ...a.joined.map((j) => j.count)), h = a.health, subjects = (['physics', 'chemistry', 'mathematics', 'biology'] as const).map((s) => { const rows = a.units.filter((u) => unitById.get(u.unit)?.subject === s); return { s, answers: rows.reduce((n, r) => n + r.answers, 0), right: rows.reduce((n, r) => n + r.right, 0) } }), total = a.roles.student + a.roles.teacher + a.roles.admin
      const cards: [string, number, string][] = [['Accounts', total, `${a.joined.reduce((sum, j) => sum + j.count, 0)} new in 30 days${a.suspended ? `, ${a.suspended} suspended` : ''}`], ['Students', a.roles.student, `${Math.round(100 * a.roles.student / Math.max(1, total))}% of all accounts`], ['Teachers', a.roles.teacher, `${a.teachers.withClass} with a classroom`], ['Classrooms', a.teachers.classrooms, `${n(a.teachers.assignments, 'assignment')}, ${n(a.teachers.matches, 'match')}`], ['Active this week', a.active7, `${a.active30} in 30 days. Active means: answered, played or studied something.`], ['Games', a.gamesTotal, a.gamesHidden ? `${a.gamesHidden} hidden from students` : 'All open to students']]
      return (
        <>
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-3" aria-label="Accounts">{cards.map(([k, v, about]) => <div key={k} className="panel !p-4"><span className="soft">{k}</span><p className="text-[28px] font-extrabold leading-tight tabular-nums">{v}</p><span className="hint">{about}</span></div>)}</section>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Panel title="New accounts"><ol className="week small" aria-label="New accounts on each of the last 30 days">{a.joined.map((j) => <li key={j.day} title={`${j.day}: ${j.count}`}><i style={{ height: `${Math.max(3, j.count / top * 70)}px` }} className={clsx(j.count > 0 && 'met')} /></li>)}</ol><p className="hint mt-2">The last 30 days. The busiest day had {Math.max(0, ...a.joined.map((j) => j.count))}.</p></Panel>
            {h && <Panel title="Health"><ul className="grid gap-2.5"><Service on={h.database === 'postgres'} name={h.database === 'postgres' ? `PostgreSQL, answers in ${h.databaseMs} ms` : 'SQLite file'} off="Set DATABASE_URL, or accounts are lost at a restart." /><Service on={h.ai} name="AI doubt helper" off="Set AI_API_KEY." /><Service on={h.mail} name="Password emails" off="Set MAIL_SCRIPT_URL and MAIL_SCRIPT_SECRET." /><Service on={h.google} name="Google sign-in" off="Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET." /></ul>
              {h.problems.length > 0 && <ul className="notice mt-4 grid gap-1" role="alert">{h.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
              {h.mail && <Button small className="mt-4" busy={test.isPending} onClick={() => test.mutate()}>Send me a test email</Button>}
              {!h.google && <p className="hint mt-4">The redirect address to enter at Google: <code className="select-all break-all">{h.googleCallback}</code></p>}
              <p className="hint rule mt-4 pt-3">Running for {since(h.upSince)}, version {h.version}, schema {h.schema}, {h.memoryMb} MB of memory. {h.errors ? `${h.errors} server error${h.errors === 1 ? '' : 's'} since the start, the last at ${h.lastError}.` : 'No server errors since the start.'}</p></Panel>}
            <Panel title="Subjects, last 30 days"><table className="plain"><thead><tr><th>Subject</th><th>Answers</th><th>Right</th></tr></thead><tbody>{subjects.map((s) => <tr key={s.s}><td>{SUBJECT_NAMES[s.s]}</td><td>{s.answers}</td><td>{s.answers ? `${Math.round(100 * s.right / s.answers)}%` : '-'}</td></tr>)}</tbody></table>
              {a.units.length > 0 && <><h3 className="mb-2 mt-5 font-bold">Busiest chapters</h3><ul className="recent">{a.units.slice(0, 6).map((u) => <li key={u.unit}><span>{unitById.get(u.unit)?.name ?? u.unit}</span><span className="hint">{Math.round(100 * u.right / u.answers)}% right</span><b className="tabular-nums">{u.answers}</b></li>)}</ul></>}</Panel>
            <Panel title="Tests and practice, last 30 days">{a.papers.length ? <table className="plain"><thead><tr><th>Kind</th><th>Started</th><th>Finished</th><th>Marks</th></tr></thead><tbody>{a.papers.map((p) => <tr key={p.kind}><td>{KIND[p.kind]}</td><td>{p.started}</td><td>{p.finished}</td><td>{p.percent === null ? '-' : `${p.percent}%`}</td></tr>)}</tbody></table> : <p className="soft">No papers in the last 30 days.</p>}<p className="hint mt-4">Doubts asked: {a.doubts.asked}, answered by the AI: {a.doubts.answered}. What students ask is not shown.</p></Panel>
            <Panel title="Most played games, last 30 days" className="lg:col-span-2">{a.games.length ? <table className="plain"><thead><tr><th>Game</th><th>Plays</th><th>Players</th><th>Solved</th></tr></thead><tbody>{a.games.map((g) => <tr key={g.game}><td>{infoById.get(g.game)?.name ?? g.game}</td><td>{g.plays}</td><td>{g.players}</td><td>{Math.round(100 * g.solved / g.plays)}%</td></tr>)}</tbody></table> : <p className="soft">Nobody has played in the last 30 days.</p>}</Panel>
          </div>
        </>
      )
    }}</QueryState>
  )
}
