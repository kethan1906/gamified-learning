/** Shared building blocks of every page. */
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import clsx from 'clsx'
import { Atom, ChevronRight, Dna, FlaskConical, Pi, Sparkles, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { SUBJECT_NAMES, type SubjectId } from '../../../shared/syllabus'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean; variant?: 'primary' | 'danger'; small?: boolean }
export function Button({ busy, variant, small, className, disabled, type = 'button', children, ...props }: ButtonProps) {
  return <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={clsx('btn', variant && `btn-${variant}`, small && 'btn-small', className)} {...props}>{busy && <span className="spinner" aria-hidden />}{children}</button>
}

export type Crumb = [label: string, to: string]
/** The way back. The page itself is not repeated, because its heading follows right below. */
export function Crumbs({ to }: { to: Crumb[] }) {
  return <nav className="crumbs" aria-label="Where you are">{to.map(([label, address], i) => <span key={address} className="inline-flex items-center gap-1.5">{i > 0 && <ChevronRight size={14} aria-hidden />}<Link to={address}>{label}</Link></span>)}</nav>
}

export const useTitle = (title: string) => useEffect(() => { document.title = `${title} | JEEVERSE` }, [title])

export function PageHeader({ title, intro, crumbs, children }: { title: string; intro?: ReactNode; crumbs?: Crumb[]; children?: ReactNode }) {
  useTitle(title)
  return (
    <header className="grid gap-2">
      {crumbs && <Crumbs to={crumbs} />}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0"><h1 className="page-title">{title}</h1>{intro && <p className="soft mt-1.5 max-w-[64ch]">{intro}</p>}</div>
        {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
      </div>
    </header>
  )
}

export function Panel({ title, actions, className, children }: { title?: ReactNode; actions?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={clsx('panel', className)}>
      {title && <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2"><h2 className="panel-title">{title}</h2>{actions}</div>}
      {children}
    </section>
  )
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return <div className="grid gap-5 py-2" role="status"><span className="sr-only">{label}</span><div className="skeleton h-10 w-2/5" /><div className="grid gap-5 md:grid-cols-[2fr_1fr]"><div className="skeleton h-56" /><div className="skeleton h-56" /></div><div className="skeleton h-32" /></div>
}

export function ErrorNotice({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return <div className="notice flex flex-wrap items-center justify-between gap-4" role="alert"><span>{error.message}</span>{onRetry && <Button small onClick={onRetry}>Try again</Button>}</div>
}

/** Loading, error and content states of one query. `lines` gives a small skeleton for use inside a card. */
export function QueryState<T>({ query, lines, page, children }: { query: UseQueryResult<T>; lines?: number; /** The heading to show when the query is the whole page and fails. */ page?: string; children: (data: T) => ReactNode }) {
  if (query.isPending) return lines ? <div className="grid gap-3" role="status"><span className="sr-only">Loading</span>{Array.from({ length: lines }, (_, i) => <div key={i} className="skeleton h-9" />)}</div> : <Loading />
  if (query.isError && page) return <><PageHeader title={page} /><ErrorNotice error={query.error} onRetry={() => query.refetch()} /></>
  if (query.isError) return <ErrorNotice error={query.error} onRetry={() => query.refetch()} />
  return children(query.data)
}

export function Empty({ icon: Icon = Sparkles, title, children }: { icon?: LucideIcon; title: string; children?: ReactNode }) {
  return <div className="empty"><Icon size={30} aria-hidden /><strong>{title}</strong>{children}</div>
}

export function Meter({ percent, label }: { percent: number; label: string }) {
  return <div className="meter" role="meter" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>{percent > 0 && <div style={{ width: `${percent}%` }} />}</div>
}

/** A share as a ring, with whatever belongs in its middle. */
export function Ring({ share, size = 44, width = 5, color = 'var(--c, var(--brand))', label, children }: { share: number; size?: number; width?: number; color?: string; label?: string; children?: ReactNode }) {
  const r = (size - width) / 2, round = 2 * Math.PI * r
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} role={label ? 'img' : undefined} aria-label={label}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={width} />{share > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={`${Math.min(1, share) * round} ${round}`} style={{ transition: 'stroke-dasharray .7s var(--ease)' }} />}</svg>
      <span className="relative text-center leading-tight">{children}</span>
    </span>
  )
}

/** One of a few, for switching what the page shows. */
export function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, ReactNode])[]; onChange: (value: T) => void }) {
  return <div className="segments" role="group" aria-label={label}>{options.map(([id, text]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>)}</div>
}
export const ExamSwitch = ({ exam, onChange }: { exam: 'jee' | 'neet'; onChange: (e: 'jee' | 'neet') => void }) => <Segments label="Exam" value={exam} options={[['jee', 'JEE'], ['neet', 'NEET']]} onChange={onChange} />

const ICONS: Record<SubjectId, LucideIcon> = { physics: Atom, chemistry: FlaskConical, mathematics: Pi, biology: Dna }
/** The sign of a subject, the same everywhere. */
export function SubjectMark({ subject, size = '' }: { subject: SubjectId; size?: 'small' | 'large' | '' }) {
  const Icon = ICONS[subject]
  return <span className={clsx('mark', subject, size)} title={SUBJECT_NAMES[subject]}><Icon size={size === 'large' ? 30 : size === 'small' ? 19 : 23} aria-hidden /></span>
}

/** Asks before something that cannot be undone. Uses the browser's own dialog, which keeps the focus inside. */
export function Confirm({ open, title, action, busy, primary, onYes, onNo, children }: { open: boolean; title: string; action: string; busy?: boolean; /** Final, but nothing is lost. */ primary?: boolean; onYes: () => void; onNo: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = box.current; if (!d) return; if (open && !d.open) d.showModal(); else if (!open && d.open) d.close() }, [open])
  return <dialog ref={box} className="box" aria-label={title} onCancel={(e) => { e.preventDefault(); onNo() }}><h2 className="panel-title !text-xl">{title}</h2><div className="soft mt-2">{children}</div><div className="mt-6 flex flex-wrap justify-end gap-3"><Button onClick={onNo}>Cancel</Button><Button variant={primary ? 'primary' : 'danger'} busy={busy} onClick={onYes}>{action}</Button></div></dialog>
}

/** A small button for something that needs a second thought: it opens the question by itself. */
export function Sure({ text, title, action, work, children }: { text: ReactNode; title: string; action: string; work: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <><Button small onClick={() => setOpen(true)}>{text}</Button><Confirm open={open} title={title} action={action} onYes={() => { setOpen(false); work() }} onNo={() => setOpen(false)}>{children}</Confirm></>
}

/** A tile in the style of the periodic table: a symbol with an optional small number. */
export function Element({ symbol, number, className }: { symbol: string; number?: number; className?: string }) {
  return <span className={clsx('element', number !== undefined && 'has-number', className)} aria-hidden>{number !== undefined && <small>{number}</small>}{symbol}</span>
}

/** "First Steps" -> "Fs", the way element symbols are formed. */
export const symbolOf = (name: string) => {
  const [first, second] = name.split(/[\s-]+/)
  return first[0].toUpperCase() + (second ? second[0] : first[1]).toLowerCase()
}
