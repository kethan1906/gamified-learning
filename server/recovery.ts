/** Forgotten passwords by email, and signing in with Google. Each part is off until its settings exist, and the site then says so. */
import { createHash, randomBytes } from 'node:crypto'
import { Router, type Request, type RequestHandler, type Response } from 'express'
import { z } from 'zod'
import type { SignInOptions } from '../shared/types'
import { hashPassword, type Auth, type UserRow } from './auth'
import type { Db } from './db'
import { HttpError, parse } from './http'
import type { Roles } from './roles'

/** A small Google Apps Script in the owner's Gmail (docs/gmail-sender.gs). Render's free plan blocks the usual mail ports, but not HTTPS. */
export interface MailConfig { url: string; secret: string }
export interface GoogleConfig { id: string; secret: string }
interface Options { db: Db; auth: Auth; roles: Pick<Roles, 'settle'>; now: () => Date; mail?: MailConfig; google?: GoogleConfig; /** The address of the site. Never taken from a request, which could be forged. */ site: string; secureCookie: boolean; fetcher?: typeof fetch; signOut: (userId: number) => void; limit: (max: number) => RequestHandler; contact?: string; email: z.ZodType<string>; password: z.ZodType<string> }

const MINUTES = 30, PER_DAY = 5, COOKIE = 'jeeverse_google', WAIT = 10 * 60_000
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex'), random = () => randomBytes(32).toString('base64url')
const claims = z.object({ iss: z.enum(['https://accounts.google.com', 'accounts.google.com']), aud: z.string(), sub: z.string().min(1).max(255), exp: z.number(), nonce: z.string(), email: z.email().transform((e) => e.toLowerCase()), email_verified: z.literal(true), name: z.string().optional() })

