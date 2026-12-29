/** The scene and the panel beside it. Solo play, the weekly cup and duels all use this; they differ in who judges the move. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { Check, X } from 'lucide-react'
import type { Control, Level, TopicGame, Verdict } from '../../shared/games/types'
import { topicById } from '../../shared/syllabus'
import { wakeAudio } from '../jeeverse/core/audio'
import { Diorama, type Scene } from './diorama'
import { sceneFor } from './scenes'

const start = (controls: Control[]) => controls.map((c) => c.start)
const minus = (x: number | string) => String(x).replace('-', '−')

function Dial({ control: c, value, onChange, disabled }: { control: Extract<Control, { kind: 'dial' }>; value: number; onChange: (v: number) => void; disabled: boolean }) {
  const [text, setText] = useState<string | null>(null), fixed = c.min === c.max
  const set = (v: number) => onChange(Number(Math.min(c.max, Math.max(c.min, Math.round((v - c.min) / c.step) * c.step + c.min)).toFixed(4)))
  const commit = () => { const v = Number((text ?? '').replace('−', '-').replace(',', '.')); if (text?.trim() && Number.isFinite(v)) set(v); setText(null) }
  if (fixed) return <div className="field"><span className="slot-name">{c.label}, fixed</span><div className="value"><b>{minus(Number(value.toFixed(3)))}</b><span>{c.unit}</span></div></div>
  return (
    <div className="field">
      <label htmlFor={c.label}>{c.label}</label>
      <div className="value"><input id={c.label} inputMode={c.min < 0 ? 'text' : 'decimal'} autoComplete="off" value={text ?? minus(value)} disabled={disabled} onFocus={(e) => { setText(String(value)); requestAnimationFrame(() => e.target.select()) }} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') { commit(); e.currentTarget.blur() } }} /><span>{c.unit}</span></div>
      <div className="row"><button type="button" aria-label={`Lower ${c.label}`} disabled={disabled} onClick={() => set(value - c.step)}>−</button><input type="range" aria-label={c.label} min={c.min} max={c.max} step={c.step} value={value} disabled={disabled} onChange={(e) => set(Number(e.target.value))} /><button type="button" aria-label={`Raise ${c.label}`} disabled={disabled} onClick={() => set(value + c.step)}>+</button></div>
    </div>
  )
}

/** The scene alone, turning slowly behind the introduction. */
export function Backdrop({ game }: { game: TopicGame }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let alive = true, d: Diorama | null = null
    const canvas = document.createElement('canvas'), level = game.levels[game.levels.length > 3 ? 2 : 0]; canvas.className = 'stage'; host.current!.append(canvas)
    Promise.all([sceneFor(game.id), document.fonts.ready]).then(([make]) => {
      if (!alive) return
      d = new Diorama(canvas, topicById.get(game.topic)!.unit.subject)
      const scene = make(d, level.data), wide = innerWidth > 760
      // As the level starts, with nothing chosen, so that the introduction gives no answer away.
      scene.preview(start(game.controls(level.data)))
      d.drift = 0.05; d.cover(wide ? -0.42 : 0, 0); d.start(scene)
      if (import.meta.env.DEV) Object.assign(window, { backdrop: d })
    }).catch(() => { /* the text works without it */ })
    return () => { alive = false; d?.dispose(); canvas.remove() }
  }, [game])
  return <div ref={host} className="view" aria-hidden />
}

export interface Judged { verdict: Verdict; note?: ReactNode }
interface Props {
  game: TopicGame; level: Level<unknown>
  /** Ask whoever is the judge. Throws an Error with a message for the player. */
  judge: (move: number[]) => Promise<Judged>
  /** The level takes no more moves. */
  closed: boolean
  top: ReactNode; head?: ReactNode
  /** Under the verdict, and under the run button. */
  after?: ReactNode; foot?: ReactNode
  onMove?: (move: number[]) => void
}

