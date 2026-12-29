/** The player's save. Guests keep it on the device; signed-in players also keep it on the server. */
import type { GameProgress } from '../../../shared/types'
import { deriveProgress, EMPTY_SAVE, GAMES, medalFor, mergeSaves, type MissionId, type Progress, type Save } from '../../../shared/jeeverse'
import { Store, useStore } from './store'

interface LocalSave extends Save { owner: number | null; name: string }
const store = new Store<LocalSave>({ ...EMPTY_SAVE, owner: null, name: 'Guest' }, 'jeeverse-save')
const STATIC = import.meta.env.VITE_JEEVERSE_STATIC === '1'

export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

const send = async (save: Save): Promise<Save | null> => {
  if (STATIC) return null
  try {
    // In batches, so a long guest history stays under the request size limit.
    let latest: Save | null = null
    for (let i = 0; i === 0 || i < Math.max(save.runs.length, save.solved.length); i += 60) {
      const res = await fetch('/api/missions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ runs: save.runs.slice(i, i + 60), solved: save.solved.slice(i, i + 60) }) })
      if (!res.ok) return null
      latest = await res.json()
    }
    return latest
  } catch { return null }
}

/** Called when the session is known. A guest's save joins the account; another account's save never does. */
export const connect = async (user: { id: number; name: string } | null) => {
  const local = store.get()
  if (!user) {
    if (local.owner !== null) store.set({ ...EMPTY_SAVE, owner: null, name: 'Guest' })
    return
  }
  const mine = local.owner === null || local.owner === user.id ? { runs: local.runs, solved: local.solved } : EMPTY_SAVE
  store.set({ ...mine, owner: user.id, name: user.name })
  const remote = await send(mine)
  if (remote && store.get().owner === user.id) store.set((now) => ({ ...now, ...mergeSaves(now, remote) }))
}

export const clearSave = () => store.set((s) => ({ ...s, ...EMPTY_SAVE }))

const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
const push = (part: Save) => { if (store.get().owner !== null) void send(part) }

export interface Reward { xp: number; before: Progress; after: Progress }
const change = (part: Save): Reward => {
  const before = deriveProgress(store.get(), today())
  store.set((s) => ({ ...s, ...mergeSaves(s, part) }))
  const after = deriveProgress(store.get(), today())
  push(part)
  return { xp: after.xp - before.xp, before, after }
}
export const recordRun = (mission: MissionId, score: number, time: number) =>
  change({ runs: [{ id: id(), mission, score: Math.round(score), time: Math.round(time * 100) / 100, day: today(), at: new Date().toISOString() }], solved: [] })
export const recordSolved = (question: string) => (store.get().solved.some((q) => q.question === question) ? null : change({ runs: [], solved: [{ question, day: today() }] }))

/** Best scores in the same form as those of the other games. A mission counts as solved from bronze upwards. */
export const missionGames = ({ runs }: Save): GameProgress[] => GAMES.map((g) => ({ game: g.id, levels: Object.fromEntries(g.missions.flatMap((m) => { const mine = runs.filter((r) => r.mission === m), best = Math.max(0, ...mine.map((r) => r.score)); return mine.length ? [[m, { best, solved: medalFor(best) !== null, plays: mine.length }]] : [] })) }))
export const useSave = () => useStore(store)
export const useProgress = () => deriveProgress(useSave(), today())
