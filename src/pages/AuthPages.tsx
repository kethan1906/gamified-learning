import type { ReactNode } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router-dom'
import PublicHeader from '../components/layout/PublicHeader'
import { Button, useTitle } from '../components/ui'
import TextField from '../components/ui/TextField'
import { useSignIn } from '../hooks/useMe'
import { api } from '../lib/api'
import { loginSchema, registerSchema } from '../lib/schemas'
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

export function LoginPage() {
  const { state } = useLocation(), { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(loginSchema) }), signIn = useSignIn(api.login)
  return (
    <AuthShell title="Sign in" intro="Welcome back. Carry on where you stopped." error={signIn.error} footer={<>New here? <Link className="link" to="/register" state={state}>Create an account</Link></>}>
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => signIn.mutate(values))}>
        <TextField label="Email" type="email" autoComplete="email" field={register('email')} error={errors.email?.message} />
        <TextField label="Password" type="password" autoComplete="current-password" field={register('password')} error={errors.password?.message} />
        <Button type="submit" variant="primary" className="mt-1" busy={signIn.isPending}>Sign in</Button>
      </form>
    </AuthShell>
  )
}

export function RegisterPage() {
  const { state } = useLocation(), { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(registerSchema), defaultValues: { exam: 'jee', role: 'student' } }), signUp = useSignIn(api.register)
  return (
    <AuthShell title="Create account" intro="It is free. From then on, everything you solve is kept and earns XP." error={signUp.error} footer={<>Already registered? <Link className="link" to="/login" state={state}>Sign in</Link></>}>
      <form noValidate className="grid gap-4" onSubmit={handleSubmit(({ name, email, password, exam, role }) => signUp.mutate({ name, email, password, exam, role }))}>
        <TextField label="Name" autoComplete="nickname" hint="Shown on the leaderboard" field={register('name')} error={errors.name?.message} />
        <TextField label="Email" type="email" autoComplete="email" field={register('email')} error={errors.email?.message} />
        <TextField label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" field={register('password')} error={errors.password?.message} />
        <TextField label="Repeat password" type="password" autoComplete="new-password" field={register('confirm')} error={errors.confirm?.message} />
        <fieldset className="grid grid-cols-2 gap-2.5"><legend className="mb-1.5 text-[15px] font-semibold">Preparing for</legend>{(['jee', 'neet'] as const).map((e) => <label key={e} className="choice"><input type="radio" value={e} {...register('exam')} />{e.toUpperCase()}</label>)}</fieldset>
        <fieldset className="grid grid-cols-2 gap-2.5"><legend className="mb-1.5 text-[15px] font-semibold">I am a</legend>{(['student', 'teacher'] as const).map((r) => <label key={r} className="choice"><input type="radio" value={r} {...register('role')} />{r === 'student' ? 'Student' : 'Teacher'}</label>)}</fieldset>
        <Button type="submit" variant="primary" className="mt-1" busy={signUp.isPending}>Create account</Button>
      </form>
    </AuthShell>
  )
}
