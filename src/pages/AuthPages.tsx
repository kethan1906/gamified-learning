import { useState, type ReactNode } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { MailCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import PublicHeader from '../components/layout/PublicHeader'
import { Button, useTitle } from '../components/ui'
import TextField from '../components/ui/TextField'
import { useSignIn } from '../hooks/useMe'
import { api } from '../lib/api'
import { emailSchema, loginSchema, registerSchema, resetSchema } from '../lib/schemas'
import { cover } from '../topic/covers'

const KEEPS = ['Your XP, level and badges, on every device', 'Questions you missed, brought back on the right day', 'Live matches, classrooms and the weekly cup']

function AuthShell({ title, intro, error, footer, children }: { title: string; intro: string; error: Error | null; footer: ReactNode; children: ReactNode }) {
  useTitle(title)
  return (
    <>
      <PublicHeader />
      <main className="shell py-8 md:py-12">
        <div className="mx-auto grid max-w-[980px] overflow-hidden rounded-[var(--r-xl)] border border-[var(--hair)] bg-[var(--surface)] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="p-6 sm:p-10">
            <h1 className="page-title">{title}</h1><p className="soft mb-6 mt-1.5">{intro}</p>
            {error && <p className="notice mb-4" role="alert">{error.message}</p>}
            {children}
            <p className="mt-6">{footer}</p>
          </div>
          <aside className="physics hidden content-between gap-6 overflow-hidden bg-[var(--deep)] px-10 pb-10 text-white md:grid">
            <img src={cover('mirror')} alt="" className="-mx-10 w-[calc(100%+80px)] max-w-none" />
            <div className="grid gap-4"><h2 className="text-[24px] font-extrabold">An account keeps your progress</h2>
            <ul className="grid gap-2.5">{KEEPS.map((k) => <li key={k} className="rounded-xl bg-white/10 px-4 py-2.5">{k}</li>)}</ul></div>
          </aside>
        </div>
      </main>
    </>
  )
}

/** What went wrong at Google, in words. */
const GOOGLE_NOTES: Record<string, string> = {
  exists: 'This email already has a JEEVERSE account. Sign in with your password, then connect Google in Settings. If you forgot the password, choose a new one below.',
  setup: 'Google sign-in is not ready on this site yet. Use your email and password for now.',
  cancelled: 'You left Google before signing in, so nothing was changed.',
  again: 'That took too long. Press the Google button again.', failed: 'Google sign-in did not work this time. Try again, or use your email.', suspended: 'This account has been suspended. Ask the person who runs JEEVERSE.',
}
const GoogleSign = () => <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.200 36 24 36c-6.600 0-12-5.400-12-12s5.400-12 12-12c3.100 0 5.800 1.200 7.900 3.100l5.700-5.700C34 6.100 29.300 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.300-.100-2.400-.400-3.500z" /><path fill="#FF3D00" d="M6.300 14.700l6.600 4.800C14.700 15.100 19 12 24 12c3.100 0 5.800 1.200 7.900 3.100l5.700-5.700C34 6.100 29.300 4 24 4 16.300 4 9.700 8.300 6.300 14.700z" /><path fill="#4CAF50" d="M24 44c5.200 0 9.900-2 13.400-5.200l-6.200-5.200C29.200 35.100 26.700 36 24 36c-5.200 0-9.600-3.300-11.300-8l-6.500 5C9.500 39.600 16.200 44 24 44z" /><path fill="#1976D2" d="M43.600 20.500H42V20H24v8h11.300c-.800 2.200-2.200 4.200-4.100 5.600l6.200 5.200C37 39.200 44 34 44 24c0-1.300-.100-2.400-.400-3.500z" /></svg>
export const useSignInOptions = () => useQuery({ queryKey: ['me', 'options'], queryFn: api.signInOptions, staleTime: Infinity }).data
/** Only shown when the server has the keys for it. A plain link, because the way leads over Google's own page. */
export const GoogleButton = ({ to = '/api/auth/google', children = 'Continue with Google' }: { to?: string; children?: ReactNode }) => (useSignInOptions()?.google ? <a href={to} className="btn">{<GoogleSign />}{children}</a> : null)
const Or = () => (useSignInOptions()?.google ? <div className="my-5 grid gap-5"><GoogleButton /><p className="hint flex items-center gap-3 before:h-px before:flex-1 before:bg-[var(--hair)] after:h-px after:flex-1 after:bg-[var(--hair)]">or with your email</p></div> : null)

export function LoginPage() {
  const [params] = useSearchParams(), note = GOOGLE_NOTES[params.get('google') ?? '']
  const { state } = useLocation(), { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(loginSchema) }), signIn = useSignIn(api.login)
  return (
    <AuthShell title="Sign in" intro="Welcome back. Carry on where you stopped." error={signIn.error} footer={<>New here? <Link className="link" to="/register" state={state}>Create an account</Link></>}>
      {note && !signIn.error && <p className="notice mb-4" role="alert">{note}</p>}
      <Or />
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => signIn.mutate(values))}>
        <TextField label="Email" type="email" autoComplete="email" field={register('email')} error={errors.email?.message} />
        <TextField label="Password" type="password" autoComplete="current-password" field={register('password')} error={errors.password?.message} />
        <Link className="link justify-self-start text-[15px]" to="/forgot-password">Forgot password?</Link>
        <Button type="submit" variant="primary" className="mt-1" busy={signIn.isPending}>Sign in</Button>
      </form>
    </AuthShell>
  )
}

