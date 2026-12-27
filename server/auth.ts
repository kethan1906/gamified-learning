/** Accounts and cookie sessions. Passwords are hashed with scrypt; only hashes of session tokens are stored. */
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { NextFunction, Request, Response } from 'express'
import type { User } from '../shared/types'
import type { Db } from './db'
import { HttpError } from './http'

const COOKIE = 'jeeverse_session'
const SESSION_DAYS = 30
const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

export const hashPassword = async (password: string) => {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await scryptAsync(password, salt, 64)).toString('hex')}`
}

export const verifyPassword = async (password: string, stored: string) => {
  const [salt, hash] = stored.split(':').map((part) => Buffer.from(part, 'hex'))
  return timingSafeEqual(hash, await scryptAsync(password, salt, 64))
}

/** Checked when an email is unknown, so that the response takes as long as for a wrong password. */
const DUMMY_HASH = `${'00'.repeat(16)}:${'00'.repeat(64)}`

interface UserRow { id: number; name: string; email: string; password_hash: string; on_leaderboard: number; created_at: string }
export const toUser = (row: UserRow): User => ({
  id: row.id, name: row.name, email: row.email, onLeaderboard: row.on_leaderboard === 1, createdAt: row.created_at,
})

declare module 'express-serve-static-core' {
  interface Locals { user: UserRow }
}

export const createAuth = (db: Db, secureCookie: boolean) => {
  const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: secureCookie, path: '/' } as const

  const tokenOf = (req: Request) => req.headers.cookie?.split('; ').find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)

  const startSession = (res: Response, userId: number) => {
    const token = randomBytes(32).toString('hex')
    const maxAge = SESSION_DAYS * 86_400_000
    db.run('DELETE FROM sessions WHERE expires_at < ?', new Date().toISOString())
    db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', sha256(token), userId, new Date(Date.now() + maxAge).toISOString())
    res.cookie(COOKIE, token, { ...cookieOptions, maxAge })
  }

  const findUser = (req: Request) => {
    const token = tokenOf(req)
    return token ? db.get<UserRow>(
      'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?', sha256(token), new Date().toISOString(),
    ) : undefined
  }

  return {
    startSession,
    findUser,

    async register(name: string, email: string, password: string) {
      const passwordHash = await hashPassword(password)
      if (db.get('SELECT 1 FROM users WHERE email = ?', email)) throw new HttpError(409, 'That email already has an account.')
      const { lastInsertRowid } = db.run('INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)', name, email, passwordHash, new Date().toISOString())
      return Number(lastInsertRowid)
    },

    async login(email: string, password: string) {
      const user = db.get<UserRow>('SELECT * FROM users WHERE email = ?', email)
      const valid = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH)
      if (!user || !valid) throw new HttpError(401, 'Wrong email or password.')
      return user.id
    },

    /** Signs out every other device as well. */
    async changePassword(req: Request, user: UserRow, current: string, next: string) {
      if (!(await verifyPassword(current, user.password_hash))) throw new HttpError(400, 'Current password is wrong.')
      db.run('UPDATE users SET password_hash = ? WHERE id = ?', await hashPassword(next), user.id)
      db.run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', user.id, sha256(tokenOf(req)!))
    },

    endSession(req: Request, res: Response) {
      const token = tokenOf(req)
      if (token) db.run('DELETE FROM sessions WHERE token_hash = ?', sha256(token))
      res.clearCookie(COOKIE, cookieOptions)
    },

    requireUser(req: Request, res: Response, next: NextFunction) {
      const user = findUser(req)
      if (!user) throw new HttpError(401, 'Please sign in.')
      res.locals.user = user
      next()
    },
  }
}
