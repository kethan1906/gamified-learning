/** The register of topic games. To add one: write its rules in this folder, add it here, and give it a scene in src/topic/scenes. */
import { GAMES as DRIVEN } from '../jeeverse'
import { rng } from '../random'
import { cell, gene, heart } from './biology'
import { leap, molecule } from './chemistry'
import { dropzone } from './dropzone'
import { drone, slope } from './mathematics'
import { arc, circuit, field, lens, orbit } from './physics'
import { kidney, reader } from './life'
import { photo, vault } from './modern'
import { bank, beam, loop, pendulum } from './motion'
import { bath, bead, crane, kepler, race, skate, span, venturi, wall, weigh, wire } from './bodies'
import { buffer, dock, ramp, ring, scales, shop, yard } from './mechanics'
import { balance, capbank, coil, flux, grid, induce, jockey, loads, magsort, meter, puller, radio, rescue, volts } from './electric'
import { beats, blend, bounce, engine, piston, squeeze, strings, swarm } from './heat'
import { bind, ewave, fibre, foil, gauge, mirror, polar, rect, scope, slits, tube, zener } from './light'
import { boiling, formula, gibbs, grams, hess, hotel, ladder, mos, orbital, react } from './matterlab'
import { hill, icy, ions, pushpull, rates, steady, titre, trade, vapour } from './solutions'
import { ash, cleaner, dion, pblock, rare, salts, seats, split, trends } from './elements'
import { auction, depot, dye, flip, isomers, life, route, shelter, traffic, twist } from './organic'
import { crossing, machine, match, pascal, podium, roots, spin, stairs, venn, warp } from './algebra'
import { biggest, bridge, evened, factory, flow, hoop, laser, skybridge, unwind } from './calculus'
import { battery, dose } from './reactions'
import { area, conic } from './space'
import type { Difficulty, Level, TopicGame } from './types'

export * from './types'
/** The weekly cup counts through this list, so new games go at the end. */
export const TOPIC_GAMES: TopicGame[] = [arc, orbit, field, circuit, lens, molecule, leap, slope, drone, cell, heart, gene, loop, bank, pendulum, beam, photo, vault, battery, dose, conic, area, reader, kidney,
  scales, shop, ring, dock, ramp, buffer, yard, crane, span, race, skate, weigh, kepler, wire, venturi, bead, bath, wall,
  piston, squeeze, engine, swarm, blend, bounce, strings, beats, balance, flux, volts, capbank, puller, loads, jockey, coil, meter, magsort, induce, radio, grid, rescue,
  mirror, fibre, scope, slits, polar, ewave, foil, bind, rect, zener, gauge, tube,
  grams, react, formula, orbital, hotel, ladder, mos, boiling, hess, gibbs, vapour, icy, pushpull, steady, trade, ions, rates, hill, titre,
  trends, pblock, dion, rare, seats, split, cleaner, ash, salts, isomers, shelter, twist, depot, traffic, flip, auction, route, dye, life,
  venn, machine, spin, roots, warp, crossing, podium, pascal, stairs, match, bridge, biggest, unwind, flow, laser, hoop, skybridge, evened, factory]
/** Played live instead of with set values. They are listed as a further game of their topic. */
export const ACTION_GAMES: TopicGame[] = [dropzone as unknown as TopicGame]
export const gameById = new Map([...TOPIC_GAMES, ...ACTION_GAMES].map((g) => [g.id, g]))
export const levelOf = (gameId: string, levelId: string) => gameById.get(gameId)?.levels.find((l) => l.id === levelId)

/** Topics taught by the driving, river and laboratory games. */
const ORIGINAL: Record<string, { game: (typeof DRIVEN)[number]['id']; tagline: string }> = {
  'kinematics.motion-in-a-straight-line': { game: 'velocity', tagline: 'Hold a velocity on the road and read your own graphs.' }, 'kinematics.uniform-acceleration': { game: 'acceleration', tagline: 'Launch through the gates and brake to a painted line.' }, 'kinematics.relative-velocity': { game: 'river', tagline: 'Cross a river that pushes back.' },
  'equilibrium.acids-bases-and-neutralisation': { game: 'lab', tagline: 'Neutralise a beaker mole for mole.' }, 'equilibrium.solubility-product': { game: 'lab', tagline: 'Make golden rain from two clear solutions.' }, 'solutions.concentration-and-dilution': { game: 'lab', tagline: 'Dilute a blue solution to a target.' }, 'chem-thermo.enthalpy-and-calorimetry': { game: 'lab', tagline: 'Build a hot pack and a cold pack.' },
}
export interface LiveGame { id: string; name: string; to: string; tagline: string; topicGame: boolean }
/** Every topic that can be played today. A topic that is not here has a design and no game yet, and the site says so. */
export const LIVE: Record<string, LiveGame> = {
  ...Object.fromEntries(Object.entries(ORIGINAL).map(([topic, { game, tagline }]) => { const g = DRIVEN.find((x) => x.id === game)!; return [topic, { id: g.id, name: g.name, to: `/play/${g.id}`, tagline, topicGame: false }] })),
  ...Object.fromEntries(TOPIC_GAMES.map((g) => [g.topic, { id: g.id, name: g.name, to: `/play/${g.id}`, tagline: g.tagline, topicGame: true }])),
}

/** Further games of a topic that has one already. */
export const MORE: Record<string, LiveGame[]> = Object.fromEntries(ACTION_GAMES.map((g) => [g.topic, [{ id: g.id, name: g.name, to: `/play/${g.id}`, tagline: g.tagline, topicGame: true }]]))
export const gamesOf = (topic: string): LiveGame[] => [...(LIVE[topic] ? [LIVE[topic]] : []), ...(MORE[topic] ?? [])]

/** Is this a move the controls could have made? Everything a client sends goes through here before it is judged. */
export const legalMove = (g: TopicGame, level: Level<unknown>, move: number[]) => {
  if (g.legal) return g.legal(level.data, move)
  const controls = g.controls(level.data)
  return move.length === controls.length && controls.every((c, i) => Number.isFinite(move[i]) && (c.kind === 'pick' ? Number.isInteger(move[i]) && move[i] >= 0 && move[i] < c.options.length : move[i] >= c.min - 1e-9 && move[i] <= c.max + 1e-9))
}

/** Later tries and hints cost something, so thinking first pays more than trying everything. */
export const TRIES = [1, 0.85, 0.7, 0.35]
/** The worked solution is shown when the level is solved or after this many tries. A later success is worth much less. */
export const REVEAL_AFTER = 3
export const HINT_COST = 10
export const finalScore = (raw: number, tries: number, hints: number) => Math.max(0, Math.round(raw * TRIES[Math.min(tries, TRIES.length) - 1] - hints * HINT_COST))
export const levelXp = (score: number, difficulty: Difficulty) => Math.round(score * [0.3, 0.45, 0.6][difficulty - 1])
export const seededLevel = (g: TopicGame, seed: string, difficulty: Difficulty) => ({ ...g.make(rng(seed), difficulty), id: `${g.id}-x` })
