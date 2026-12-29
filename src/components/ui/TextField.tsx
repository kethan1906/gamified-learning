import { useId, useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import type { UseFormRegisterReturn } from 'react-hook-form'

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string; field: UseFormRegisterReturn }

/** A labelled input bound to react-hook-form, with its error announced to screen readers. A password can be shown. */
export default function TextField({ label, hint, error, field, type, ...input }: Props) {
  const id = useId(), [shown, setShown] = useState(false), secret = type === 'password'
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-[15px] font-semibold">{label}</label>
      <div className="relative"><input id={id} type={secret && shown ? 'text' : type} className={secret ? 'input !pr-12' : 'input'} aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${id}-note` : undefined} {...input} {...field} />
        {secret && <button type="button" className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center text-[var(--ink-soft)]" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}</button>}</div>
      {(error || hint) && <span id={`${id}-note`} role={error ? 'alert' : undefined} className={error ? 'text-[14.5px] font-semibold text-[var(--bad)]' : 'hint'}>{error ?? hint}</span>}
    </div>
  )
}
