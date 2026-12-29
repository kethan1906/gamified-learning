/** Where everything is. The sidebar, the tab bar and the phone menu are all drawn from this list. */
import { BookOpen, ClipboardList, Gamepad2, House, MessageCircleQuestion, Rocket, RotateCcw, School, Swords, Trophy, Medal, type LucideIcon } from 'lucide-react'

export interface Place { to: string; icon: LucideIcon; label: string; /** Other addresses that belong to it. */ also?: RegExp }
export const HOME: Place = { to: '/home', icon: House, label: 'Dashboard' }
export const SUBJECTS: Place = { to: '/learn', icon: BookOpen, label: 'Subjects', also: /^\/(learn|topic|subjects|chapters)\// }
export const GAMES: Place = { to: '/games', icon: Gamepad2, label: 'Games', also: /^\/break/ }
export const ASK: Place = { to: '/ask', icon: MessageCircleQuestion, label: 'Ask a doubt' }
export const NAV: { title?: string; places: Place[] }[] = [
  { places: [HOME] },
  { title: 'Learn', places: [SUBJECTS, GAMES, { to: '/tests', icon: ClipboardList, label: 'Tests', also: /^\/(paper|quiz)\// }, { to: '/revise', icon: RotateCcw, label: 'Revise' }, ASK] },
  { title: 'Compete', places: [{ to: '/cup', icon: Trophy, label: 'Weekly cup' }, { to: '/multiplayer', icon: Swords, label: 'Multiplayer' }, { to: '/leaderboard', icon: Medal, label: 'Leaderboard' }] },
  { title: 'More', places: [{ to: '/classrooms', icon: School, label: 'Classrooms' }, { to: '/missions', icon: Rocket, label: 'Driving and lab' }] },
]
export const isAt = (p: Place, path: string) => path === p.to || Boolean(p.also?.test(path)) || path.startsWith(`${p.to}/`)
