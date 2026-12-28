import { createServer } from 'node:http'
import { createApp } from './app'
import { config } from './config'
import { Db } from './db'
import { createRealtime, type Realtime } from './realtime/server'

const db = await Db.open(config.databaseUrl)
let realtime: Realtime | null = null
const app = createApp(db, { ...config, online: (id) => realtime?.online(id) ?? false })
const { auth, quizzes, rewards, people } = app.services
realtime = createRealtime({ db, quizzes, rewards, findUser: auth.findUser, areFriends: people.areFriends })
const server = createServer(app)
realtime.attach(server)
server.listen(config.port, () => {
  console.log(`JEEVERSE is running on http://localhost:${config.port} with ${db.kind === 'postgres' ? 'PostgreSQL' : 'SQLite'}`)
  if (db.kind === 'sqlite' && process.env.RENDER) console.warn('No DATABASE_URL is set. On Render this file is deleted at every deploy and restart, and all accounts with it.')
})

const stop = () => {
  realtime?.close()
  server.closeAllConnections()
  server.close(() => void db.close().then(() => process.exit(0)))
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
