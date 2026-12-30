/** Games that live in a folder of their own. The same checks run with `npm run game:test`. */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { gameById, LIVE, TOPIC_GAMES } from '../shared/games'
import { MORE } from '../shared/games/catalogue'
import { lists, moduleIds, MODULES, ROOT, TEMPLATE } from '../scripts/moduleLists'
import { checkModule } from '../scripts/modules'

describe('game modules', () => {
  test('the template passes its own checks, so a new game starts from something that works', async () => expect(await checkModule(TEMPLATE, 'template')).toEqual([]))
  for (const id of moduleIds()) test(`${id} passes every check`, async () => expect(await checkModule(path.join(MODULES, id), id)).toEqual([]))
  test('the lists match the folders (npm run games)', () => { const l = lists(); expect(readFileSync(path.join(MODULES, 'index.ts'), 'utf8')).toBe(l.index); expect(readFileSync(path.join(MODULES, 'scenes.ts'), 'utf8')).toBe(l.scenes) })
  test('modules come after the games that were there before, and no id is used twice', () => {
    expect(TOPIC_GAMES.slice(0, 133).some((g) => moduleIds().includes(g.id))).toBe(false); expect(gameById.size).toBe(TOPIC_GAMES.length + 1)
    // Every game can be found on the page of its topic: as the first one, or among the others.
    for (const g of TOPIC_GAMES) expect([LIVE[g.topic], ...(MORE[g.topic] ?? [])].some((x) => x?.id === g.id), g.id).toBe(true)
  })
})

describe('the checks catch', () => {
  let folder = ''
  afterEach(() => rmSync(folder, { recursive: true, force: true }))
  /** A copy of the template with one change, inside the project so that its imports still work. */
  const broken = async (file: string, from: string, to: string) => {
    folder = mkdtempSync(path.join(ROOT, 'dev', 'check-')); cpSync(TEMPLATE, folder, { recursive: true })
    const text = readFileSync(path.join(folder, file), 'utf8'); expect(text).toContain(from); writeFileSync(path.join(folder, file), text.replace(from, to))
    return (await checkModule(folder, 'template')).join('\n')
  }
  test.each([
    ['a wrong answer', 'rules.ts', '[d.mass * d.want]', '[d.mass * d.want * 2]', 'its own solution scores only'],
    ['a level that starts solved', 'rules.ts', '200, 1, 10]', '200, 1, 40]', 'solved before the student does anything'],
    ['a topic that does not exist', 'rules.ts', "topic: 'laws.friction'", "topic: 'laws.magic'", 'not in the syllabus'],
    ['chance that both players do not share', 'rules.ts', 'mass: r.int(5, 12) * 4', 'mass: Math.ceil(Math.random() * 9) * 4', 'Math.random'],
    ['a call to the network', 'scene.ts', '  const size =', "  void fetch('/api/session')\n  const size =", 'talks to a network'],
    ['the server or a page', 'scene.ts', "from './rules'", "from './rules'\nimport { api } from '../../src/lib/api'", 'uses "../../src/lib/api"'],
    ['a scene with another name', 'scene.ts', 'export const scene:', 'export const drawing:', 'named `scene`'],
  ])('%s', async (_name, file, from, to, says) => expect(await broken(file, from, to)).toContain(says))
})
