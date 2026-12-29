/** Shared building blocks of the quiz side of JEEVERSE. */
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import clsx from 'clsx'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean; variant?: 'primary' | 'danger'; small?: boolean }
export function Button({ busy, variant, small, className, disabled, type = 'button', ...props }: ButtonProps) {
  return <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={clsx('btn', variant && `btn-${variant}`, small && 'btn-small', className)} {...props} />
}

export function PageHeader({ title, intro, children }: { title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0"><h1 className="page-title">{title}</h1>{intro && <p className="soft mt-1 max-w-[62ch]">{intro}</p>}</div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  )
}

export function Panel({ title, actions, className, children }: { title?: ReactNode; actions?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={clsx('panel', className)}>
      {title && <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="panel-title">{title}</h2>{actions}</div>}
      {children}
    </section>
  )
}

export function Loading({ label = 'Loading...' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-3 py-14 font-bold" role="status"><span className="spinner" aria-hidden />{label}</div>
}

export function ErrorNotice({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return <div className="notice flex flex-wrap items-center gap-4" role="alert"><span>{error.message}</span>{onRetry && <Button small onClick={onRetry}>Try again</Button>}</div>
}

/** Loading, error and content states of one query. */
export function QueryState<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.isPending) return <Loading />
  if (query.isError) return <ErrorNotice error={query.error} onRetry={() => query.refetch()} />
  return children(query.data)
}

export function Meter({ percent, label }: { percent: number; label: string }) {
  return <div className="meter" role="meter" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>{percent > 0 && <div style={{ width: `${percent}%` }} />}</div>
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

const SYMBOLS: Record<string, string> = { physics: 'Ph', chemistry: 'Ch', biology: 'Bi', mathematics: 'Ma', neet: 'Ne' }
/** `count` is the number of chapters or papers, shown where an element has its atomic number. */
export function SubjectBanner({ id, name, count }: { id: string; name: string; count?: number }) {
  return <div className="subject-banner"><Element symbol={SYMBOLS[id] ?? symbolOf(name)} number={count} className={id} />{name}</div>
}
