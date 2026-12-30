/** What was missing at the end of Stage 1: the real mail script, settings that are wrong, deleting an account, the admin's test mail. */
import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createContext, runInContext } from 'node:vm'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createApp } from '../server/app'
import { settingsProblems } from '../server/config'
import { Db } from '../server/db'
import { freshDatabase } from './database'
import { promote } from './roles'

const SECRET = 'a-long-random-text-of-32-letters'
let db: Db
beforeEach(async () => { db = await Db.open(await freshDatabase()) })
afterEach(() => db.close())
const make = (extra = {}) => createApp(db, { rateLimits: false, site: 'https://jeeverse.test', ...extra })
const signUp = async (app: ReturnType<typeof make>, name: string, role = 'student') => { const a = request.agent(app), r = await a.post('/api/auth/register').send({ name, email: `${name}@example.com`, password: 'password1', role }).expect(201); if (role !== 'student') await db.run('UPDATE users SET role = ? WHERE id = ?', role, r.body.user.id); return Object.assign(a, { id: r.body.user.id as number }) }

/** Runs docs/gmail-sender.gs, the file the owner pastes at Google, behind the same redirect that Apps Script uses. */
describe('the Gmail script itself', () => {
  let google: Server, address: string, sent: { to: string; subject: string; body: string }[], quota: number, stored: string | null
  beforeEach(async () => {
    sent = []; quota = 100; stored = SECRET
    const script = createContext({
      PropertiesService: { getScriptProperties: () => ({ getProperty: () => stored }) }, MailApp: { getRemainingDailyQuota: () => quota, sendEmail: (m: never) => sent.push(m) },
      ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (text: string) => ({ setMimeType: () => text }) },
    })
    runInContext(readFileSync('docs/gmail-sender.gs', 'utf8'), script)
    let answer = ''
    google = createServer((req, res) => {
      if (req.url === '/echo') return void res.setHeader('Content-Type', 'application/json').end(answer)
      let body = ''; req.on('data', (c) => { body += c }).on('end', () => { answer = (script as unknown as { doPost: (e: object) => string }).doPost({ postData: { contents: body } }); res.writeHead(302, { Location: '/echo' }).end() })
    })
    await new Promise<void>((ok) => google.listen(0, '127.0.0.1', ok)); address = `http://127.0.0.1:${(google.address() as AddressInfo).port}/exec`
  })
  afterEach(() => new Promise((ok) => google.close(ok)))

  test('sends a link that changes the password', async () => {
    const app = make({ mail: { url: address, secret: SECRET } }); await signUp(app, 'asha')
    await request(app).post('/api/auth/forgot').send({ email: 'asha@example.com' }).expect(200); await vi.waitFor(() => expect(sent).toHaveLength(1), 3000)
    expect(sent[0].to).toBe('asha@example.com'); const token = sent[0].body.match(/https:\/\/jeeverse\.test\/reset-password#(\S+)/)![1]
    await request(app).post('/api/auth/reset').send({ token, password: 'new-password' }).expect(204)
    await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'new-password' }).expect(200)
  })
  test('answers the check without sending, and a wrong secret is found before a student waits for an email', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {}); expect(await make({ mail: { url: address, secret: SECRET } }).services.recovery.check()).toBeNull(); expect(sent).toHaveLength(0)
    const wrong = make({ mail: { url: address, secret: 'z'.repeat(30) } }); expect(await wrong.services.recovery.check()).toContain('must be the same text')
    await request(wrong).post('/api/auth/forgot').send({ email: 'nobody@example.com' }).expect(503); quota = 0; expect(await make({ mail: { url: address, secret: SECRET } }).services.recovery.check()).toContain('no emails left'); log.mockRestore()
  })
  test('refuses strangers, a short secret and an empty quota, and the admin is told why', async () => {
    const app = make({ mail: { url: address, secret: SECRET } }), boss = await signUp(app, 'boss'), asha = await signUp(app, 'asha'); await promote(db, boss)
    await asha.post('/api/admin/test-email').expect(403)
    await boss.post('/api/admin/test-email').expect(204); expect(sent).toMatchObject([{ to: 'boss@example.com' }])
    stored = 'another-secret-of-enough-length'; expect((await boss.post('/api/admin/test-email').expect(502)).body.error).toContain('wrong secret')
    stored = 'short'; await boss.post('/api/admin/test-email').expect(502); stored = SECRET
    quota = 0; expect((await boss.post('/api/admin/test-email').expect(502)).body.error).toContain('daily limit'); expect(sent).toHaveLength(1)
    const off = make(), again = request.agent(off); await again.post('/api/auth/login').send({ email: 'boss@example.com', password: 'password1' }); await again.post('/api/admin/test-email').expect(409)
  })
})

