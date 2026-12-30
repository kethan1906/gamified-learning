import { createServer } from 'node:http'
import { createApp } from './app'
import { config } from './config'
import { loadContent } from './content/edits'
import { Db } from './db'
import { createRealtime, type Realtime } from './realtime/server'

// Render keeps the previous version running when a new one does not start. Losing every account at the next restart is worse.
if (process.env.RENDER && !process.env.DATABASE_URL && !process.env.DATABASE_PATH) {
  console.error('DATABASE_URL is not set. Render deletes local files at every restart, so all accounts would be lost. Set it to a PostgreSQL address.')
  process.exit(1)
}
for (const problem of config.settingsProblems) console.warn(problem)

const db = await Db.open(config.databaseUrl)
await loadContent(db)
let realtime: Realtime | null = null
const app = createApp(db, { ...config, online: (id) => realtime?.online(id) ?? false, signOut: (id) => realtime?.signOut(id), live: () => { const s = realtime?.stats(); return { online: s?.online ?? 0, rooms: s?.rooms ?? 0 } } })
const { auth, quizzes, rewards, people, classrooms, recovery, roles } = app.services
const missing = await roles.settleOwner()
if (missing) console.warn(missing)
realtime = createRealtime({ db, quizzes, rewards, findUser: auth.findUser, areFriends: people.areFriends, classes: classrooms })
const server = createServer(app)
realtime.attach(server)
server.listen(config.port, () => {
  console.log(`JEEVERSE is running on http://localhost:${config.port} with ${db.kind === 'postgres' ? 'PostgreSQL' : 'SQLite'}`)
  // Says at every start whether emails work, instead of waiting for the first student who forgets a password. A problem is logged by the check itself.
  if (config.mail) void recovery.check().then((problem) => { if (!problem) console.log('Emails: the mail script answers.') })
  if (config.google) void recovery.checkGoogle().then((problem) => { if (!problem) console.log('Google sign-in: no problem found with the settings.') })
})

const stop = () => {
  realtime?.close()
  server.closeAllConnections()
  server.close(() => void db.close().then(() => process.exit(0)))
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
