import type { MissionId } from '../../../shared/jeeverse'
import type { Result } from '../sim/types'
import type { Vec } from '../sim/river'
import type { Controls } from './input'
import type { Stage } from './stage'

export type Tone = 'good' | 'warn' | 'bad' | 'plain'
/** What the overlay draws. Rebuilt from the simulation about twelve times a second. */
export interface Hud {
  phase: 'count' | 'play' | 'done'
  count: string
  task: string
  speed: { value: number; max: number; target: [number, number] | null }
  stats: { label: string; value: string; tone?: Tone }[]
  flash: { id: number; text: string; tone: Tone } | null
  progress: number
  live: { label: string; unit: string; points: [number, number][]; target: [number, number][] | null; max: number; min?: number }[]
  vectors?: { water: Vec; current: Vec }
  heading?: number
}

export interface Game {
  readonly stage: Stage
  readonly controls: Controls
  update: (dt: number) => void
  render: (dt: number) => void
  hud: () => Hud
  mute: () => void
  dispose: () => void
}
export interface GameOptions { mission: MissionId; setup: number[]; stage: Stage; controls: Controls; onDone: (result: Result) => void }
export const STEP = 1 / 120