class MailRefused extends Error {}
/** What a page of Google, sent in place of the script's answer, means for the person who set it up. */
const whyRefused = (status: number, url: string, page: string) => {
  const title = (page.match(/<title>([^<]{1,80})/i)?.[1] ?? '').replace(/\S+@\S+/g, '(address)').trim(), said = ` (Google said: ${status}${title ? `, ${title}` : ''})`
  if (/script function not found/i.test(page)) return `The deployed version of the mail script has no doPost. Paste the whole file, save, and deploy a new version.${said}`
  if (status === 404) return `There is no mail script at MAIL_SCRIPT_URL. Copy the web app address again.${said}`
  if (/^https:\/\/accounts\.google\.com\//.test(url) || status === 401 || status === 403) return `Google does not let the site call the mail script. Deploy it with "Execute as: Me" and "Who has access: Anyone", not "Only myself" or "Anyone with Google account".${said}`
  if (/authori[sz]ation|permission/i.test(page)) return `The mail script has not been allowed to send emails. Run "allow" once in the script editor and accept.${said}`
  return `The mail script did not give an answer that fits.${said}`
}

export const createRecovery = ({ db, auth, roles, now, mail, google, site, secureCookie, fetcher = fetch, signOut, limit, contact, email, password }: Options) => {
  const router = Router(), callback = `${site}/api/auth/google/callback`
  /** Sign-ins that have left for Google. They live a few minutes; after a restart the student just presses the button again. */
  const waiting = new Map<string, { nonce: string; verifier: string; userId: number | null; until: number }>()
  const cookie = { httpOnly: true, sameSite: 'lax', secure: secureCookie, path: '/api/auth/google' } as const

  /** Asks the mail script. A refusal is a `MailRefused` with the reason in words; it never holds the secret, the address of the script or a student's address. */
  const script = async (body: Record<string, unknown>, wait: number) => {
    const res = await fetcher(mail!.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret: mail!.secret, ...body }), signal: AbortSignal.timeout(wait) }), text = await res.text()
    // Apps Script answers 200 even for its own error pages, so only its word counts.
    let answer: { ok?: boolean; error?: string } | null = null
    try { answer = JSON.parse(text) } catch { /* a page of Google, not our script */ }
    if (answer && typeof answer === 'object' && 'ok' in answer) return answer
    throw new MailRefused(whyRefused(res.status, res.url, text))
  }
  const send = async (to: string, subject: string, text: string) => {
    const answer = await script({ to, subject, text }, 25_000)
    if (!answer.ok) throw new MailRefused(`The mail script refused: ${String(answer.error).replace(/\S+@\S+/g, '(address)').slice(0, 120)}`)
  }

  /** Can emails be sent at all? Asked without sending one and without looking at any account, so the answer may be shown to everybody. */
  let health: { problem: string | null; until: number } | null = null, asking: Promise<string | null> | null = null
  const check = async (): Promise<string | null> => {
    if (!mail) return null
    if (health && Date.now() < health.until) return health.problem
    asking ??= script({ check: true, to: '', subject: '', text: '' }, 15_000)
      // A script from before `check` existed complains about the empty address, which shows that it runs and knows the secret.
      .then((a) => (a.error === 'wrong secret' ? 'The mail script says that the secret is wrong. SECRET in its Script properties and MAIL_SCRIPT_SECRET must be the same text, with at least 24 characters.' : a.error === 'daily limit reached' ? 'Gmail has no emails left for today.' : null))
      .catch((error: Error) => (error instanceof MailRefused ? error.message : 'The mail script did not answer.'))
      .then((problem) => { if (problem && problem !== health?.problem) console.error('Emails cannot be sent:', problem); health = { problem, until: Date.now() + (problem ? 20_000 : 600_000) }; asking = null; return problem })
    return asking
  }

  router.get('/auth/options', (_req, res) => void res.json({ email: Boolean(mail), google: Boolean(google), contact: contact ?? null } satisfies SignInOptions))

  const letter = async (address: string) => {
    const user = await db.get<UserRow>('SELECT * FROM users WHERE email = ? AND disabled = 0', address), at = now()
    if (!user) return
    // One at a time for each account, so that two requests at the same moment send one mail.
    const token = await db.transaction(async () => {
      await db.lock(user.id)
      const recent = await db.all<{ created_at: string }>('SELECT created_at FROM password_resets WHERE user_id = ? AND created_at > ? ORDER BY created_at DESC', user.id, new Date(at.getTime() - 86_400_000).toISOString())
      // Nobody can fill a mailbox, or use up the day's mails, by pressing the button again and again.
      if (recent.length >= PER_DAY || (recent[0] && at.getTime() - Date.parse(recent[0].created_at) < 60_000)) return null
      const token = random()
      await db.run('DELETE FROM password_resets WHERE created_at < ?', new Date(at.getTime() - 86_400_000).toISOString())
      await db.run('UPDATE password_resets SET used = 1 WHERE user_id = ?', user.id)
      await db.run('INSERT INTO password_resets (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)', sha256(token), user.id, new Date(at.getTime() + MINUTES * 60_000).toISOString(), at.toISOString())
      return token
    })
    if (!token) return
    // After the # so that the token never reaches a server log or another site.
    await send(user.email, 'Choose a new JEEVERSE password', `Hello ${user.name},\n\nOpen this link to choose a new password. It works once, for ${MINUTES} minutes:\n\n${site}/reset-password#${token}\n\nDid you not ask for this? Then ignore this email. Your password stays as it is.\n\nJEEVERSE`).catch(async (error: Error) => {
      health = null
      // A link that was certainly not sent must not count as one of the day's tries. After a timeout it may still arrive, so it stays.
      if (error instanceof MailRefused) await db.run('DELETE FROM password_resets WHERE token_hash = ?', sha256(token))
      throw error
    })
  }
  router.post('/auth/forgot', limit(8), async (req, res) => {
    const body = parse(z.object({ email }), req.body)
    if (!mail) throw new HttpError(503, 'Emails are not set up on this site yet. Ask your teacher or the person who runs JEEVERSE for a temporary password.')
    // The same for everybody, whatever address was entered, so it tells nothing about accounts.
    if (await check()) throw new HttpError(503, 'JEEVERSE cannot send emails at the moment. Try again later, or ask your teacher or the person who runs JEEVERSE for a temporary password.')
    // The answer comes first and is always the same, so it does not tell who has an account.
    res.json({ sent: true })
    await letter(body.email).catch((error: Error) => console.error('A password email was not sent:', error.message))
  })
  router.post('/auth/reset', limit(20), async (req, res) => {
    const body = parse(z.object({ token: z.string().min(20).max(100), password }), req.body), hash = sha256(body.token)
    const found = await db.get<{ user_id: number }>('SELECT r.user_id FROM password_resets r JOIN users u ON u.id = r.user_id WHERE r.token_hash = ? AND r.used = 0 AND r.expires_at > ? AND u.disabled = 0', hash, now().toISOString())
    if (!found) throw new HttpError(400, 'This link has expired or was used already. Ask for a new one.')
    await auth.setPassword(found.user_id, await hashPassword(body.password))
    signOut(found.user_id)
    res.sendStatus(204)
  })

  /** Would Google let anybody in? Asks with the real settings but nobody's sign-in. A problem holds no secret. When Google cannot be reached or says something new, sign-in stays open. */
  let trust: { problem: string | null; until: number } | null = null, trying: Promise<string | null> | null = null
  const askGoogle = async (): Promise<string | null> => {
    const page = await fetcher(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: google!.id, redirect_uri: callback, response_type: 'code', scope: 'openid email profile' })}`, { signal: AbortSignal.timeout(6000) })
    // Google names the error at the start of a parameter in the address of its error page.
    const packed = URL.canParse(page.url) && new URL(page.url).pathname.endsWith('/oauth/error') ? new URL(page.url).searchParams.get('authError') : null, error = packed && (Buffer.from(packed, 'base64url').toString('latin1').match(/[a-z]+(?:_[a-z]+)+/)?.[0] ?? 'unknown')
    if (error === 'redirect_uri_mismatch') return `Google does not know the redirect address of this site. In Google Cloud, open the client whose ID is in GOOGLE_CLIENT_ID and add this under "Authorized redirect URIs": ${callback}`
    if (error) return `Google refuses GOOGLE_CLIENT_ID (${error}). Copy the ID of a client of type "Web application" again.`
    // A made-up code: with the right secret Google complains about the code, with a wrong one about the client.
    const answer = await fetcher('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code: 'check', client_id: google!.id, client_secret: google!.secret, redirect_uri: callback, grant_type: 'authorization_code' }).toString(), signal: AbortSignal.timeout(6000) }).then((r) => r.json()) as { error?: string }
    return answer.error === 'invalid_client' ? 'Google refuses GOOGLE_CLIENT_SECRET. It must be the secret of the client in GOOGLE_CLIENT_ID.' : null
  }
  const checkGoogle = async (): Promise<string | null> => {
    if (!google) return null
    if (trust && Date.now() < trust.until) return trust.problem
    trying ??= askGoogle().catch(() => null).then((problem) => { if (problem && problem !== trust?.problem) console.error('Google sign-in cannot work:', problem); trust = { problem, until: Date.now() + (problem ? 20_000 : 3_600_000) }; trying = null; return problem })
    return trying
  }

  router.get('/auth/google', limit(40), async (req, res) => {
    if (!google) return res.redirect('/login')
    // Better our own words than an error page of Google with no way back.
    if (await checkGoogle()) return res.redirect(`${req.query.connect ? '/settings' : '/login'}?google=setup`)
    const state = random(), nonce = random(), verifier = random(), user = req.query.connect ? await auth.findUser(req) : undefined
    if (req.query.connect && !user) return res.redirect('/login')
    for (const [k, w] of waiting) if (w.until < Date.now() || waiting.size > 5000) waiting.delete(k)
    waiting.set(state, { nonce, verifier, userId: user?.id ?? null, until: Date.now() + WAIT })
    res.cookie(COOKIE, state, { ...cookie, maxAge: WAIT })
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: google.id, redirect_uri: callback, response_type: 'code', scope: 'openid email profile', state, nonce, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', prompt: 'select_account' })}`)
  })

  /** Who is this, according to Google? The token comes straight from Google over HTTPS, so its claims can be trusted once they fit this request. */
  const identify = async (code: string, w: { nonce: string; verifier: string }) => {
    const answer = await fetcher('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: google!.id, client_secret: google!.secret, redirect_uri: callback, grant_type: 'authorization_code', code_verifier: w.verifier }).toString(), signal: AbortSignal.timeout(15_000) })
    if (!answer.ok) throw new Error(`Google answered ${answer.status} ${String((await answer.json().catch(() => null) as { error?: unknown } | null)?.error ?? '').slice(0, 40)}`.trim())
    const { id_token } = await answer.json() as { id_token?: string }, c = claims.parse(JSON.parse(Buffer.from(String(id_token).split('.')[1] ?? '', 'base64url').toString()))
    if (c.aud !== google!.id || c.nonce !== w.nonce || c.exp * 1000 < Date.now()) throw new Error('The answer from Google does not belong to this sign-in')
    return c
  }
  const enter = async (req: Request, res: Response): Promise<string> => {
    const state = String(req.query.state ?? ''), mine = req.headers.cookie?.split('; ').find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1), w = waiting.get(state)
    res.clearCookie(COOKIE, cookie); waiting.delete(state)
    if (req.query.error) {
      const cancelled = req.query.error === 'access_denied'
      if (!cancelled) console.error('Google sign-in failed:', String(req.query.error).replace(/[^\w-]/g, '').slice(0, 40))
      return `${w?.userId ? '/settings' : '/login'}?google=${cancelled ? 'cancelled' : 'failed'}`
    }
    if (!google || !w || mine !== state || w.until < Date.now()) return '/login?google=again'
    const c = await identify(String(req.query.code ?? ''), w), owner = await db.get<UserRow>('SELECT * FROM users WHERE google_sub = ?', c.sub)
    if (w.userId) {
      if (owner && owner.id !== w.userId) return '/settings?google=taken'
      await db.run('UPDATE users SET google_sub = ? WHERE id = ?', c.sub, w.userId)
      // The same address at Google proves the one of the account.
      if (await db.run('UPDATE users SET email_verified = 1 WHERE id = ? AND email = ? AND email_verified = 0', w.userId, c.email)) await roles.settle(w.userId)
      return '/settings?google=connected'
    }
    let id = owner?.id
    if (!owner) {
      const same = await db.get<UserRow>('SELECT * FROM users WHERE email = ?', c.email)
      // Anybody could have signed up with this address before its owner did. Only an address that was proven is joined by itself.
      if (same && !same.email_verified) return '/login?google=exists'
      if (same) { await db.run('UPDATE users SET google_sub = ? WHERE id = ?', c.sub, same.id); id = same.id }
      else { id = await auth.register((c.name ?? '').trim().slice(0, 40).padEnd(2, '.') || 'Student', c.email, null); await db.run('UPDATE users SET google_sub = ?, email_verified = 1 WHERE id = ?', c.sub, id) }
    }
    if ((await db.get<UserRow>('SELECT * FROM users WHERE id = ?', id!))!.disabled) return '/login?google=suspended'
    await auth.startSession(res, id!)
    return '/home'
  }
  router.get('/auth/google/callback', limit(40), async (req, res) => {
    const to = await enter(req, res).catch((error: Error) => { console.error('Google sign-in failed:', error.message.slice(0, 200)); return '/login?google=failed' })
    res.redirect(to)
  })
  return Object.assign(router, {
    /** For the admin page: the address that has to be entered at Google, and a mail that shows whether the settings work. */
    callback, check, checkGoogle,
    /** For invitations. False when it could not be sent; the invitation itself still counts. */
    async mail(to: string, subject: string, text: string) { return Boolean(mail) && !(await check()) && send(to, subject, text).then(() => true, (error: Error) => { console.error('An email was not sent:', error.message); return false }) },
    async test(to: string) {
      if (!mail) throw new HttpError(409, 'Set MAIL_SCRIPT_URL and MAIL_SCRIPT_SECRET on the server first.')
      health = null
      await send(to, 'JEEVERSE can send emails', 'This is a test from the admin page of JEEVERSE. Links for forgotten passwords will arrive the same way.').catch((error: Error) => { throw new HttpError(502, `The mail was not sent. ${error.name === 'TimeoutError' ? 'The mail script did not answer in time.' : error.message}`) })
    },
  })
}
