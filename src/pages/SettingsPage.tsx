import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import * as Switch from '@radix-ui/react-switch'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { DAILY_GOALS } from '../../shared/progression'
import { Button, Confirm, ExamSwitch, PageHeader, Panel, Segments } from '../components/ui'
import TextField from '../components/ui/TextField'
import { useInstall } from '../hooks/useInstall'
import { isAdmin, useMe, useSignedOut } from '../hooks/useMe'
import { clearSave } from '../jeeverse/core/save'
import { api } from '../lib/api'
import { useTheme } from '../lib/theme'
import { nameSchema, passwordSchema } from '../lib/schemas'
import { GoogleButton, useSignInOptions } from './AuthPages'

const NOTES: Record<string, [ok: boolean, text: string]> = { connected: [true, 'Google is connected'], taken: [false, 'That Google account belongs to another JEEVERSE account.'], setup: [false, 'Google sign-in is not ready on this site yet.'], cancelled: [false, 'You left Google before it was connected, so nothing was changed.'], failed: [false, 'Google could not be connected this time. Try again.'] }
const showError = (error: Error) => toast.error(error.message)

function SwitchRow({ id, label, hint, checked, disabled, onChange }: { id: string; label: string; hint: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id}><strong>{label}</strong><span className="hint block">{hint}</span></label>
      <Switch.Root id={id} className="switch" checked={checked} disabled={disabled} onCheckedChange={onChange}><Switch.Thumb className="switch-thumb" /></Switch.Root>
    </div>
  )
}

/** Asks for the password, or for the email of an account that has none. */
function DeleteAccount() {
  const { user } = useMe(), signedOut = useSignedOut(), [open, setOpen] = useState(false), [proof, setProof] = useState('')
  const remove = useMutation({ mutationFn: () => api.deleteAccount(user.hasPassword ? { password: proof } : { email: proof }), onSuccess: () => { clearSave(); toast.success('Your account is deleted'); signedOut() } })
  if (isAdmin(user)) return null
  return (
    <Panel title="Delete your account">
      <p className="mb-4">Removes your account and everything in it for good.{user.role === 'teacher' && ' The classrooms you made are deleted for your students too.'} What is stored is on the <Link className="link" to="/privacy">privacy page</Link>.</p>
      {open ? <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); remove.mutate() }}>
        {remove.isError && <p className="notice" role="alert">{remove.error.message}</p>}
        <label className="grid gap-1.5"><span className="font-semibold">{user.hasPassword ? 'Your password' : `Type ${user.email}`}</span><input className="input" type={user.hasPassword ? 'password' : 'email'} autoComplete={user.hasPassword ? 'current-password' : 'off'} autoFocus value={proof} onChange={(e) => setProof(e.target.value)} /></label>
        <div className="flex flex-wrap gap-3"><Button type="submit" variant="danger" busy={remove.isPending} disabled={!proof}>Delete my account for good</Button><Button onClick={() => { setOpen(false); setProof(''); remove.reset() }}>Keep it</Button></div>
      </form> : <Button variant="danger" onClick={() => setOpen(true)}>Delete my account</Button>}
    </Panel>
  )
}

function InstallPanel() {
  const { standalone, ios, install } = useInstall()
  if (standalone) return null
  return <Panel title="Install the app"><p className="soft mb-4">JEEVERSE then opens from your home screen, without the browser bars.</p>{install ? <Button variant="primary" onClick={() => void install()}>Install JEEVERSE</Button> : <p>{ios ? 'In Safari, tap Share, then Add to Home Screen.' : 'Open the menu of Chrome or Edge and choose Install app or Add to home screen. If it is not there, the app is already installed or this browser cannot do it.'}</p>}</Panel>
}

