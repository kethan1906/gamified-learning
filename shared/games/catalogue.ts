/**
 * Names, topics and levels of every game, without the rules. Pages that only list games use this, so that the rules of
 * 134 games are downloaded when somebody plays, not when somebody signs in. `npm run catalogue` writes the data from
 * the games themselves, and a test fails when the two differ.
 */
import { content, gameHidden, watch } from '../content'
import { GAMES as DRIVEN } from '../jeeverse'
import data from './catalogue.json'
import type { Difficulty } from './types'

export interface GameInfo { id: string; name: string; topic: string; tagline: string; levels: { id: string; title: string; difficulty: Difficulty }[] }
export const TOPIC_LIST = data.topic as GameInfo[]
export const ACTION_LIST = data.action as GameInfo[]
export const infoById = new Map([...TOPIC_LIST, ...ACTION_LIST].map((g) => [g.id, g]))
export const levelInfo = (game: string, level: string) => infoById.get(game)?.levels.find((l) => l.id === level)

/** Topics taught by the driving, river and laboratory games. */
const ORIGINAL: Record<string, { game: (typeof DRIVEN)[number]['id']; tagline: string }> = {
  'kinematics.motion-in-a-straight-line': { game: 'velocity', tagline: 'Hold a velocity on the road and read your own graphs.' }, 'kinematics.uniform-acceleration': { game: 'acceleration', tagline: 'Launch through the gates and brake to a painted line.' }, 'kinematics.relative-velocity': { game: 'river', tagline: 'Cross a river that pushes back.' },
  'equilibrium.acids-bases-and-neutralisation': { game: 'lab', tagline: 'Neutralise a beaker mole for mole.' }, 'equilibrium.solubility-product': { game: 'lab', tagline: 'Make golden rain from two clear solutions.' }, 'solutions.concentration-and-dilution': { game: 'lab', tagline: 'Dilute a blue solution to a target.' }, 'chem-thermo.enthalpy-and-calorimetry': { game: 'lab', tagline: 'Build a hot pack and a cold pack.' },
}
export interface LiveGame { id: string; name: string; to: string; tagline: string; topicGame: boolean }
/** Every topic that can be played today. A topic that is not here has a design and no game yet, and the site says so. */
export const LIVE: Record<string, LiveGame> = {
  ...Object.fromEntries(Object.entries(ORIGINAL).map(([topic, { game, tagline }]) => { const g = DRIVEN.find((x) => x.id === game)!; return [topic, { id: g.id, name: g.name, to: `/play/${g.id}`, tagline, topicGame: false }] })),
}
const entry = (g: GameInfo): LiveGame => ({ id: g.id, name: g.name, to: `/play/${g.id}`, tagline: g.tagline, topicGame: true })

/** Further games of a topic that has one already. The first game of a topic is the one its page shows large. */
export const MORE: Record<string, LiveGame[]> = {}
for (const g of [...TOPIC_LIST, ...ACTION_LIST]) if (LIVE[g.topic] || ACTION_LIST.includes(g)) (MORE[g.topic] ??= []).push(entry(g)); else LIVE[g.topic] = entry(g)
/** The games of a topic that students can open. */
export const gamesOf = (topic: string): LiveGame[] => [...(LIVE[topic] ? [LIVE[topic]] : []), ...(MORE[topic] ?? [])].filter((g) => !gameHidden(g.id))

/** The driving, river and laboratory games are listed by name only; their missions live in src/jeeverse. */
export const ALL_GAMES: { id: string; name: string; tagline: string; topic: string; levels: GameInfo['levels'] }[] = [...TOPIC_LIST, ...ACTION_LIST, ...DRIVEN.map((d) => { const [topic, g] = Object.entries(LIVE).find(([, x]) => x.id === d.id)!; return { id: d.id as string, name: g.name, tagline: g.tagline, topic, levels: [] } })]
export const categoryOf = (game: string) => content().games.find((g) => g.id === game)?.category ?? null

/* What admins changed: names, the line below the name, and levels that are switched off. */
const listed = [...Object.values(LIVE), ...Object.values(MORE).flat(), ...ALL_GAMES], builtIn = listed.map((g) => ({ g, name: g.name, tagline: g.tagline })), levels = [...infoById.values()].map((g) => ({ g, all: g.levels }))
watch((c) => {
  const edits = new Map(c.games.map((g) => [g.id, g]))
  for (const { g, name, tagline } of builtIn) { const e = edits.get(g.id); g.name = e?.name ?? name; g.tagline = e?.tagline ?? tagline }
  for (const { g, all } of levels) { const off = edits.get(g.id)?.levelsOff; g.levels = off?.length ? all.filter((l) => !off.includes(l.id)) : all }
})
/** Games that students can open now. */
export const openGames = () => [...TOPIC_LIST, ...ACTION_LIST].filter((g) => !gameHidden(g.id))
