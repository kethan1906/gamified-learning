import pg from 'pg'

/** The same tests run on both engines: SQLite in memory, or PostgreSQL when TEST_DATABASE_URL names a server. */
export const freshDatabase = async () => {
  const url = process.env.TEST_DATABASE_URL
  if (!url) return ':memory:'
  const name = `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
  const admin = new pg.Client({ connectionString: url })
  await admin.connect()
  await admin.query(`CREATE DATABASE ${name}`)
  await admin.end()
  const own = new URL(url)
  own.pathname = `/${name}`
  return own.toString()
}
