/** Checks one game module on its own, without the rest of the site. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { legalMove, seededLevel, type TopicGame } from '../shared/games'
import { topicById } from '../shared/syllabus'

/** What a module may use. Everything else belongs to the site and may change without a warning. */
const MAY_USE: Record<'rules.ts' | 'other', RegExp> = { 'rules.ts': /^(\.\/|\.\.\/\.\.\/shared\/(games\/(kit|types)|random)$)/, other: /^(three($|\/)|\.\/|\.\.\/\.\.\/shared\/|\.\.\/\.\.\/src\/topic\/(diorama$|scenes\/))/ }
const FORBIDDEN: [RegExp, string][] = [
  [/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b/, 'talks to a network'], [/\b(localStorage|sessionStorage|indexedDB)\b|document\.cookie/, 'reads or stores data in the browser'],
  [/\beval\s*\(|new Function\b|\bprocess\b|\brequire\s*\(/, 'runs code from text or uses the server'], [/innerHTML|outerHTML|insertAdjacentHTML|document\.write/, 'writes HTML by hand'], [/https?:\/\//, 'loads something from the internet'],
]
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')

/** Everything that can be checked without a screen. Returns what is wrong, in words. */
export const checkModule = async (folder: string, id: string): Promise<string[]> => {
  const wrong: string[] = [], say = (ok: boolean, text: string) => { if (!ok) wrong.push(text) }, at = (name: string) => path.join(folder, name)
  for (const file of ['rules.ts', 'scene.ts', 'cover.webp', 'NOTES.md']) if (!existsSync(at(file))) wrong.push(`${file} is missing.`)
  if (wrong.length) return wrong
  const files = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)), size = files.reduce((s, file) => s + statSync(file).size, 0)
  say(size < 1_500_000, `The folder is ${(size / 1e6).toFixed(1)} MB. Keep it under 1.5 MB, or phones wait too long.`)
  const cover = readFileSync(at('cover.webp')); say(cover.toString('latin1', 0, 4) === 'RIFF' && cover.toString('latin1', 8, 12) === 'WEBP', 'cover.webp is not a WebP picture.'); say(cover.length < 120_000, 'cover.webp is larger than 120 KB.')
  for (const file of files) {
    const name = path.relative(folder, file)
    if (!/\.(ts|tsx|webp|glb|md)$/.test(name)) { wrong.push(`${name}: only .ts, .tsx, .webp, .glb and .md files belong in a module.`); continue }
    if (!/\.tsx?$/.test(name)) continue
    const text = code(readFileSync(file, 'utf8'))
    for (const [, from] of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) say(MAY_USE[name === 'rules.ts' ? 'rules.ts' : 'other'].test(from), `${name} uses "${from}". ${name === 'rules.ts' ? 'Rules may use only shared/games/kit, shared/games/types, shared/random and files in this folder.' : 'A scene may use three, src/topic/diorama, src/topic/scenes, shared and files in this folder.'}`)
    for (const [bad, does] of FORBIDDEN) say(!bad.test(text), `${name} ${does}. A game must not.`)
    say(name === 'scene.ts' || !/Math\.random|Date\.now|new Date/.test(text), `${name} uses Math.random or the clock. Use the \`r\` that make() gets, so that both players of a match get the same level.`)
  }
  if (wrong.length) return wrong

  const g = (await import(pathToFileURL(at('rules.ts')).href) as { default?: TopicGame }).default
  if (!g?.levels) return ['rules.ts must export the game as default.']
  say(/export const scene\b/.test(readFileSync(at('scene.ts'), 'utf8')), 'scene.ts must export a const named `scene`.')
  say(g.id === id, `The id in rules.ts is "${g.id}", but the folder is "${id}". They must be the same.`); say(topicById.has(g.topic), `The topic "${g.topic}" is not in the syllabus.`)
  say(g.name.length >= 3 && g.name.length <= 40, 'The name needs 3 to 40 characters.'); say(g.tagline.length >= 10 && g.tagline.length <= 160, 'The tagline needs 10 to 160 characters.')
  for (const part of ['goals', 'ideas', 'how', 'formulas'] as const) say(g[part].length > 0, `${part} is empty.`)
  say(g.levels.length >= 5, `There are ${g.levels.length} levels. At least five are needed.`); say(new Set(g.levels.map((l) => l.id)).size === g.levels.length, 'Two levels have the same id.')
  say(g.levels.every((l) => l.id.startsWith(`${g.id}-`)), `Every level id must start with "${g.id}-".`)
  for (const l of g.levels) {
    const v = g.judge(l.data, l.solution), idle = g.controls(l.data).map((c) => c.start)
    say(legalMove(g, l, l.solution), `Level "${l.title}": the solution ${l.solution.join(', ')} cannot be set with the controls.`); say(v.score >= 95, `Level "${l.title}": its own solution scores only ${v.score}.`); say(v.lines.length > 1, `Level "${l.title}": the worked solution needs at least two lines.`)
    say(!legalMove(g, l, idle) || !g.judge(l.data, idle).solved, `Level "${l.title}" is solved before the student does anything. Change where a control starts.`)
    say(l.brief.length > 5 && l.hint.length > 5, `Level "${l.title}" needs a task and a hint.`)
  }
  // Matches and the cup make their own levels, so each of these must be solvable too, and come out the same twice.
  random: for (const d of [1, 2, 3] as const) for (let i = 0; i < 150; i++) {
    const l = seededLevel(g, `check-${i}`, d), v = legalMove(g, l, l.solution) ? g.judge(l.data, l.solution).score : -1
    if (v < 90) { wrong.push(`make() gave a level of difficulty ${d} that ${v < 0 ? 'cannot be solved with the controls' : `scores only ${v} with its own solution`}: ${JSON.stringify(l.data)}`); break random }
    if (JSON.stringify(seededLevel(g, `check-${i}`, d)) !== JSON.stringify(l)) { wrong.push('make() gives a different level for the same start. Use only `r` for chance.'); break random }
  }
  return wrong
}
