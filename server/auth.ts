/** Accounts and cookie sessions. Passwords are hashed with scrypt; only hashes of session tokens are stored. */
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import type { IncomingHttpHeaders } from 'node:http'
import { promisify } from 'node:util'
import type { NextFunction, Request, Response } from 'express'
import type { Exam } from '../shared/syllabus'
import type { Role, User } from '../shared/types'
import type { Db } from './db'
import { HttpError } from './http'
import { permissionsOf, type Roles } from './roles'

const COOKIE = 'jeeverse_session'
const SESSION_DAYS = 30
const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

export const hashPassword = async (password: string) => {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await scryptAsync(password, salt, 64)).toString('hex')}`
}

export const verifyPassword = async (password: string, stored: string) => {
  // An account made with Google has no password. It takes as long to say no as for a wrong one.
  const [salt, hash] = (stored || DUMMY_HASH).split(':').map((part) => Buffer.from(part, 'hex'))
  return timingSafeEqual(hash, await scryptAsync(password, salt, 64)) && stored !== ''
}

/** Checked when an email is unknown, so that the response takes as long as for a wrong password. */
const DUMMY_HASH = `${'00'.repeat(16)}:${'00'.repeat(64)}`

export interface UserRow { id: number; name: string; email: string; password_hash: string; on_leaderboard: number; created_at: string; role: Role; exam: Exam; daily_goal: number; avatar: string; rating: number; friend_code: string | null; disabled: number; class_level: 11 | 12 | null; google_sub: string | null; email_verified: number; permissions: string }
export const toUser = (row: UserRow): User => ({
  id: row.id, name: row.name, email: row.email, onLeaderboard: row.on_leaderboard === 1, createdAt: row.created_at,
  role: row.role, exam: row.exam, dailyGoal: row.daily_goal, avatar: row.avatar, rating: row.rating, classLevel: row.class_level, hasPassword: row.password_hash !== '', google: row.google_sub !== null, permissions: permissionsOf(row),
})

/** Short, easy to read aloud: no 0, O, 1, I or L. */
export const friendCode = (length = 8) => Array.from(randomBytes(length), (b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('')

declare module 'express-serve-static-core' {
  interface Locals { user: UserRow }
}

export const createAuth = (db: Db, secureCookie: boolean, roles?: Pick<Roles, 'settle'>) => {
  const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: secureCookie, path: '/' } as const

  const tokenOf = (req: { headers: IncomingHttpHeaders }) => req.headers.cookie?.split('; ').find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)

  const startSession = async (res: Response, userId: number) => {
    await roles?.settle(userId)
    const token = randomBytes(32).toString('hex')
    const maxAge = SESSION_DAYS * 86_400_000
    await db.run('DELETE FROM sessions WHERE expires_at < ?', new Date().toISOString())
    await db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', sha256(token), userId, new Date(Date.now() + maxAge).toISOString())
    res.cookie(COOKIE, token, { ...cookieOptions, maxAge })
  }

  const findUser = async (req: { headers: IncomingHttpHeaders }) => {
    const token = tokenOf(req)
    return token ? db.get<UserRow>(
      'SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.disabled = 0', sha256(token), new Date().toISOString(),
    ) : undefined
  }

  return {
    startSession,
    findUser,

    /** Everybody starts as a student. Roles come only from roles.ts and the admin pages. */
    async register(name: string, email: string, password: string | null, exam: Exam = 'jee') {
      const passwordHash = password === null ? '' : await hashPassword(password)
      if (await db.get('SELECT 1 AS n FROM users WHERE email = ?', email)) throw new HttpError(409, 'That email already has an account.')
      try {
        return await db.insert('INSERT INTO users (name, email, password_hash, role, exam, friend_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', name, email, passwordHash, 'student', exam, friendCode(), new Date().toISOString())
      } catch (error) {
        // Two requests with the same email can both pass the check above; the database lets one in.
        if (await db.get('SELECT 1 AS n FROM users WHERE email = ?', email)) throw new HttpError(409, 'That email already has an account.')
        throw error
      }
    },

    async login(email: string, password: string) {
      const user = await db.get<UserRow>('SELECT * FROM users WHERE email = ?', email)
      const valid = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH)
      if (!user || !valid) throw new HttpError(401, 'Wrong email or password.')
      if (user.disabled) throw new HttpError(403, 'This account has been suspended. Ask the person who runs JEEVERSE.')
      return user.id
    },

    /** Signs out every other device as well. */
    async changePassword(req: Request, user: UserRow, current: string, next: string) {
      if (!(await verifyPassword(current, user.password_hash))) throw new HttpError(400, 'Current password is wrong.')
      await db.run('UPDATE users SET password_hash = ? WHERE id = ?', await hashPassword(next), user.id)
      await db.run('UPDATE password_resets SET used = 1 WHERE user_id = ?', user.id)
      await db.run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', user.id, sha256(tokenOf(req)!))
    },

    /** After a link from an email, which also proves the address. Every device is signed out and every link stops working. */
    async setPassword(userId: number, passwordHash: string) {
      // Until now anybody could have signed up with this address and connected a Google account of their own. That way in ends here.
      await db.run('UPDATE users SET password_hash = ?, google_sub = CASE WHEN email_verified = 1 THEN google_sub ELSE NULL END, email_verified = 1 WHERE id = ?', passwordHash, userId)
      await db.run('UPDATE password_resets SET used = 1 WHERE user_id = ?', userId)
      await db.run('DELETE FROM sessions WHERE user_id = ?', userId)
    },

    /** Twelve easily read characters. Every device is signed out, so the old password is of no use to anybody. */
    async temporaryPassword(userId: number) {
      const password = friendCode(12)
      await db.run('UPDATE users SET password_hash = ? WHERE id = ?', await hashPassword(password), userId)
      await db.run('UPDATE password_resets SET used = 1 WHERE user_id = ?', userId)
      await db.run('DELETE FROM sessions WHERE user_id = ?', userId)
      return password
    },

    async endSession(req: Request, res: Response) {
      const token = tokenOf(req)
      if (token) await db.run('DELETE FROM sessions WHERE token_hash = ?', sha256(token))
      res.clearCookie(COOKIE, cookieOptions)
    },

    async requireUser(req: Request, res: Response, next: NextFunction) {
      const user = await findUser(req)
      if (!user) throw new HttpError(401, 'Please sign in.')
      res.locals.user = user
      next()
    },
  }
}
export type Auth = ReturnType<typeof createAuth>