test('wrong settings are named, without their values', () => {
  expect(settingsProblems({}, {})).toEqual([]); expect(settingsProblems({ url: 'https://script.google.com/macros/s/abc/exec', secret: SECRET }, { id: '1.apps.googleusercontent.com', secret: 'GOCSPX-x' })).toEqual([])
  const all = settingsProblems({ url: 'https://script.google.com/macros/s/abc/dev', secret: 'tiny' }, { id: 'wrong' }).join(' ')
  for (const name of ['MAIL_SCRIPT_URL must', 'MAIL_SCRIPT_SECRET is shorter', 'GOOGLE_CLIENT_SECRET is missing', 'GOOGLE_CLIENT_ID must']) expect(all).toContain(name)
  expect(all).not.toContain('tiny'); expect(settingsProblems({ secret: SECRET }, { secret: 's' })).toHaveLength(2)
})

describe('deleting an account', () => {
  test('needs the password and takes everything of that account and of nobody else', async () => {
    const app = make(), rao = await signUp(app, 'rao', 'teacher'), asha = await signUp(app, 'asha'), ben = await signUp(app, 'ben'), { id } = (await rao.post('/api/classrooms').send({ name: 'Class 12', exam: 'jee' })).body, code = (await rao.get(`/api/classrooms/${id}`)).body.code
    for (const s of [asha, ben]) { await s.post('/api/classrooms/join').send({ code }).expect(200); await s.get('/api/topics/laws.friction'); await s.post('/api/topics/laws.friction/check').send({ choice: 1 }); await s.post('/api/papers').send({ kind: 'practice', unit: 'laws' }).expect(201); await s.post('/api/doubts').send({ question: 'What is friction?' }).expect(200) }
    await asha.delete('/api/me').send({ password: 'wrong' }).expect(400); await asha.delete('/api/me').send({ email: 'asha@example.com' }).expect(400); await request(app).delete('/api/me').send({ password: 'password1' }).expect(401)
    await asha.delete('/api/me').send({ password: 'password1' }).expect(204)
    expect((await asha.get('/api/session')).body).toBeNull(); await request(app).post('/api/auth/login').send({ email: 'asha@example.com', password: 'password1' }).expect(401)
    for (const table of ['sessions', 'papers', 'doubts', 'topic_progress', 'topic_visits', 'evidence', 'xp_events', 'classroom_members']) { const n = async (who: number) => (await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ?`, who))!.n; expect(await n(asha.id), table).toBe(0); expect(await n(ben.id), table).toBeGreaterThan(0) }
    await signUp(app, 'asha')      // the address is free again
    await rao.delete('/api/me').send({ password: 'password1' }).expect(204); expect((await ben.get('/api/classrooms')).body.joined).toEqual([]); expect((await ben.get('/api/session')).body.user.name).toBe('ben')
  })
  test('without a password the email is asked for, and an admin has to hand over first', async () => {
    const app = make(), asha = await signUp(app, 'asha'), boss = await signUp(app, 'boss'); await db.run("UPDATE users SET password_hash = '' WHERE id = ?", asha.id)
    await asha.delete('/api/me').send({ password: '' }).expect(400); await asha.delete('/api/me').send({ email: ' Asha@Example.com ' }).expect(204)
    await promote(db, boss); await boss.delete('/api/me').send({ password: 'password1' }).expect(409)
  })
})
