/** Forgotten passwords and signing in with Google, with a stand-in for the mail script and for Google. */
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createApp } from '../server/app'
import { Db } from '../server/db'
import { freshDatabase } from './database'

const SITE = 'https://jeeverse.test', mails: { to: string; text: string; secret: string }[] = [], GOOGLE = { id: 'client-1', secret: 'shh' }
let db: Db, time: number, person: Record<string, unknown>, mailWorks: boolean, blocked: [number, string] | null, refused: string | null, authorize: string, asked: URLSearchParams
const fetcher = (async (url: string, init: RequestInit) => {
  if (url === 'https://mail.test/exec') { const m = JSON.parse(String(init.body)); if (blocked) return new Response(blocked[1], { status: blocked[0] }); if (m.check) return Response.json({ ok: true }); if (!mailWorks) return new Response('<html>Error</html>'); mails.push(m); return Response.json({ ok: true }) }
  if (String(url).startsWith('https://accounts.google.com/')) { authorize = String(url); return Object.defineProperty(new Response('<html>'), 'url', { value: refused ? `https://accounts.google.com/signin/oauth/error?authError=${Buffer.from(`\n\x15${refused}\x12\xb0You can't sign in`, 'latin1').toString('base64url')}` : 'https://accounts.google.com/v3/signin/identifier' }) }
  asked = new URLSearchParams(String(init.body))
  if (asked.get('code') === 'check') return Response.json({ error: asked.get('client_secret') === GOOGLE.secret ? 'invalid_grant' : 'invalid_client' }, { status: 400 })
  return Response.json({ id_token: `x.${Buffer.from(JSON.stringify(person)).toString('base64url')}.y` })
}) as unknown as typeof fetch
const make = (extra = {}) => createApp(db, { rateLimits: false, site: SITE, fetcher, now: () => new Date(time), mail: { url: 'https://mail.test/exec', secret: 's'.repeat(24) }, google: GOOGLE, ...extra })
const asha = { name: 'Asha', email: 'asha@example.com', password: 'first-password' }
const token = () => mails.at(-1)!.text.match(/#(\S+)/)![1]

beforeEach(async () => { db = await Db.open(await freshDatabase()); mails.length = 0; time = Date.now(); mailWorks = true; blocked = null; refused = null; authorize = '' })
afterEach(() => db.close())

describe('forgotten password', () => {
  const forgot = async (app: ReturnType<typeof make>, email = asha.email) => { const r = await request(app).post('/api/auth/forgot').send({ email }); await new Promise((f) => setTimeout(f, 250)); return r }
  test('a link from the email changes the password once and signs out every device', async () => {
    const app = make(), old = request.agent(app); await old.post('/api/auth/register').send(asha).expect(201)
    expect((await forgot(app, ' ASHA@example.com ')).body).toEqual({ sent: true })
    expect(mails).toHaveLength(1); expect(mails[0].to).toBe(asha.email); expect(mails[0].text).toContain(`${SITE}/reset-password#`)
    expect((await db.get<{ token_hash: string }>('SELECT token_hash FROM password_resets'))!.token_hash).not.toBe(token())
    await request(app).post('/api/auth/reset').send({ token: token(), password: 'short' }).expect(400)
    await request(app).post('/api/auth/reset').send({ token: token(), password: 'second-password' }).expect(204)
    expect((await old.get('/api/session')).body).toBeNull()
    await request(app).post('/api/auth/login').send(asha).expect(401)
    await request(app).post('/api/auth/login').send({ ...asha, password: 'second-password' }).expect(200)
    await request(app).post('/api/auth/reset').send({ token: token(), password: 'third-password' }).expect(400)
  })
  test('links expire, a new one replaces the old one, and made-up ones fail', async () => {
    const app = make(); await request(app).post('/api/auth/register').send(asha)
    await forgot(app); const first = token(); time += 61_000; await forgot(app); const second = token(); expect(second).not.toBe(first)
    await request(app).post('/api/auth/reset').send({ token: first, password: 'other-password' }).expect(400)
    time += 31 * 60_000; await request(app).post('/api/auth/reset').send({ token: second, password: 'other-password' }).expect(400)
    await request(app).post('/api/auth/reset').send({ token: 'x'.repeat(43), password: 'other-password' }).expect(400)
  })
  test('does not tell who has an account, and does not flood a mailbox', async () => {
    const app = make(); await request(app).post('/api/auth/register').send(asha)
    expect((await forgot(app, 'nobody@example.com')).body).toEqual({ sent: true }); expect(mails).toHaveLength(0)
    await forgot(app); await forgot(app); expect(mails).toHaveLength(1)
    for (let i = 0; i < 8; i++) { time += 120_000; await forgot(app) }
    expect(mails).toHaveLength(5)
    await db.run('UPDATE users SET disabled = 1'); time += 90_000_000; await forgot(app); expect(mails).toHaveLength(5)
  })
  test('two requests at the same moment send one mail', async () => {
    const app = make(); await request(app).post('/api/auth/register').send(asha); await Promise.all([forgot(app), forgot(app), forgot(app)]); expect(mails).toHaveLength(1)
  })
  test('the address in the link never comes from the request', async () => {
    const app = make(); await request(app).post('/api/auth/register').send(asha)
    await request(app).post('/api/auth/forgot').set('Host', 'evil.test').set('X-Forwarded-Host', 'evil.test').send({ email: asha.email }); await new Promise((f) => setTimeout(f, 250))
    expect(mails[0].text).not.toContain('evil')
  })
  test('when Google blocks the script, everybody gets the same honest answer and the log says why', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {}), app = make(); await request(app).post('/api/auth/register').send(asha)
    blocked = [403, '<html><title>Access Denied</title>owner@gmail.com</html>']
    const known = await forgot(app), unknown = await forgot(app, 'nobody@example.com')
    expect(known.status).toBe(503); expect(known.body.error).toContain('cannot send emails'); expect([unknown.status, unknown.body]).toEqual([known.status, known.body])
    const said = JSON.stringify(log.mock.calls); expect(said).toContain('Who has access: Anyone'); expect(said).toContain('403, Access Denied'); for (const x of [asha.email, 's'.repeat(24), 'mail.test', 'owner@']) expect(said).not.toContain(x)
    for (const [page, status, word] of [['<title>Error</title>Script function not found: doPost', 200, 'no doPost'], ['<title>Not found</title>', 404, 'Copy the web app address again'], ['Authorization is required to perform that action.', 200, 'Run \\"allow\\"']] as const) {
      blocked = [status, page]; await forgot(make()); expect(JSON.stringify(log.mock.calls.at(-1))).toContain(word)
    }
    expect(mails).toHaveLength(0); expect(await db.all('SELECT * FROM password_resets')).toHaveLength(0); log.mockRestore()
  })
  test('an email that was refused does not use up a try, so the next one goes out at once', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {}), app = make(); await request(app).post('/api/auth/register').send(asha)
    mailWorks = false; for (let i = 0; i < 7; i++) await forgot(app)
    expect(await db.all('SELECT * FROM password_resets')).toHaveLength(0); mailWorks = true; await forgot(app); expect(mails).toHaveLength(1); log.mockRestore()
  })
  test('says so when emails are not set up, and logs a mail that failed', async () => {
    await request(make({ mail: undefined })).post('/api/auth/forgot').send({ email: asha.email }).expect(503)
    expect((await request(make({ mail: undefined, google: undefined })).get('/api/auth/options')).body).toEqual({ email: false, google: false, contact: null })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {}), app = make(); mailWorks = false
    await request(app).post('/api/auth/register').send(asha); expect((await forgot(app)).status).toBe(200)
    expect(log).toHaveBeenCalled(); expect(JSON.stringify(log.mock.calls)).not.toContain(asha.email); log.mockRestore()
  })
})

