/** JEEVERSE missions and progression. The same pure rules run in the browser (guests) and on the server (accounts). */

export const GAMES = [
  { id: 'velocity', world: 'physics', name: 'Velocity Rush', chapter: 'Motion in a straight line', missions: ['vr1', 'vr4'] },
  { id: 'acceleration', world: 'physics', name: 'Acceleration X', chapter: 'Uniform acceleration', missions: ['vr2', 'vr3'] },
  { id: 'river', world: 'physics', name: 'River Rush', chapter: 'Relative velocity', missions: ['rr1', 'rr2', 'rr3', 'rr4'] },
  { id: 'lab', world: 'chemistry', name: 'Reaction Lab', chapter: 'Solutions and reactions', missions: ['lab1', 'lab2', 'lab3', 'lab4'] },
] as const

export type GameKey = (typeof GAMES)[number]['id']
export type MissionId = (typeof GAMES)[number]['missions'][number]
export type Medal = 'gold' | 'silver' | 'bronze'

export const MISSION_IDS = GAMES.flatMap((g) => g.missions as readonly MissionId[])
export const gameOf = (mission: MissionId) => GAMES.find((g) => (g.missions as readonly string[]).includes(mission))!

/** One finished play of a mission. `id` is made on the device, so sending it twice is harmless. */
export interface Run { id: string; mission: MissionId; score: number; time: number; day: string; at: string }
/** First correct answer to a concept question. */
export interface Solved { question: string; day: string }
export interface Save { runs: Run[]; solved: Solved[] }
export const EMPTY_SAVE: Save = { runs: [], solved: [] }

export const MEDAL_SCORE: Record<Medal, number> = { gold: 85, silver: 70, bronze: 50 }
export const medalFor = (score: number): Medal | null => (score >= 85 ? 'gold' : score >= 70 ? 'silver' : score >= 50 ? 'bronze' : null)

export const QUESTION_XP = 25
export const DAILY_XP = 40
const MEDAL_XP: Record<Medal, number> = { gold: 60, silver: 35, bronze: 15 }

/** XP a mission is worth at a given best score. Replays pay only for improvement, so mastery counts and grinding does not. */
export const missionXp = (score: number) => {
  const medal = medalFor(score)
  return Math.round(score * 0.9) + (medal ? MEDAL_XP[medal] : 0)
}

export const RANKS = ['Rookie', 'Observer', 'Pathfinder', 'Analyst', 'Tactician', 'Specialist', 'Theorist', 'Virtuoso', 'Luminary', 'Legend'] as const
/** Total XP needed to reach a level: 0, 100, 250, 450, 700, ... */
export const xpForLevel = (level: number) => (level <= 1 ? 0 : 25 * (level - 1) * (level + 2))
export const levelAt = (xp: number) => {
  let level = 1
  while (xp >= xpForLevel(level + 1)) level++
  const from = xpForLevel(level)
  const to = xpForLevel(level + 1)
  return { level, rank: RANKS[Math.min(level, RANKS.length) - 1], into: xp - from, span: to - from }
}

export const PAINTS = [
  { id: 'sky', name: 'Sky', color: '#2f8fd0', level: 1 },
  { id: 'carmine', name: 'Carmine', color: '#b3100c', level: 1 },
  { id: 'marigold', name: 'Marigold', color: '#e88a00', level: 2 },
  { id: 'lagoon', name: 'Lagoon', color: '#007a78', level: 3 },
  { id: 'chalk', name: 'Chalk', color: '#d9d6cc', level: 5 },
  { id: 'monsoon', name: 'Monsoon', color: '#28405e', level: 7 },
  { id: 'peacock', name: 'Peacock', color: '#084fbf', level: 9 },
] as const

interface DailyMission { id: string; text: string; goal: number; count: (save: Save, day: string) => number }
const runsOn = (s: Save, day: string) => s.runs.filter((r) => r.day === day)
const inGames = (...ids: GameKey[]) => (r: Run) => ids.includes(gameOf(r.mission).id)
const DAILY_POOL: DailyMission[] = [
  { id: 'medal-any', text: 'Win two medals in any world', goal: 2, count: (s, d) => runsOn(s, d).filter((r) => medalFor(r.score)).length },
  { id: 'silver-river', text: 'Take silver or better on the river', goal: 1, count: (s, d) => runsOn(s, d).filter((r) => inGames('river')(r) && r.score >= 70).length },
  { id: 'gold-any', text: 'Win one gold medal', goal: 1, count: (s, d) => runsOn(s, d).filter((r) => r.score >= 85).length },
  { id: 'solve-2', text: 'Solve two new JEE questions', goal: 2, count: (s, d) => s.solved.filter((q) => q.day === d).length },
  { id: 'lab-1', text: 'Complete a lab experiment', goal: 1, count: (s, d) => runsOn(s, d).filter((r) => inGames('lab')(r) && r.score >= 50).length },
  { id: 'drive-2', text: 'Finish two driving missions', goal: 2, count: (s, d) => runsOn(s, d).filter(inGames('velocity', 'acceleration')).length },
  { id: 'both-worlds', text: 'Play in both worlds', goal: 2, count: (s, d) => new Set(runsOn(s, d).map((r) => gameOf(r.mission).world)).size },
]
/** Three missions a day, the same for everyone on that date. */
export const dailyMissions = (day: string) => {
  const n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000)
  return [0, 2, 4].map((step) => DAILY_POOL[(n + step) % DAILY_POOL.length])
}

