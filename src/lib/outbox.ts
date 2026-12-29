/**
 * Answers of a timed paper on their way to the server. Each one is kept on this device until the server has it, so a
 * dropped connection, a closed tab or a reload loses nothing. They are sent one after another, so an older answer can
 * never arrive last and replace a newer one.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Response } from '../../shared/types'
import { api, ApiError } from './api'

export type Pending = Record<string, Response>
const key = (paper: number) => `jeeverse-paper-${paper}`
export const loadPending = (paper: number): Pending => { try { return JSON.parse(localStorage.getItem(key(paper)) ?? '{}') as Pending } catch { return {} } }
export const dropPending = (paper: number) => store(paper, {})
const store = (paper: number, box: Pending) => { try { if (Object.keys(box).length) localStorage.setItem(key(paper), JSON.stringify(box)); else localStorage.removeItem(key(paper)) } catch { /* private windows may refuse; the answers are still sent */ } }

export const useOutbox = (paper: number, on: { closed: () => void; refused: (question: string, message: string) => void }) => {
  const box = useRef<Pending>(loadPending(paper)), busy = useRef(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined), act = useRef(on), [state, setState] = useState<'saved' | 'saving' | 'offline'>('saved')
  useEffect(() => { act.current = on })
  const flush = useCallback(async () => {
    if (busy.current) return
    busy.current = true; clearTimeout(timer.current)
    for (let next = Object.entries(box.current)[0]; next; next = Object.entries(box.current)[0]) {
      const [question, r] = next
      setState((s) => (s === 'offline' ? s : 'saving'))
      try { await api.respond(paper, question, r) } catch (e) {
        const status = e instanceof ApiError ? e.status : 0
        if (status === 0 || status === 429 || status >= 500) { setState('offline'); timer.current = setTimeout(() => void flush(), 4000); break }
        if (status === 409) { box.current = {}; store(paper, {}); act.current.closed(); break }
        if (status === 401) { setState('offline'); break }
        act.current.refused(question, (e as Error).message)
      }
      // A newer answer to the same question may have come in while this one was on its way.
      if (box.current[question] === r) delete box.current[question]
      store(paper, box.current)
    }
    if (!Object.keys(box.current).length) setState('saved')
    busy.current = false
  }, [paper])
  useEffect(() => { const f = () => void flush(); f(); addEventListener('online', f); return () => { removeEventListener('online', f); clearTimeout(timer.current) } }, [flush])
  return {
    state,
    put: (question: string, r: Response) => { box.current = { ...box.current, [question]: r }; store(paper, box.current); void flush() },
    waiting: () => box.current,
    clear: () => { box.current = {}; store(paper, {}); setState('saved') },
  }
}
