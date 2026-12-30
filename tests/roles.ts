/** Roles for tests. The API gives none away, so they are written into the database. */
import type { Agent } from 'supertest'
import type { Role } from '../shared/types'
import type { Db } from '../server/db'

export const promote = async (db: Db, agent: Pick<Agent, 'get'>, role: Role = 'super_admin', permissions: string[] = []) => {
  const { id } = ((await agent.get('/api/session')).body as { user: { id: number } }).user
  await db.run('UPDATE users SET role = ?, permissions = ? WHERE id = ?', role, JSON.stringify(permissions), id)
}
