/** How a class is doing as a whole. Every figure is worked out from what the students have done. */
import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { Download } from 'lucide-react'
import { Link } from 'react-router-dom'
import { unitById } from '../../shared/syllabus'
import type { ClassInsight as Insight } from '../../shared/types'
import { api } from '../lib/api'
import { Button, Meter, Panel, QueryState } from './ui'

export const FLAG: Record<Insight['students'][number]['flags'][number], string> = { quiet: 'Quiet for a week', overdue: 'Work overdue', low: 'Low mastery' }
export const useInsight = (id: number, enabled = true) => useQuery({ queryKey: ['classroom', id, 'insight'], queryFn: () => api.classInsight(id), enabled })
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : 'Never')

/** A name that starts with = or + would be run as a formula by a spreadsheet. */
const cell = (v: string | number | null) => { const t = String(v ?? ''); return `"${(/^[=+\-@\t]/.test(t) && typeof v === 'string' ? `'${t}` : t).replaceAll('"', '""')}"` }
const save = (name: string, i: Insight) => {
  const rows = [['Student', 'Mastery %', 'Weakest chapter', 'Work done', 'Work set', 'Overdue', 'XP this week', 'Last studied'], ...i.students.map((s) => [s.name, s.mastery, s.weakest ? unitById.get(s.weakest)!.name : '', s.done, s.set, s.overdue, s.xpWeek, s.lastSeen?.slice(0, 10) ?? ''])]
  const url = URL.createObjectURL(new Blob(['\uFEFF', rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })), a = document.createElement('a')
  a.href = url; a.download = `${name.replace(/[^\p{L}\d ._-]/gu, '').trim() || 'class'} report.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function ClassInsight({ id, name, onStudent }: { id: number; name: string; onStudent: (id: number) => void }) {
  const insight = useInsight(id)
  return (
    <Panel title="How the class is doing" actions={insight.data && <Button small onClick={() => save(name, insight.data)}><Download size={16} aria-hidden />Download as CSV</Button>}>
      <QueryState query={insight} lines={5}>{(i) => { const top = Math.max(1, i.students.length); return (
        <div className="grid gap-7">
          <div className="grid items-start gap-8 lg:grid-cols-2">
            <div><h3 className="mb-3 font-bold">Students who studied</h3><ol className="week small" aria-label="Students who studied on each of the last 14 days">{i.days.map((d) => <li key={d.day} title={`${d.day}: ${d.students}`}><span className="tabular-nums">{d.students || ''}</span><i style={{ height: `${Math.max(3, d.students / top * 60)}px` }} className={clsx(d.students > 0 && 'met')} /></li>)}</ol><p className="hint mt-2">The last 14 days, out of {i.students.length} student{i.students.length === 1 ? '' : 's'}.</p></div>
            <div><h3 className="mb-3 font-bold">Chapters that need work</h3>{i.units.length ? <ul className="grid gap-3">{i.units.slice(0, 5).map((u) => <li key={u.id} className="grid gap-1"><span className="flex justify-between gap-3"><Link className="topic-link" to={`/learn/${u.id}`}>{unitById.get(u.id)!.name}</Link><span className="hint tabular-nums">{u.mastery}%, {u.students} student{u.students === 1 ? '' : 's'}</span></span><Meter percent={u.mastery} label={unitById.get(u.id)!.name} /></li>)}</ul> : <p className="soft">No chapter with at least four results is below 70%.</p>}</div>
          </div>
          <div className="scroll-x" tabIndex={0} role="region" aria-label="Students"><table className="plain wide-table"><thead><tr><th>Student</th><th>Mastery</th><th>Weakest chapter</th><th>Work done</th><th>XP this week</th><th>Last studied</th></tr></thead><tbody>
            {[...i.students].sort((a, b) => b.flags.length - a.flags.length || (a.mastery ?? -1) - (b.mastery ?? -1)).map((s) => <tr key={s.id}><td><button type="button" className="link text-left" onClick={() => onStudent(s.id)}>{s.name}</button>{s.flags.length > 0 && <span className="mt-1 flex flex-wrap gap-1.5">{s.flags.map((f) => <span key={f} className={clsx('badge', f === 'quiet' ? 'medium' : 'hard')}>{FLAG[f]}</span>)}</span>}</td><td>{s.mastery === null ? '-' : `${s.mastery}%`}</td><td>{s.weakest ? unitById.get(s.weakest)!.name : '-'}</td><td>{s.done} of {s.set}</td><td>{s.xpWeek}</td><td>{day(s.lastSeen)}</td></tr>)}
          </tbody></table></div>
          <p className="hint">Mastery is the average over chapters with at least four results in the last 90 days. A chapter is weak below 70%.</p>
        </div>
      ) }}</QueryState>
    </Panel>
  )
}
