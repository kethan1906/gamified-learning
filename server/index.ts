import { createApp } from './app'
import { config } from './config'
import { Db } from './db'

const db = new Db(config.databasePath)
const server = createApp(db, config).listen(config.port, (error) => {
  if (error) throw error
  console.log(`BTR Bites is running on http://localhost:${config.port}`)
})

const stop = () => server.close(() => {
  db.close()
  process.exit(0)
})
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
