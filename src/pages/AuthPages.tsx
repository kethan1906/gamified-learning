import type { ReactNode } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router-dom'
import PublicHeader from '../components/layout/PublicHeader'
import { Button } from '../components/ui'
import TextField from '../components/ui/TextField'
import { useSignIn } from '../hooks/useMe'
import { api } from '../lib/api'
import { loginSchema, registerSchema } from '../lib/schemas'

function AuthShell({ title, error, footer, children }: { title: string; error: Error | null; footer: ReactNode; children: ReactNode }) {
  return (
    <>
      <PublicHeader />
      <main className="shell py-10">
        <div className="panel mx-auto max-w-md">
          <h1 className="page-title mb-4">{title}</h1>
          {error && <p className="notice mb-4" role="alert">{error.message}</p>}
          {children}
          <p className="rule mt-6 pt-4">{footer}</p>
        </div>
      </main>
    </>
  )
}

export function LoginPage() {
  const { state } = useLocation()
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(loginSchema) })
  const signIn = useSignIn(api.login)
  return (
    <AuthShell title="Sign in" error={signIn.error} footer={<>New here? <Link className="link" to="/register" state={state}>Create an account</Link></>}>
      <form noValidate className="grid gap-4" onSubmit={handleSubmit((values) => signIn.mutate(values))}>
        <TextField label="Email" type="email" autoComplete="email" field={register('email')} error={errors.email?.message} />
        <TextField label="Password" type="password" autoComplete="current-password" field={register('password')} error={errors.password?.message} />
        <Button type="submit" variant="primary" busy={signIn.isPending}>Sign in</Button>
      </form>
    </AuthShell>
  )
}

export function RegisterPage() {
  const { state } = useLocation()
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(registerSchema), defaultValues: { exam: 'jee', role: 'student' } })
  const signUp = useSignIn(api.register)
  return (
    <AuthShell title="Create account" error={signUp.error} footer={<>Already registered? <Link className="link" to="/login" state={state}>Sign in</Link></>}>
      <form noValidate className="grid gap-4" onSubmit={handleSubmit(({ name, email, password, exam, role }) => signUp.mutate({ name, email, password, exam, role }))}>
        <TextField label="Name" autoComplete="nickname" hint="Shown on the leaderboard" field={register('name')} error={errors.name?.message} />
        <TextField label="Email" type="email" autoComplete="email" field={register('email')} error={errors.email?.message} />
        <TextField label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" field={register('password')} error={errors.password?.message} />
        <TextField label="Repeat password" type="password" autoComplete="new-password" field={register('confirm')} error={errors.confirm?.message} />
        <fieldset className="flex flex-wrap gap-x-5 gap-y-2"><legend className="mb-1 font-bold">Preparing for</legend>{(['jee', 'neet'] as const).map((e) => <label key={e} className="flex items-center gap-2"><input type="radio" value={e} className="accent-black" {...register('exam')} />{e.toUpperCase()}</label>)}</fieldset>
        <fieldset className="flex flex-wrap gap-x-5 gap-y-2"><legend className="mb-1 font-bold">I am a</legend>{(['student', 'teacher'] as const).map((r) => <label key={r} className="flex items-center gap-2"><input type="radio" value={r} className="accent-black" {...register('role')} />{r === 'student' ? 'Student' : 'Teacher: I want to run classes'}</label>)}</fieldset>
        <Button type="submit" variant="primary" busy={signUp.isPending}>Create account</Button>
      </form>
    </AuthShell>
  )
}