describe('Google', () => {
  const claims = (nonce: string, more = {}) => ({ iss: 'https://accounts.google.com', aud: GOOGLE.id, sub: 'g-1', exp: Date.now() / 1000 + 600, nonce, email: 'Asha@example.com', email_verified: true, name: 'Asha Rao', ...more })
  /** Goes to Google and back, the way a browser does. */
  const visit = async (agent: ReturnType<typeof request.agent>, more = {}, path = '/api/auth/google') => {
    const out = await agent.get(path).expect(302), q = new URL(out.headers.location).searchParams
    expect(q.get('redirect_uri')).toBe(`${SITE}/api/auth/google/callback`); person = claims(q.get('nonce')!, more)
    return (await agent.get(`/api/auth/google/callback?code=abc&state=${q.get('state')}`).expect(302)).headers.location
  }
  test('makes an account the first time and finds it the second time', async () => {
    const app = make(), a = request.agent(app); expect(await visit(a)).toBe('/home')
    expect((await a.get('/api/session')).body.user).toMatchObject({ name: 'Asha Rao', email: asha.email, role: 'student', hasPassword: false, google: true })
    expect(asked.get('client_secret')).toBe('shh'); expect(asked.get('code_verifier')).toBeTruthy()
    const b = request.agent(app); expect(await visit(b, { email: 'changed@example.com' })).toBe('/home')
    expect((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM users'))!.n).toBe(1)
    await request(app).post('/api/auth/login').send({ email: asha.email, password: '' }).expect(401)
    await request(app).post('/api/auth/login').send({ email: asha.email, password: 'anything' }).expect(401)
  })
  test('does not join an account whose address was never proven', async () => {
    const app = make(); await request(app).post('/api/auth/register').send(asha)
    expect(await visit(request.agent(app))).toBe('/login?google=exists')
    // The owner of the mailbox proves it with a link. From then on Google may join.
    await request(app).post('/api/auth/forgot').send({ email: asha.email }); await new Promise((f) => setTimeout(f, 250))
    await request(app).post('/api/auth/reset').send({ token: token(), password: 'second-password' }).expect(204)
    const a = request.agent(app); expect(await visit(a)).toBe('/home'); expect((await a.get('/api/session')).body.user).toMatchObject({ hasPassword: true, google: true })
  })
  test('can be connected in the settings, to one account only', async () => {
    const app = make(), a = request.agent(app), b = request.agent(app); await a.post('/api/auth/register').send(asha); await b.post('/api/auth/register').send({ ...asha, email: 'ben@example.com' })
    expect(await visit(a, {}, '/api/auth/google?connect=1')).toBe('/settings?google=connected')
    expect(await visit(b, {}, '/api/auth/google?connect=1')).toBe('/settings?google=taken')
    expect(await visit(request.agent(app))).toBe('/home')
  })
  test('whoever signed up first with an address they do not own loses their way in once the owner proves it', async () => {
    // The attacker takes the address of somebody else and connects a Google account of their own to it.
    const app = make(), attacker = { sub: 'g-attacker', email: 'attacker@example.com' }, a = request.agent(app); await a.post('/api/auth/register').send(asha).expect(201)
    expect(await visit(a, attacker, '/api/auth/google?connect=1')).toBe('/settings?google=connected')
    // The super admin has invited that address, and its owner proves it as the invitation says.
    const boss = await db.insert("INSERT INTO users (name, email, password_hash, role, friend_code, created_at, email_verified) VALUES ('Boss', 'boss@example.com', '', 'super_admin', 'BOSSCODE', ?, 1)", new Date(time).toISOString())
    await db.run('INSERT INTO admin_invites (email, permissions, invited_by, created_at) VALUES (?, ?, ?, ?)', asha.email, '["users"]', boss, new Date(time).toISOString())
    await request(app).post('/api/auth/forgot').send({ email: asha.email }); await new Promise((f) => setTimeout(f, 250))
    await request(app).post('/api/auth/reset').send({ token: token(), password: 'second-password' }).expect(204)
    const owner = request.agent(app); await owner.post('/api/auth/login').send({ email: asha.email, password: 'second-password' }).expect(200)
    expect((await owner.get('/api/session')).body.user).toMatchObject({ role: 'admin', google: false })
    // The Google account of the attacker opens an account of its own, never the one of the owner.
    const again = request.agent(app); await visit(again, attacker); const now = (await again.get('/api/session')).body?.user
    expect(now?.email).not.toBe(asha.email); expect(now?.role).not.toBe('admin'); await again.get('/api/admin/users').expect(403)
  })
  test('a new password by email keeps the Google account of an address that was proven before', async () => {
    const app = make(), a = request.agent(app); await visit(a)
    await request(app).post('/api/auth/forgot').send({ email: asha.email }); await new Promise((f) => setTimeout(f, 250))
    await request(app).post('/api/auth/reset').send({ token: token(), password: 'second-password' }).expect(204)
    const b = request.agent(app); expect(await visit(b)).toBe('/home'); expect((await b.get('/api/session')).body.user).toMatchObject({ email: asha.email, hasPassword: true, google: true })
  })
  test('refuses answers that do not belong to this sign-in', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {}), app = make()
    for (const bad of [{ aud: 'someone-else' }, { nonce: 'other' }, { exp: 1 }, { iss: 'https://evil.test' }, { email_verified: false }]) expect(await visit(request.agent(app), bad)).toBe('/login?google=failed')
    // The link of an attacker, opened in the browser of a victim: the state is real, but this browser never asked.
    const q = new URL((await request.agent(app).get('/api/auth/google')).headers.location).searchParams; person = claims(q.get('nonce')!)
    expect((await request(app).get(`/api/auth/google/callback?code=abc&state=${q.get('state')}`)).headers.location).toBe('/login?google=again')
    expect((await request(app).get('/api/auth/google/callback?error=access_denied')).headers.location).toBe('/login?google=cancelled')
    expect((await request(app).get('/api/auth/google/callback?error=temporarily_unavailable')).headers.location).toBe('/login?google=failed')
    expect((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM users'))!.n).toBe(0); log.mockRestore()
  })
  test('starts at Google with the callback of this site, the least it needs to know, and proof against forgery', async () => {
    const out = await request(make()).get('/api/auth/google?role=admin&redirect_uri=https://evil.test').set('Host', 'evil.test').set('X-Forwarded-Host', 'evil.test').set('X-Forwarded-Proto', 'http').expect(302), to = new URL(out.headers.location), q = to.searchParams
    expect(to.origin + to.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
    expect(q.get('redirect_uri')).toBe('https://jeeverse.test/api/auth/google/callback'); expect(new URL(authorize).searchParams.get('redirect_uri')).toBe(q.get('redirect_uri'))
    expect(q.get('scope')).toBe('openid email profile'); expect(q.get('client_id')).toBe(GOOGLE.id); expect(q.get('code_challenge_method')).toBe('S256'); expect(q.get('state')!.length).toBeGreaterThan(30); expect(q.get('nonce')!.length).toBeGreaterThan(30)
    expect(out.headers.location + JSON.stringify(out.headers)).not.toContain(GOOGLE.secret)
    const safe = await request(make({ secureCookie: true })).get('/api/auth/google'); expect(String(safe.headers['set-cookie'])).toMatch(/HttpOnly/); expect(String(safe.headers['set-cookie'])).toMatch(/Secure/); expect(String(safe.headers['set-cookie'])).toMatch(/SameSite=Lax/)
  })
  test('never gives more rights than those of a student', async () => {
    const app = make(), a = request.agent(app); expect(await visit(a, { role: 'admin' }, '/api/auth/google?role=admin')).toBe('/home')
    expect((await a.get('/api/session')).body.user.role).toBe('student'); await a.get('/api/admin/overview').expect(403)
  })
  test('without its settings it is off, and wrong ones are named instead of showing an error page of Google', async () => {
    const off = make({ google: undefined }); expect((await request(off).get('/api/auth/google')).headers.location).toBe('/login'); expect((await request(off).get('/api/auth/options')).body.google).toBe(false)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {}), said = () => String(log.mock.calls.at(-1))
    refused = 'redirect_uri_mismatch'; expect((await request(make()).get('/api/auth/google')).headers.location).toBe('/login?google=setup'); expect(said()).toContain('Authorized redirect URIs": https://jeeverse.test/api/auth/google/callback')
    refused = 'invalid_client'; expect((await request(make()).get('/api/auth/google')).headers.location).toBe('/login?google=setup'); expect(said()).toContain('GOOGLE_CLIENT_ID (invalid_client)')
    refused = null; expect((await request(make({ google: { ...GOOGLE, secret: 'wrong-secret' } })).get('/api/auth/google')).headers.location).toBe('/login?google=setup'); expect(said()).toContain('GOOGLE_CLIENT_SECRET'); expect(JSON.stringify(log.mock.calls)).not.toContain('wrong-secret'); log.mockRestore()
    // When Google cannot be asked, nobody is kept out.
    expect((await request(make({ fetcher: async () => { throw new Error('offline') } })).get('/api/auth/google')).headers.location).toContain('https://accounts.google.com/')
  })
  test('a suspended account stays outside', async () => {
    const app = make(); await visit(request.agent(app)); await db.run('UPDATE users SET disabled = 1'); const a = request.agent(app)
    expect(await visit(a)).toBe('/login?google=suspended'); expect((await a.get('/api/session')).body).toBeNull()
  })
})
