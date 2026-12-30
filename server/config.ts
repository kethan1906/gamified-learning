import { existsSync } from 'node:fs'
import path from 'node:path'

if (existsSync('.env')) process.loadEnvFile('.env')

/** A value as it was meant: pasted settings often carry a space or a line break. */
const set = (name: string) => process.env[name]?.trim() || undefined
const mail = { url: set('MAIL_SCRIPT_URL'), secret: set('MAIL_SCRIPT_SECRET') }, google = { id: set('GOOGLE_CLIENT_ID'), secret: set('GOOGLE_CLIENT_SECRET') }

/** What looks wrong with the settings for emails and Google, in words and without any value. */
export const settingsProblems = (m: { url?: string; secret?: string }, g: { id?: string; secret?: string }): string[] => [
  ...(m.url && !m.secret ? ['MAIL_SCRIPT_SECRET is missing, so no email can be sent.'] : []), ...(m.secret && !m.url ? ['MAIL_SCRIPT_URL is missing, so no email can be sent.'] : []),
  ...(m.url && !/^https:\/\/script\.google\.com\/.+\/exec$/.test(m.url) ? ['MAIL_SCRIPT_URL must start with https://script.google.com/ and end with /exec. An address that ends with /dev works only for its owner.'] : []),
  ...(m.secret && m.secret.length < 24 ? ['MAIL_SCRIPT_SECRET is shorter than 24 characters, and the mail script refuses that.'] : []),
  ...(g.id && !g.secret ? ['GOOGLE_CLIENT_SECRET is missing, so Google sign-in is off.'] : []), ...(g.secret && !g.id ? ['GOOGLE_CLIENT_ID is missing, so Google sign-in is off.'] : []),
  ...(g.id && !g.id.endsWith('.apps.googleusercontent.com') ? ['GOOGLE_CLIENT_ID must end with .apps.googleusercontent.com.'] : []),
]

export const config = {
  port: Number(process.env.PORT || 3001),
  /** A postgres:// address, or a file for SQLite. */
  databaseUrl: process.env.DATABASE_URL || process.env.DATABASE_PATH || (existsSync('data/btr-bites.db') ? 'data/btr-bites.db' : 'data/jeeverse.db'),  // the first name is from before the rename
  /** On Render the site is always served over HTTPS, so the safe choice is the default there. */
  secureCookie: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : Boolean(process.env.RENDER),
  trustProxy: Number(process.env.TRUST_PROXY || 0),
  // Render has several proxies of its own, so counting them gives a shared address. Cloudflare in front of it always sets this header itself.
  addressHeader: process.env.RENDER ? 'cf-connecting-ip' : undefined,
  /** The address of the super admin. The account gets the role once the address is proven. */
  owner: set('SUPER_ADMIN_EMAIL')?.toLowerCase(),
  ai: process.env.AI_API_KEY ? { key: process.env.AI_API_KEY, url: process.env.AI_BASE_URL || 'https://api.groq.com/openai/v1', model: process.env.AI_MODEL || 'openai/gpt-oss-120b' } : undefined,
  mail: mail.url && mail.secret ? { url: mail.url, secret: mail.secret } : undefined,
  google: google.id && google.secret ? { id: google.id, secret: google.secret } : undefined,
  settingsProblems: settingsProblems(mail, google),
  /** Shown on the privacy page. */
  contact: set('CONTACT_EMAIL'),
  /** For links in emails and the way back from Google. Render sets its own address. */
  site: (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:8080').replace(/\/+$/, ''),
  clientDir: path.resolve(import.meta.dirname, '../dist'),
}
