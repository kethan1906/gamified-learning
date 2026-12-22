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
] as const

export type BadgeId = (typeof BADGES)[number]['id']