export default function SettingsPage() {
  const { user } = useMe()
  const client = useQueryClient(), { mode, setMode } = useTheme()
  const options = useSignInOptions(), [params, setParams] = useSearchParams(), google = NOTES[params.get('google') ?? '']
  useEffect(() => { if (google) { toast[google[0] ? 'success' : 'error'](google[1], { id: 'google' }); setParams({}, { replace: true }) } }, [google, setParams])
  const [confirming, setConfirming] = useState(false)

  const update = useMutation({
    mutationFn: api.updateMe, onError: showError,
    onSuccess: (me) => { client.setQueryData(['me'], me); client.invalidateQueries({ queryKey: ['leaderboard'] }); client.invalidateQueries({ queryKey: ['dashboard'] }); toast.success('Saved') },
  })
  const nameForm = useForm({ resolver: zodResolver(nameSchema), defaultValues: { name: user.name } })
  const passwordForm = useForm({ resolver: zodResolver(passwordSchema), defaultValues: { current: '', next: '', confirm: '' } })
  const changePassword = useMutation({ mutationFn: api.changePassword, onError: showError, onSuccess: () => { passwordForm.reset(); toast.success('Password changed. Other devices were signed out.') } })
  const reset = useMutation({ mutationFn: api.resetProgress, onError: showError, onSuccess: () => { clearSave(); client.invalidateQueries(); setConfirming(false); toast.success('Progress cleared') } })

  return (
    <>
      <PageHeader title="Settings" intro={`Signed in as ${user.email}`} />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="grid gap-6">
        <Panel title="Profile">
          <form noValidate className="grid gap-4" onSubmit={nameForm.handleSubmit((values) => update.mutate(values))}>
            <TextField label="Name" field={nameForm.register('name')} error={nameForm.formState.errors.name?.message} />
            <Button type="submit" variant="primary" className="justify-self-start" busy={update.isPending}>Save name</Button>
          </form>
          <div className="rule mt-6 grid gap-5 pt-5">
            <div className="grid gap-2"><strong>Exam</strong><div><ExamSwitch exam={user.exam} onChange={(exam) => update.mutate({ exam })} /></div></div>
            <div className="grid gap-2"><strong>Class</strong><div className="flex gap-2" role="group" aria-label="Class">{([11, 12] as const).map((n) => <button key={n} type="button" className="toggle" aria-pressed={user.classLevel === n} onClick={() => update.mutate({ classLevel: user.classLevel === n ? null : n })}>Class {n}</button>)}</div></div>
            <div className="grid gap-2"><strong>Daily goal</strong><div className="flex flex-wrap gap-2" role="group" aria-label="Daily goal">{DAILY_GOALS.map((g) => <button key={g} type="button" className="toggle" aria-pressed={user.dailyGoal === g} onClick={() => update.mutate({ dailyGoal: g })}>{g} XP</button>)}</div></div>
            <SwitchRow id="board" label="Show me on the leaderboard" hint="Other learners see your name, level and XP." checked={user.onLeaderboard} disabled={update.isPending} onChange={(onLeaderboard) => update.mutate({ onLeaderboard })} />
          </div>
        </Panel>
        <Panel title="Appearance"><Segments label="Theme" value={mode} options={[['system', 'Like this device'], ['light', 'Light'], ['dark', 'Dark']]} onChange={setMode} /><p className="hint mt-3">Kept on this device. The 3D games always use their own colours.</p></Panel>
        </div>
        <div className="grid gap-6">
        <Panel title="Password">
          {user.hasPassword ? <form noValidate className="grid gap-4" onSubmit={passwordForm.handleSubmit(({ current, next }) => changePassword.mutate({ current, next }))}>
            <TextField label="Current password" type="password" autoComplete="current-password" field={passwordForm.register('current')} error={passwordForm.formState.errors.current?.message} />
            <TextField label="New password" type="password" autoComplete="new-password" hint="At least 8 characters" field={passwordForm.register('next')} error={passwordForm.formState.errors.next?.message} />
            <TextField label="Repeat new password" type="password" autoComplete="new-password" field={passwordForm.register('confirm')} error={passwordForm.formState.errors.confirm?.message} />
            <Button type="submit" className="justify-self-start" busy={changePassword.isPending}>Change password</Button>
          </form> : <p>This account signs in with Google and has no password. <Link className="link" to="/forgot-password">Get a link by email</Link> if you want one too.</p>}
        </Panel>
        {options?.google && <Panel title="Google">{user.google ? <p>Connected. You can sign in with “Continue with Google”.</p> : <><p className="soft mb-4">Connect your Google account and sign in without a password.</p><GoogleButton to="/api/auth/google?connect=1">Connect Google</GoogleButton></>}</Panel>}
        <InstallPanel />
        <Panel title="Start over">
          <p className="mb-4">Clears your XP, coins, badges, streak, mastery, tests, revision list, notifications, and every game score and medal. Your account, friends, match history and break game records stay.</p>
          <Button variant="danger" onClick={() => setConfirming(true)}>Clear my progress</Button>
          <Confirm open={confirming} title="Clear your progress?" action="Clear my progress" busy={reset.isPending} onYes={() => reset.mutate()} onNo={() => setConfirming(false)}><p>Everything you earned is deleted for good. This cannot be undone.</p></Confirm>
        </Panel>
        <DeleteAccount />
        </div>
      </div>
    </>
  )
}