export function RegisterPage() {
  const { state } = useLocation(), { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(registerSchema), defaultValues: { exam: 'jee', role: 'student' } }), signUp = useSignIn(api.register)
  return (
    <AuthShell title="Create account" intro="It is free. From then on, everything you solve is kept and earns XP." error={signUp.error} footer={<>Already registered? <Link className="link" to="/login" state={state}>Sign in</Link></>}>
      <Or />
      <form noValidate className="grid gap-4" onSubmit={handleSubmit(({ name, email, password, exam, role }) => signUp.mutate({ name, email, password, exam, role }))}>
        <TextField label="Name" autoComplete="nickname" hint="Shown on the leaderboard" field={register('name')} error={errors.name?.message} />
        <TextField label="Email" type="email" autoComplete="email" field={register('email')} error={errors.email?.message} />
        <TextField label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" field={register('password')} error={errors.password?.message} />
        <TextField label="Repeat password" type="password" autoComplete="new-password" field={register('confirm')} error={errors.confirm?.message} />
        <fieldset className="grid grid-cols-2 gap-2.5"><legend className="mb-1.5 text-[15px] font-semibold">Preparing for</legend>{(['jee', 'neet'] as const).map((e) => <label key={e} className="choice"><input type="radio" value={e} {...register('exam')} />{e.toUpperCase()}</label>)}</fieldset>
        <fieldset className="grid grid-cols-2 gap-2.5"><legend className="mb-1.5 text-[15px] font-semibold">I am a</legend>{(['student', 'teacher'] as const).map((r) => <label key={r} className="choice"><input type="radio" value={r} {...register('role')} />{r === 'student' ? 'Student' : 'Teacher'}</label>)}</fieldset>
        <Button type="submit" variant="primary" className="mt-1" busy={signUp.isPending}>Create account</Button>
        <p className="hint">See <Link className="link" to="/privacy">what is stored about you</Link> and how to delete it. If you are under 18, ask a parent or guardian first.</p>
      </form>
    </AuthShell>
  )
}

const Back = () => <Link className="link" to="/login">Back to sign in</Link>
export function ForgotPage() {
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(emailSchema) }), ask = useMutation({ mutationFn: api.forgotPassword }), options = useSignInOptions()
  if (ask.isSuccess) return <AuthShell title="Check your email" intro="" error={null} footer={<Back />}><div className="grid justify-items-start gap-4"><span className="mark large mixed"><MailCheck size={28} aria-hidden /></span><p>If <strong>{ask.variables.email}</strong> has an account, a link to choose a new password is on its way. It works for 30 minutes.</p><p className="soft">Nothing after a few minutes? Look in the spam folder, and check the address for a typing mistake.</p><Button onClick={() => ask.reset()}>Use another address</Button></div></AuthShell>
  return (
    <AuthShell title="Forgot password" intro="Enter the email of your account. We send you a link to choose a new password." error={ask.error} footer={<Back />}>
      {options && !options.email && !ask.error && <p className="notice mb-4">Emails are not set up on this site yet. Ask your teacher or the person who runs JEEVERSE for a temporary password.</p>}
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => ask.mutate(values))}>
        <TextField label="Email" type="email" autoComplete="email" field={register('email')} error={errors.email?.message} />
        <Button type="submit" variant="primary" busy={ask.isPending} disabled={options && !options.email}>Send me a link</Button>
      </form>
    </AuthShell>
  )
}

export function ResetPage() {
  // The token stays in this page only: it leaves the address bar and the history at once.
  const [token] = useState(() => { const t = location.hash.slice(1); if (t) history.replaceState(history.state, '', location.pathname); return t }), navigate = useNavigate()
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(resetSchema) }), save = useMutation({ mutationFn: api.choosePassword, onSuccess: () => { toast.success('Password changed. Sign in with the new one.'); navigate('/login', { replace: true }) } })
  if (!token) return <AuthShell title="This link is not complete" intro="Open it again from the email, or ask for a new one." error={null} footer={<Back />}><Link to="/forgot-password" className="btn btn-primary">Ask for a new link</Link></AuthShell>
  return (
    <AuthShell title="Choose a new password" intro="Every device is signed out afterwards, so nobody else stays in your account." error={save.error} footer={save.error ? <Link className="link" to="/forgot-password">Ask for a new link</Link> : <Back />}>
      <form noValidate className="grid gap-4" onSubmit={handleSubmit(({ next }) => save.mutate({ token, password: next }))}>
        <TextField label="New password" type="password" autoComplete="new-password" hint="At least 8 characters" field={register('next')} error={errors.next?.message} />
        <TextField label="Repeat new password" type="password" autoComplete="new-password" field={register('confirm')} error={errors.confirm?.message} />
        <Button type="submit" variant="primary" busy={save.isPending}>Save password</Button>
      </form>
    </AuthShell>
  )
}