export default function Workbench({ game, level, judge, closed, top, head, after, foot, onMove }: Props) {
  const controls = game.controls(level.data), host = useRef<HTMLDivElement>(null), panel = useRef<HTMLElement>(null), stage = useRef<{ d: Diorama; scene: Scene } | null>(null)
  const [move, setMove] = useState(() => start(controls)), [slot, setSlot] = useState(0), [busy, setBusy] = useState(false), [ready, setReady] = useState(false), [dead, setDead] = useState(false)
  const [result, setResult] = useState<Judged | null>(null), [problem, setProblem] = useState('')
  const live = useRef(move); live.current = move
  const active = useRef(slot); active.current = slot
  const subject = topicById.get(game.topic)!.unit.subject

  const change = useCallback((i: number, v: number) => { setMove((m) => m.map((x, k) => (k === i ? v : x))); setResult(null); setProblem('') }, [])
  /** Choose an option, then go to the next slot that is still empty. */
  const pick = useCallback((i: number, v: number) => { change(i, v); const next = live.current.findIndex((x, k) => k !== i && x < 0); if (next >= 0) setSlot(next) }, [change])

  useEffect(() => {
    let alive = true, d: Diorama | null = null
    const canvas = document.createElement('canvas'); canvas.className = 'stage'; host.current!.append(canvas)
    setReady(false)
    const cover = () => { if (!d || !panel.current || !host.current) return; const a = host.current.getBoundingClientRect(), b = panel.current.getBoundingClientRect(), wide = b.width < a.width * 0.8; d.cover(wide ? (b.width + 16) / a.width : 0, wide ? 0 : b.height / a.height) }
    const watch = new ResizeObserver(cover)
    Promise.all([sceneFor(game.id), document.fonts.ready]).then(([make]) => {
      if (!alive) return
      d = new Diorama(canvas, subject)
      const scene = make(d, level.data)
      d.onTap = (option) => { if (!d) return; pick(active.current, option) }
      scene.preview(live.current)
      d.start(scene); cover(); watch.observe(panel.current!); watch.observe(host.current!)
      stage.current = { d, scene }
      if (import.meta.env.DEV) Object.assign(window, { diorama: d, actor: scene })
      setReady(true)
    }).catch((e: unknown) => { console.error(e); if (alive) setDead(true) })
    return () => { alive = false; watch.disconnect(); stage.current = null; d?.dispose(); canvas.remove() }
  }, [game, level, subject, pick])
  // What happened stays on the screen beside its explanation until a value is changed.
  useEffect(() => { if (!busy && !result) stage.current?.scene.preview(move) }, [move, busy, ready, result])
  useEffect(() => { onMove?.(move) }, [move, onMove])

  const said = useRef<HTMLDivElement>(null)
  useEffect(() => { if (result) said.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }, [result])
  const empty = move.findIndex((x, i) => controls[i].kind === 'pick' && x < 0)
  const run = async () => {
    if (empty >= 0) { setSlot(empty); setProblem(`Choose something for: ${controls[empty].label}`); return }
    wakeAudio(); setBusy(true); setResult(null); setProblem('')
    try {
      const judged = await judge(move)
      if (stage.current) { stage.current.scene.preview(move); await stage.current.scene.run(move, judged.verdict); stage.current?.scene.reveal?.(move, judged.verdict) }
      setResult(judged)
    } catch (e) { setProblem((e as Error).message) } finally { setBusy(false) }
  }
  const v = result?.verdict
  return (
    <>
      <div ref={host} className="view" />
      {dead && <p style={{ position: 'absolute', top: 90, left: 20, maxWidth: 420 }}>This device cannot start WebGL 2, so the 3D scene is missing. You can still set the values and have them judged.</p>}
      {!ready && !dead && <p className="busy" role="status"><i aria-hidden />Setting up the scene</p>}
      <header className="bar-top">{top}</header>
      <section ref={panel} className="work" aria-label="Your work">
        <div className="scroll">
          {head}
          <div><h2>{level.title}</h2></div>
          <p className="lead">{level.brief}</p>
          <div className="given">{level.given.map((g, i) => <span key={i}>{g}</span>)}</div>
          {controls.map((c, i) => (c.kind === 'dial'
            ? <Dial key={i} control={c} value={move[i]} disabled={busy || closed} onChange={(x) => change(i, x)} />
            : <div key={i}>
                <button type="button" className="slot" aria-expanded={slot === i} disabled={busy || closed} onClick={() => setSlot(i)}><span className="slot-name">{c.label}</span><b className={clsx(move[i] < 0 && 'none')}>{c.options[move[i]] ?? 'Choose'}</b></button>
                {slot === i && !closed && <div className="choices" role="group" aria-label={c.label}>{c.options.map((o, k) => <button key={o} type="button" aria-pressed={move[i] === k} disabled={busy} onClick={() => pick(i, k)}>{o}</button>)}</div>}
              </div>))}
          {v && <div ref={said} role="status" className={clsx('outcome', !v.solved && 'not')}>
            <div className="verdict-line"><i aria-hidden>{v.solved ? <Check size={20} strokeWidth={3} /> : <X size={20} strokeWidth={3} />}</i><span>{v.headline}</span><span className="num">{v.score}<small>of 100</small></span></div>
            {result.note}
            {v.lines.length > 0 && <ul className="working">{v.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
          </div>}
          {after}
          {problem && <p className="t-bad" role="alert">{problem}</p>}
        </div>
        <footer>{!closed && <button type="button" className="go" disabled={busy || (!ready && !dead)} onClick={() => void run()}>{busy ? 'Watch' : game.run}</button>}{foot}</footer>
      </section>
    </>
  )
}
