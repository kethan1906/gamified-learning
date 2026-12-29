import { existsSync } from 'node:fs'
import path from 'node:path'

if (existsSync('.env')) process.loadEnvFile('.env')

export const config = {
  port: Number(process.env.PORT || 3001),
  /** A postgres:// address, or a file for SQLite. */
  databaseUrl: process.env.DATABASE_URL || process.env.DATABASE_PATH || (existsSync('data/btr-bites.db') ? 'data/btr-bites.db' : 'data/jeeverse.db'),  // the first name is from before the rename
  /** On Render the site is always served over HTTPS, so the safe choice is the default there. */
  secureCookie: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : Boolean(process.env.RENDER),
  trustProxy: Number(process.env.TRUST_PROXY || 0),
  // Render has several proxies of its own, so counting them gives a shared address. Cloudflare in front of it always sets this header itself.
  addressHeader: process.env.RENDER ? 'cf-connecting-ip' : undefined,
  adminToken: process.env.ADMIN_TOKEN || undefined,
  ai: process.env.AI_API_KEY ? { key: process.env.AI_API_KEY, url: process.env.AI_BASE_URL || 'https://api.groq.com/openai/v1', model: process.env.AI_MODEL || 'openai/gpt-oss-120b' } : undefined,
  mail: process.env.MAIL_SCRIPT_URL && process.env.MAIL_SCRIPT_SECRET ? { url: process.env.MAIL_SCRIPT_URL, secret: process.env.MAIL_SCRIPT_SECRET } : undefined,
  google: process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? { id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET } : undefined,
  /** For links in emails and the way back from Google. Render sets its own address. */
  site: (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:8080').replace(/\/+$/, ''),
  clientDir: path.resolve(import.meta.dirname, '../dist'),
}
