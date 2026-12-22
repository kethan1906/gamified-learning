import { existsSync } from 'node:fs'
import path from 'node:path'

if (existsSync('.env')) process.loadEnvFile('.env')

export const config = {
  port: Number(process.env.PORT || 3001),
  databasePath: process.env.DATABASE_PATH || 'data/btr-bites.db',
  secureCookie: process.env.COOKIE_SECURE === 'true',
  trustProxy: Number(process.env.TRUST_PROXY || 0),
  clientDir: path.resolve(import.meta.dirname, '../dist'),
}
