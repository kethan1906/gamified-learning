import { useId, type InputHTMLAttributes } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string; field: UseFormRegisterReturn }

/** A labelled input bound to react-hook-form, with its error announced to screen readers. */
export default function TextField({ label, hint, error, field, ...input }: Props) {
  const id = useId()
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="font-bold">{label}</label>
      <input id={id} className="input" aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${id}-note` : undefined} {...input} {...field} />
      {(error || hint) && <span id={`${id}-note`} role={error ? 'alert' : undefined} className={error ? 'text-sm font-bold text-[var(--bad)]' : 'hint'}>{error ?? hint}</span>}
    </div>
  )
}
