/** Commands for people who write games: `npm run game:new`, `npm run game:test` and `npm run games`. */
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { gameById } from '../shared/games'
import { topicById } from '../shared/syllabus'
import { ID, moduleIds, MODULES, ROOT, TEMPLATE, writeLists } from './moduleLists'
import { checkModule } from './modules'

const [command, id = '', name = '', topic = ''] = process.argv.slice(2)
const stop = (text: string): never => { console.error(`\n${text}\n`); process.exit(1) }
/** One string, because Windows starts npm and npx only through its shell. Nothing in it comes from outside. */
const run = (line: string) => spawnSync(line, { cwd: ROOT, stdio: 'inherit', shell: true }).status === 0

if (command === 'new') {
  if (!id || !name || !topic) stop('Usage: npm run game:new -- <id> "<Name>" <topic>\nExample: npm run game:new -- crate "Crate Push" laws.friction\nAll topics: npm run game:topics')
  if (!ID.test(id)) stop(`"${id}" cannot be an id. Use 3 to 20 small letters and digits, and begin with a letter.`)
  if (gameById.has(id) || existsSync(path.join(MODULES, id))) stop(`There is a game with the id "${id}" already.`)
  if (!topicById.has(topic)) stop(`"${topic}" is not a topic. All topics: npm run game:topics`)
  if (/['\\\n]/.test(name)) stop("Leave ' and \\ out of the name. You can change it in rules.ts.")
  const to = path.join(MODULES, id)
  cpSync(TEMPLATE, to, { recursive: true })
  for (const [file, change] of [['rules.ts', (t: string) => t.replace("id: 'template', name: 'Template Game', topic: 'laws.friction'", `id: '${id}', name: '${name}', topic: '${topic}'`)], ['NOTES.md', (t: string) => t.replace('Template Game', name).replace('laws.friction', topic)]] as const) writeFileSync(path.join(to, file), change(readFileSync(path.join(to, file), 'utf8')))
  writeLists()
  if (!run('npm run --silent catalogue')) stop('The list of games could not be written.')
  console.log(`\nYour game is in modules/${id}. Now:\n  1. npm run dev, and open http://localhost:8080/play/${id}\n  2. Change rules.ts and scene.ts. The page follows by itself.\n  3. npm run game:test -- ${id}\n`)
} else if (command === 'test') {
  const list = id ? [id] : moduleIds()
  if (id && !existsSync(path.join(MODULES, id))) stop(`There is no folder modules/${id}.`)
  let good = true
  for (const m of list) { const wrong = await checkModule(path.join(MODULES, m), m); good &&= !wrong.length; console.log(wrong.length ? `\n${m}: ${wrong.length} to fix\n${wrong.map((w) => `  - ${w}`).join('\n')}` : `${m}: rules, levels, 450 random levels, files and imports are fine`) }
  if (!list.length) console.log('There are no modules yet. Make one with npm run game:new')
  else { console.log('Checking types and style ...'); good = run('npx tsc --noEmit') && run(`npx eslint ${id ? `modules/${id}` : 'modules'} --max-warnings 0`) && good }
  if (!good) stop('Not ready yet. Fix the points above and run it again.')
  console.log('\nAll checks passed. What no program can check: play every level yourself, on a computer and on a phone.\n')
} else if (command === 'topics') {
  const taken = new Set([...gameById.values()].map((g) => g.topic))
  for (const [t, { unit, topic: x }] of topicById) console.log(`${taken.has(t) ? ' ' : '*'} ${t.padEnd(64)} ${unit.name}: ${x.name}`)
  console.log('\n* has no game of the usual kind yet')
} else stop('Commands: new, test, topics')
