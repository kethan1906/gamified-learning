/** Finds the game modules and writes the two lists that load them. It imports no game, so it also works after a folder was added or removed. */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export const ROOT = path.resolve(import.meta.dirname, '..'), MODULES = path.join(ROOT, 'modules'), TEMPLATE = path.join(ROOT, 'dev', 'game-template')
export const ID = /^[a-z][a-z0-9]{2,19}$/
export const moduleIds = () => readdirSync(MODULES, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()

/** Modules keep their place once they have one, because the weekly cup counts through the list of games. New ones go to the end. */
export const lists = () => {
  const file = path.join(MODULES, 'index.ts'), ids = moduleIds(), before = existsSync(file) ? [...readFileSync(file, 'utf8').matchAll(/from '\.\/([a-z0-9]+)\/rules'/g)].map((m) => m[1]).filter((id) => ids.includes(id)) : []
  const order = [...before, ...ids.filter((id) => !before.includes(id))], note = '// Written by `npm run games`. Do not edit it by hand: run the command again.\n'
  return {
    index: `${note}import type { TopicGame } from '../shared/games/types'\n${order.map((id) => `import ${id} from './${id}/rules'\n`).join('')}\n/** The rules of every game module, for the browser and the server. */\nexport const MODULE_GAMES: TopicGame[] = [${order.join(', ')}]\n`,
    scenes: `${note}\n/** The drawings, each downloaded only when its game is opened. */\nexport const MODULE_SCENES: Record<string, () => Promise<unknown>> = {${order.map((id) => `\n  ${id}: () => import('./${id}/scene').then((m) => m.scene),`).join('')}${order.length ? '\n' : ''}}\n`,
  }
}
export const writeLists = () => { const l = lists(); writeFileSync(path.join(MODULES, 'index.ts'), l.index); writeFileSync(path.join(MODULES, 'scenes.ts'), l.scenes) }

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) writeLists()
