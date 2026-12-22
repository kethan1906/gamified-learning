/** Shared building blocks of the comic-panel design system. */
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import clsx from 'clsx'
import { Atom, Dna, FlaskConical, Sigma, Stethoscope, type LucideIcon } from 'lucide-react'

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

const ICONS: Record<string, LucideIcon> = { physics: Atom, chemistry: FlaskConical, biology: Dna, mathematics: Sigma, neet: Stethoscope }
export function SubjectBanner({ id, name }: { id: string; name: string }) {
  const Icon = ICONS[id]
  return <div className={clsx('banner', id)}>{Icon && <Icon size={26} aria-hidden />}{name}</div>
}