const best = (save: Save, mission: MissionId) => save.runs.reduce((top, r) => (r.mission === mission ? Math.max(top, r.score) : top), 0)
const chapterDone = (save: Save, game: GameKey) => GAMES.find((g) => g.id === game)!.missions.every((m) => best(save, m) >= 50)

export const ACHIEVEMENTS: { id: string; name: string; how: string; done: (s: Save, streak: number) => boolean }[] = [
  { id: 'ignition', name: 'Ignition', how: 'Finish your first mission', done: (s) => s.runs.length > 0 },
  { id: 'flatline', name: 'Flat line', how: 'Gold in Constant Velocity', done: (s) => best(s, 'vr1') >= 85 },
  { id: 'torque', name: 'On the slope', how: 'Gold in Constant Acceleration', done: (s) => best(s, 'vr2') >= 85 },
  { id: 'inches', name: 'By inches', how: 'Gold in Braking Point', done: (s) => best(s, 'vr3') >= 85 },
  { id: 'crow', name: 'As the crow flies', how: 'Gold in Distance vs Displacement', done: (s) => best(s, 'vr4') >= 85 },
  { id: 'ferry', name: 'No drift', how: 'Gold in Shortest Time vs Path', done: (s) => best(s, 'rr3') >= 85 },
  { id: 'neutral', name: 'Perfectly neutral', how: 'Gold in Neutralisation', done: (s) => best(s, 'lab1') >= 85 },
  { id: 'driver', name: 'Kinematics cleared', how: 'Medal in all four driving missions', done: (s) => chapterDone(s, 'velocity') && chapterDone(s, 'acceleration') },
  { id: 'captain', name: 'River cleared', how: 'Medal in every river mission', done: (s) => chapterDone(s, 'river') },
  { id: 'chemist', name: 'Lab cleared', how: 'Medal in every experiment', done: (s) => chapterDone(s, 'lab') },
  { id: 'solver', name: 'Solver', how: 'Solve 12 JEE questions', done: (s) => s.solved.length >= 12 },
  { id: 'streak3', name: 'Three in a row', how: 'Play on three days running', done: (_s, streak) => streak >= 3 },
]

const nextDay = (day: string, by: number) => new Date(Date.parse(`${day}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10)

export interface Progress {
  xp: number; level: number; rank: string; into: number; span: number; streak: number
  best: Partial<Record<MissionId, { score: number; medal: Medal | null; time: number; plays: number }>>
  unlocked: Record<MissionId, boolean>
  achievements: string[]
  daily: { id: string; text: string; goal: number; have: number; done: boolean }[]
}

/** Everything the lobby shows, worked out from the raw save. Nothing here is stored twice. */
export const deriveProgress = (save: Save, today: string): Progress => {
  const bests: Progress['best'] = {}
  for (const r of save.runs) {
    const b = bests[r.mission]
    bests[r.mission] = !b || r.score > b.score ? { score: r.score, medal: medalFor(r.score), time: r.time, plays: (b?.plays ?? 0) + 1 } : { ...b, plays: b.plays + 1 }
  }
  const days = new Set([...save.runs.map((r) => r.day), ...save.solved.map((q) => q.day)])
  let streak = 0
  for (let d = days.has(today) ? today : nextDay(today, -1); days.has(d); d = nextDay(d, -1)) streak++

  let xp = Object.values(bests).reduce((sum, b) => sum + missionXp(b.score), 0) + save.solved.length * QUESTION_XP
  for (const day of days) xp += dailyMissions(day).filter((m) => m.count(save, day) >= m.goal).length * DAILY_XP

  const unlocked = {} as Progress['unlocked']
  for (const g of GAMES) g.missions.forEach((m, i) => { unlocked[m] = i === 0 || !!bests[g.missions[i - 1]]?.medal })
  return {
    xp, ...levelAt(xp), streak, best: bests, unlocked,
    achievements: ACHIEVEMENTS.filter((a) => a.done(save, streak)).map((a) => a.id),
    daily: dailyMissions(today).map((m) => {
      const have = Math.min(m.goal, m.count(save, today))
      return { id: m.id, text: m.text, goal: m.goal, have, done: have >= m.goal }
    }),
  }
}

/** Union of two saves: used when a guest signs in, and when two devices meet. */
export const mergeSaves = (a: Save, b: Save): Save => ({
  runs: [...new Map([...a.runs, ...b.runs].map((r) => [r.id, r])).values()].sort((x, y) => x.at.localeCompare(y.at)),
  solved: [...new Map([...b.solved, ...a.solved].map((q) => [q.question, q])).values()],
})
