/** Messages between the browser and the match server, and the rules both sides need. */
import type { Verdict } from './games/types'

export type Mode = 'arena' | 'duel'
export const MODES: Record<Mode, { name: string; text: string; max: number }> = {
  arena: { name: 'Answer Arena', text: 'Run to the pad with the right answer in a shared 3D arena.', max: 12 },
  duel: { name: 'Game Duel', text: 'Everyone gets the same game levels at the same time.', max: 12 },
}
export const CLASS_MAX = 40
export const ARENA = { radius: 17, speed: 8.5, pad: 3.6, bodies: 0.9, tick: 50 }
/** Pads A to D. */
export const PADS = [[-9, -6], [9, -6], [-9, 7], [9, 7]] as const
export const padAt = (x: number, z: number) => PADS.findIndex(([px, pz]) => Math.hypot(x - px, z - pz) <= ARENA.pad)
export const walk = (p: { x: number; z: number }, dx: number, dz: number, dt: number) => {
  const n = Math.max(1, Math.hypot(dx, dz)), x = p.x + dx / n * ARENA.speed * dt, z = p.z + dz / n * ARENA.speed * dt, far = Math.hypot(x, z), k = far > ARENA.radius ? ARENA.radius / far : 1
  return { x: x * k, z: z * k }
}

export interface RoomPlayer { id: number; name: string; avatar: string; rating: number; team: 0 | 1 | null; ready: boolean; online: boolean; score: number; host: boolean }
export interface RoomInfo { code: string; mode: Mode; subject: string; title: string; ranked: boolean; teams: boolean; classroom: boolean; phase: 'lobby' | 'countdown' | 'round' | 'reveal' | 'over'; round: number; rounds: number; players: RoomPlayer[]; you: number }
export interface Standing { id: number; name: string; avatar: string; team: 0 | 1 | null; score: number; place: number; right: number; xp: number; ratingChange: number }

export type ClientMessage =
  | { t: 'create'; mode: Mode; subject: string; teams: boolean; classroom: boolean; classId?: number | null }
  | { t: 'join'; code: string } | { t: 'quick'; mode: Mode; subject: string } | { t: 'cancel' }
  | { t: 'ready'; on: boolean } | { t: 'team'; team: 0 | 1 } | { t: 'start' } | { t: 'leave' } | { t: 'again' }
  | { t: 'walk'; dx: number; dz: number } | { t: 'move'; move: number[] } | { t: 'invite'; friend: number } | { t: 'ping'; at: number }
export type ServerMessage =
  | { t: 'hello'; you: number } | { t: 'error'; message: string } | { t: 'waiting'; since: number; players: number } | { t: 'idle' }
  | { t: 'room'; room: RoomInfo }
  /** Positions in the arena: player id, x, z. */
  | { t: 'at'; list: [number, number, number][] }
  | { t: 'count'; endsAt: number; now: number }
  | { t: 'question'; round: number; prompt: string; options: string[]; unit: string; endsAt: number; now: number }
  | { t: 'reveal'; round: number; answer: number; explanation: string; picks: [number, number][]; gained: [number, number][] }
  | { t: 'level'; round: number; game: string; seed: string; difficulty: 1 | 2 | 3; endsAt: number; now: number; tries: number; score: number; done: boolean }
  | { t: 'verdict'; round: number; verdict: Verdict; tries: number; score: number; done: boolean }
  /** How others are doing in a duel: id, tries, finished. Never their answers. */
  | { t: 'others'; list: [number, number, boolean][] }
  | { t: 'solution'; round: number; lines: string[]; solution: number[]; gained: [number, number][] }
  | { t: 'over'; table: Standing[]; teams: [number, number] | null }
  | { t: 'invited'; from: string; code: string; title: string } | { t: 'pong'; at: number }
