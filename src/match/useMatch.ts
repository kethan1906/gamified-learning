/** The line to the match server, and everything it has told us. Reconnects by itself and lands back in the same match. */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ClientMessage, RoomInfo, ServerMessage, Standing } from '../../shared/match'

type Msg<K extends ServerMessage['t']> = Extract<ServerMessage, { t: K }>
export interface MatchState {
  line: 'connecting' | 'open' | 'lost' | 'replaced'
  room: RoomInfo | null; waiting: Msg<'waiting'> | null; ends: number | null
  question: Msg<'question'> | null; reveal: Msg<'reveal'> | null
  level: Msg<'level'> | null; verdict: Msg<'verdict'> | null; others: Msg<'others'>['list']; solution: Msg<'solution'> | null
  over: { table: Standing[]; teams: [number, number] | null } | null
  invite: Msg<'invited'> | null; error: { text: string; at: number } | null; ping: number | null
}
const START: MatchState = { line: 'connecting', room: null, waiting: null, ends: null, question: null, reveal: null, level: null, verdict: null, others: [], solution: null, over: null, invite: null, error: null, ping: null }
const CLEAN = { question: null, reveal: null, level: null, verdict: null, others: [], solution: null, over: null, ends: null }

export const useMatch = () => {
  const [state, setState] = useState(START), socket = useRef<WebSocket | null>(null), positions = useRef<{ list: Msg<'at'>['list']; at: number }>({ list: [], at: 0 }), judged = useRef<((v: Msg<'verdict'>) => void) | null>(null), failed = useRef<((e: Error) => void) | null>(null)

  useEffect(() => {
    let alive = true, tries = 0, timer: ReturnType<typeof setTimeout>, beat: ReturnType<typeof setInterval>
    const patch = (p: Partial<MatchState>) => setState((s) => ({ ...s, ...p }))
    /** Turn a time on the server's clock into one on ours. */
    const local = (m: { endsAt: number; now: number }) => Date.now() + m.endsAt - m.now
    const hear = (m: ServerMessage) => {
      switch (m.t) {
        case 'at': positions.current = { list: m.list, at: performance.now() }; return
        case 'room': return setState((s) => ({ ...s, room: m.room, waiting: null, ...(m.room.phase === 'lobby' ? CLEAN : {}) }))
        case 'waiting': return patch({ waiting: m })
        case 'idle': return patch({ room: null, waiting: null, ...CLEAN })
        case 'count': return patch({ ...CLEAN, ends: local(m) })
        case 'question': return patch({ question: m, reveal: null, ends: local(m) })
        case 'reveal': return patch({ reveal: m, ends: null })
        case 'level': return patch({ level: m, verdict: null, solution: null, others: [], ends: local(m) })
        case 'verdict': judged.current?.(m); judged.current = failed.current = null; return patch({ verdict: m })
        case 'others': return patch({ others: m.list })
        case 'solution': return patch({ solution: m, ends: null })
        case 'over': return patch({ over: m, ends: null })
        case 'invited': return patch({ invite: m })
        case 'error': failed.current?.(new Error(m.message)); judged.current = failed.current = null; return patch({ error: { text: m.message, at: Date.now() } })
        case 'pong': return patch({ ping: Math.round(performance.now() - m.at) })
      }
    }
    const connect = () => {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
      socket.current = ws
      ws.onopen = () => { tries = 0; patch({ line: 'open' }); const ping = () => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'ping', at: performance.now() })); ping(); clearInterval(beat); beat = setInterval(ping, 5000) }
      ws.onmessage = (e) => hear(JSON.parse(e.data))
      ws.onclose = (e) => {
        clearInterval(beat)
        failed.current?.(new Error('The connection dropped. Trying again.')); judged.current = failed.current = null
        if (!alive) return
        if (e.code === 4001) return patch({ line: 'replaced' })
        patch({ line: 'lost' }); timer = setTimeout(connect, Math.min(8000, 500 * 2 ** tries++))
      }
    }
    connect()
    return () => { alive = false; clearTimeout(timer); clearInterval(beat); socket.current?.close() }
  }, [])

  const send = useCallback((m: ClientMessage) => { if (socket.current?.readyState === 1) socket.current.send(JSON.stringify(m)) }, [])
  /** Send a move and wait for the server's verdict. */
  const move = useCallback((values: number[]) => new Promise<Msg<'verdict'>>((ok, no) => { if (socket.current?.readyState !== 1) return no(new Error('No connection. Trying again.')); judged.current = ok; failed.current = no; socket.current.send(JSON.stringify({ t: 'move', move: values })) }), [])
  const dismiss = useCallback(() => setState((s) => ({ ...s, invite: null })), [])
  return { ...state, send, move, dismiss, positions }
}
export type Match = ReturnType<typeof useMatch>
