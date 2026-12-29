/**
 * Names, topics and levels of every game, without the rules. Pages that only list games use this, so that the rules of
 * 134 games are downloaded when somebody plays, not when somebody signs in. `npm run catalogue` writes the data from
 * the games themselves, and a test fails when the two differ.
 */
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
  ...Object.fromEntries(TOPIC_LIST.map((g) => [g.topic, { id: g.id, name: g.name, to: `/play/${g.id}`, tagline: g.tagline, topicGame: true }])),
}

/** Further games of a topic that has one already. */
export const MORE: Record<string, LiveGame[]> = Object.fromEntries(ACTION_LIST.map((g) => [g.topic, [{ id: g.id, name: g.name, to: `/play/${g.id}`, tagline: g.tagline, topicGame: true }]]))
export const gamesOf = (topic: string): LiveGame[] => [...(LIVE[topic] ? [LIVE[topic]] : []), ...(MORE[topic] ?? [])]
