/** Levels, badges and XP values, used by the server to award them and by the client to show them. */

export type Difficulty = 'easy' | 'medium' | 'hard'

export const XP: Record<Difficulty, number> = { easy: 10, medium: 20, hard: 30 }
export const DAILY_BONUS = 25

export const LEVELS = [
  { level: 1, name: 'Novice Explorer', xp: 0 },
  { level: 2, name: 'Curious Learner', xp: 150 },
  { level: 3, name: 'Sharp Scholar', xp: 500 },
  { level: 4, name: 'Master Mentor', xp: 1000 },
  { level: 5, name: 'Grand Master', xp: 1600 },
  { level: 6, name: 'Pathbreaker', xp: 3000 },
  { level: 7, name: 'Polymath', xp: 5500 },
  { level: 8, name: 'Luminary', xp: 9000 },
] as const

export const levelFor = (xp: number) => LEVELS.findLast((l) => xp >= l.xp) ?? LEVELS[0]

/** Position inside the current level: XP still needed and percentage of the way to the next level. */
export const levelProgress = (xp: number) => {
  const current = levelFor(xp)
  const next = LEVELS.find((l) => l.xp > xp)
  if (!next) return { current, next: null, needed: 0, percent: 100 }
  return { current, next, needed: next.xp - xp, percent: Math.floor(((xp - current.xp) / (next.xp - current.xp)) * 100) }
}

export const BADGES = [
  { id: 'first-steps', name: 'First Steps', how: 'Finish your first quiz' },
  { id: 'quick-learner', name: 'Quick Learner', how: 'Finish 5 quizzes' },
  { id: 'master-mind', name: 'Master Mind', how: 'Get every question right in a chapter quiz' },
  { id: 'all-rounder', name: 'All-Rounder', how: 'Finish a quiz in Physics, Chemistry, Biology and Mathematics' },
  { id: 'exam-ready', name: 'Exam Ready', how: 'Score 75% or more on a NEET paper' },
  { id: 'on-fire', name: 'On Fire', how: 'Keep a 3-day streak' },
  { id: 'week-warrior', name: 'Week Warrior', how: 'Keep a 7-day streak' },
  { id: 'daily-hero', name: 'Daily Hero', how: 'Finish 5 daily missions' },
  { id: 'player-one', name: 'Player One', how: 'Solve a level of a topic game' },
  { id: 'map-maker', name: 'Map Maker', how: 'Solve a level in 6 different topic games' },
  { id: 'rival', name: 'Worthy Rival', how: 'Win a multiplayer match' },
  { id: 'cup-runner', name: 'Cup Runner', how: 'Score 80 or more in 5 rounds of the weekly cup' },
] as const

export type BadgeId = (typeof BADGES)[number]['id']

/* ---------- rewards outside the chapter quizzes ---------- */
export const ANSWER_XP: Record<Difficulty, number> = { easy: 3, medium: 5, hard: 8 }
export const REVISION_XP = 4
export const COIN_RATE = 10          // one coin for every ten XP
export const DAILY_GOALS = [30, 60, 120] as const
/** Days until a question comes back, by how many times in a row it was right. */
export const REVISION_GAPS = [1, 3, 7, 16, 35]

export const AVATAR_COLORS = [
  { id: 'sun', color: '#ffe66b', coins: 0 }, { id: 'sky', color: '#5db4ef', coins: 0 }, { id: 'leaf', color: '#7ed08a', coins: 0 }, { id: 'coral', color: '#ff8f6b', coins: 0 },
  { id: 'violet', color: '#a98bf0', coins: 30 }, { id: 'mint', color: '#6fe0c8', coins: 30 }, { id: 'rose', color: '#ff7fa8', coins: 60 }, { id: 'snow', color: '#f4f6f8', coins: 100 },
] as const
export const AVATAR_HATS = [
  { id: 'none', name: 'No hat', coins: 0 }, { id: 'cap', name: 'Cap', coins: 20 }, { id: 'cone', name: 'Party cone', coins: 40 }, { id: 'halo', name: 'Electron ring', coins: 80 }, { id: 'crown', name: 'Crown', coins: 150 },
] as const
/** Stored as "color:hat". */
export const readAvatar = (value: string) => { const [c, h] = value.split(':'); return { color: AVATAR_COLORS.find((x) => x.id === c) ?? AVATAR_COLORS[0], hat: AVATAR_HATS.find((x) => x.id === h) ?? AVATAR_HATS[0] } }
