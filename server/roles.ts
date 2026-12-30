/**
 * Who may do what. The roles are student, teacher (a student who may run classrooms), admin and super_admin.
 *
 * Nobody can ask for a role: every account starts as a student. The super admin is the owner of the address in
 * SUPER_ADMIN_EMAIL, once that address has been proven by an email or by Google. No route can give, take or change that
 * role, so the last super admin cannot be removed and nobody can lock themselves out. Only the super admin makes admins.
 */
import type { NextFunction, Request, Response } from 'express'
import { PERMISSIONS, STANDARD_PERMISSIONS, type Permission, type Role } from '../shared/types'
import type { Db } from './db'
import { HttpError } from './http'

export const INVITE_DAYS = 30
export const permissionsOf = (row: { role: Role; permissions: string }): Permission[] => (row.role === 'super_admin' ? [...PERMISSIONS] : row.role === 'admin' ? PERMISSIONS.filter((p) => (JSON.parse(row.permissions) as string[]).includes(p)) : [])
export const isAdmin = (role: Role) => role === 'admin' || role === 'super_admin'

/**
 * What each address under /api/admin needs. The first match counts. An address that is not listed is for the super admin,
 * so a route that somebody forgets to list here is closed, not open.
 */
const RULES: [address: RegExp, needs: Permission | 'any'][] = [
  [/^\/users\/\d+\/password$/, 'passwords'], [/^\/users(\/\d+(\/sign-out)?)?$/, 'users'],
  [/^\/(insight|activity)$/, 'analytics'], [/^\/overview$/, 'any'],
  [/^\/(questions|builtin|reports)(\/|$)/, 'questions'], [/^\/(games|categories)(\/|$)/, 'games'],
  [/^\/(syllabus|subjects|chapters|topics|lessons)(\/|$)/, 'content'],
]
export const guard = (req: Request, res: Response, next: NextFunction) => {
  const { user } = res.locals
  if (!isAdmin(user.role)) throw new HttpError(403, 'This page is for admins.')
  if (user.role !== 'super_admin') {
    const needs = RULES.find(([address]) => address.test(req.path))?.[1]
    if (!needs) throw new HttpError(403, 'Only the super admin can do this.')
    if (needs !== 'any' && !permissionsOf(user).includes(needs)) throw new HttpError(403, 'Your admin account does not include this. Ask the super admin.')
  }
  next()
}

export const createRoles = (db: Db, now: () => Date, owner?: string) => {
  const log = (adminId: number, action: string, about: string) => db.run('INSERT INTO audit_log (admin_id, action, about, at) VALUES (?, ?, ?, ?)', adminId, action, about, now().toISOString())
  /** Gives an account the role that waits for its address. Runs at every sign-in and does nothing for an address that is not proven. */
  const settle = (userId: number) => db.transaction(async () => {
    const u = await db.get<{ id: number; email: string; name: string; role: Role; email_verified: number; disabled: number }>('SELECT id, email, name, role, email_verified, disabled FROM users WHERE id = ?', userId)
    if (!u || !u.email_verified || u.disabled) return
    if (owner && u.email === owner) {
      if (u.role === 'super_admin') return
      await db.run("UPDATE users SET role = 'super_admin', permissions = '[]' WHERE id = ?", u.id)
      // The setting names one owner. When it is changed, the one before becomes an ordinary admin.
      await db.run("UPDATE users SET role = 'admin', permissions = ? WHERE role = 'super_admin' AND id <> ?", JSON.stringify(STANDARD_PERMISSIONS), u.id)
      await log(u.id, 'Became super admin', 'by SUPER_ADMIN_EMAIL and a proven address')
      return
    }
    const invite = await db.get<{ permissions: string; invited_by: number }>('SELECT permissions, invited_by FROM admin_invites WHERE email = ? AND created_at > ?', u.email, new Date(now().getTime() - INVITE_DAYS * 86_400_000).toISOString())
    if (!invite) return
    // An invitation counts only as long as the one who sent it is the super admin.
    if (u.role !== 'super_admin' && await db.get("SELECT 1 AS n FROM users WHERE id = ? AND role = 'super_admin' AND disabled = 0", invite.invited_by)) {
      await db.run("UPDATE users SET role = 'admin', permissions = ? WHERE id = ?", invite.permissions, u.id)
      await log(invite.invited_by, 'Invitation accepted', u.name)
    }
    await db.run('DELETE FROM admin_invites WHERE email = ?', u.email)
  })
  return {
    settle,
    /** At the start of the server, for an owner who is signed in already. Says what is missing, without the address. */
    async settleOwner(): Promise<string | null> {
      if (!owner) return (await db.get("SELECT 1 AS n FROM users WHERE role = 'super_admin'")) ? null : 'SUPER_ADMIN_EMAIL is not set, so nobody can open the admin pages.'
      const u = await db.get<{ id: number; email_verified: number }>('SELECT id, email_verified FROM users WHERE email = ?', owner)
      if (u?.email_verified) { await settle(u.id); return null }
      return u ? 'The account in SUPER_ADMIN_EMAIL has not proven its address yet. Sign in with Google, or use "Forgot password?" once.' : 'There is no account with the address in SUPER_ADMIN_EMAIL yet. Create it and prove the address.'
    },
  }
}
export type Roles = ReturnType<typeof createRoles>
