/**
 * What admins changed about games and the syllabus, laid over the built-in material. The server loads it from the
 * database, the browser from /api/content, and both hand it to `setContent`. The files that own a list (syllabus.ts,
 * games/catalogue.ts, games/index.ts) watch it, go back to their built-in state and apply it. So every page that reads
 * those lists shows the changes, and taking a change back always restores what is in the code.
 */
import type { ClassLevel, Exam, SubjectId } from './syllabus'

export interface UnitEdit { id: string; subject: SubjectId; name: string; exams: Exam[]; hidden: boolean; added: boolean }
export interface TopicEdit { id: string; unit: string; name: string; hidden: boolean; added: boolean; classLevel: ClassLevel | null }
/** Null means: as in the code. */
export interface GameEdit { id: string; name: string | null; tagline: string | null; how: string[] | null; hidden: boolean; category: number | null; levelsOff: string[] }
export interface SiteContent { subjects: { id: SubjectId; name: string }[]; units: UnitEdit[]; topics: TopicEdit[]; games: GameEdit[]; categories: { id: number; name: string }[] }

export const NOTHING: SiteContent = { subjects: [], units: [], topics: [], games: [], categories: [] }
let current = NOTHING
const watchers: ((c: SiteContent) => void)[] = []
export const content = () => current
export const watch = (apply: (c: SiteContent) => void) => { watchers.push(apply); apply(current) }
export const setContent = (c: SiteContent) => { current = c; for (const apply of watchers) apply(c) }

export const gameHidden = (id: string) => current.games.some((g) => g.id === id && g.hidden)
export const levelOff = (game: string, level: string) => current.games.some((g) => g.id === game && g.levelsOff.includes(level))
