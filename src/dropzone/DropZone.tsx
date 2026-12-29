/** One DropZone round from question to result. Solo levels and matches use the same screen; they differ in who judges the log. */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { Check, Crosshair, Pause, Shield, X } from 'lucide-react'
import { height as landHeight } from '../../shared/dropzone/island'
import { BRACE, FALL, FIRE, FOAM, JUMP, MASS, RUN, SWAP, type Mission } from '../../shared/dropzone/sim'
import { result, type Part } from '../../shared/games/dropzone'
import type { Level } from '../../shared/games'
import { startMusic, stopMusic, wakeAudio } from '../jeeverse/core/audio'
import { isTouch } from '../jeeverse/core/settings'
import type { Judged } from '../topic/Workbench'
import { Pilot } from './input'
import { firstLook, Round, type View } from './round'
import './dropzone.css'

const n = (x: number, d = 0) => x.toFixed(d).replace('-', '−')
let picture: HTMLCanvasElement | null = null
/** The island from above, painted once. */
const chart = () => {
  if (picture) return picture
  picture = document.createElement('canvas'); picture.width = picture.height = 180
  const c = picture.getContext('2d')!, img = c.createImageData(180, 180)
  for (let i = 0; i < 180; i++) for (let j = 0; j < 180; j++) { const h = landHeight((i - 90) * 4.4, (j - 90) * 4.4), rgb = h < 0 ? [38, 122, 158] : h < 2.4 ? [226, 206, 156] : h > 60 ? [240, 244, 248] : h > 30 ? [140, 132, 120] : [108 - h, 160 - h * 1.2, 82 - h * 0.5]; img.data.set([...rgb, 255], (j * 180 + i) * 4) }
  c.putImageData(img, 0, 0); return picture
}
function MiniMap({ map }: { map: View['map'] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!.getContext('2d')!, at = (x: number, z: number): [number, number] => [x / 4.4 + 90, z / 4.4 + 90]
    c.drawImage(chart(), 0, 0)
    const ring = (z: { x: number; z: number; r: number } | null, color: string, dash: number[]) => { if (!z) return; c.beginPath(); c.setLineDash(dash); c.lineWidth = 2.5; c.strokeStyle = color; c.arc(...at(z.x, z.z), z.r / 4.4, 0, 7); c.stroke(); c.setLineDash([]) }
    ring(map.zone, '#6f8cff', []); ring(map.next, '#ffffff', [5, 4])
    for (const [x, z, color] of map.dots) { c.beginPath(); c.fillStyle = color; c.arc(...at(x, z), 3.4, 0, 7); c.fill() }
    c.save(); c.translate(...at(map.x, map.z)); c.rotate(map.yaw * Math.PI / 180); c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath(); c.fillStyle = '#ff6b35'; c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.fill(); c.stroke(); c.restore()
  })
  return <canvas ref={ref} className="dz-map" width={180} height={180} aria-label="Map" />
}

/** Weight and drag as two bars: when they are equally long, the speed no longer changes. */
const Forces = ({ v }: { v: View }) => { const top = v.weight * 2.2, state = Math.abs(v.drag - v.weight) < v.weight * 0.06 ? 'Balanced: constant speed' : v.drag > v.weight ? 'Drag is larger: you slow down' : 'Weight is larger: you speed up'; return <div className="dz-forces"><span>Weight</span><i><b className="w" style={{ width: `${v.weight / top * 100}%` }} /></i><span>Drag</span><i><b className="d" style={{ width: `${Math.min(100, v.drag / top * 100)}%` }} /></i><em>{state}</em></div> }

const help = (v: View, touch: boolean, m: Mission): ReactNode => {
  const key = (k: string) => <kbd>{k}</kbd>
  if (v.phase === 'plane') return touch ? 'Tap Jump when the ring is a little ahead' : <>{key('Space')} to jump when the ring is a little ahead</>
  if (v.phase === 'fall') return touch ? (v.height > 260 ? 'Steer with the stick. Hold Dive to fall faster' : 'Open the parachute now') : v.height > 260 ? <>{key('W A S D')} steer, {key('Shift')} dive, {key('Space')} opens the parachute</> : <>{key('Space')} opens the parachute. Now!</>
  if (v.phase === 'chute') return touch ? 'Bring the white ring onto the target. Brake to fly slower' : <>Bring the white ring onto the target. {key('Shift')} brakes</>
  if (v.phase === 'ground' && v.ammo !== null) return touch ? 'Drag to aim. Brace against the recoil' : <>Mouse or arrow keys aim, click or {key('F')} fires, {key('Shift')} braces{!m.heavy && <>, {key('Q')} changes the ball</>}</>
  if (v.phase === 'ground') return touch ? 'Run with the stick, drag to look' : <>{key('W A S D')} run, mouse or arrow keys look, {key('Space')} jumps</>
  return null
}

function Hud({ v, m, touch }: { v: View; m: Mission; touch: boolean }) {
  const air = v.phase === 'fall' || v.phase === 'chute', wind = Math.hypot(...v.wind), rel = (a: number, b: number) => Math.atan2(a, -b) * 180 / Math.PI - v.yaw
  return (
    <>
      {v.cross && <div className="dz-cross" style={{ left: `${v.cross[0] * 100}%`, top: `${v.cross[1] * 100}%` }}><i /><i /></div>}
      {!v.zone?.inside && v.zone && <div className="dz-storm" aria-hidden />}
      <div className="dz-left">
        <MiniMap map={v.map} />
        {v.zone && <p className={clsx('dz-chip', !v.zone.inside && 'bad')}>{v.zone.far <= 0 ? 'Inside the next zone' : <>{n(v.zone.far)} m to go{v.zone.need !== null && <>, {n(v.zone.seconds)} s: <b className={v.zone.need > RUN ? 't-bad' : ''}>{n(v.zone.need, 1)} m/s</b></>}</>}</p>}
        {v.place !== null && <p className="dz-chip"><b>{v.rivals}</b> rivals left</p>}
        {v.targets > 0 && <p className="dz-chip"><b>{v.hits}</b> of {v.targets} targets</p>}
      </div>
      {air && <div className="dz-air">
        <div><span>Height</span><b className="num">{n(v.height)}</b> m</div>
        <div><span>Falling</span><b className={clsx('num', v.height < 60 && v.fall > FALL.soft && 't-bad')}>{n(v.fall)}</b> m/s</div>
        <Forces v={v} />
        {wind > 0.4 && <div className="dz-wind"><span>Wind {n(wind)} m/s</span><svg viewBox="-12 -12 24 24" width="30" style={{ transform: `rotate(${rel(...v.wind)}deg)` }} aria-hidden><path d="M0-10 6 2H2v8h-4V2h-4z" fill="#46b8ff" /></svg></div>}
        {v.goal && <div className="dz-wind"><span>Ring {n(v.goal.far)} m</span><svg viewBox="-12 -12 24 24" width="30" style={{ transform: `rotate(${v.goal.turn}deg)` }} aria-hidden><path d="M0-10 6 2H2v8h-4V2h-4z" fill="#ffd43b" /></svg></div>}
      </div>}
      {(v.shield !== null || v.ammo !== null) && v.phase === 'ground' && <div className="dz-bottom">
        {v.shield !== null && <div className="dz-bubble" role="meter" aria-label="Bubble" aria-valuenow={Math.round(v.shield)} aria-valuemin={0} aria-valuemax={100}><Shield size={17} aria-hidden /><i><b style={{ width: `${v.shield}%` }} className={v.shield < 35 ? 'low' : ''} /></i><span className="num">{n(v.shield)}</span></div>}
        {v.ammo !== null && <p><b className="num">{Number.isFinite(v.ammo) ? v.ammo : ''}</b> {FOAM[v.weapon].name.toLowerCase()}s, {FOAM[v.weapon].mass} kg at {FOAM[v.weapon].speed} m/s</p>}
        {v.recoil > 0.12 && <p className="dz-recoil">{FOAM[v.weapon].mass} × {FOAM[v.weapon].speed} = {MASS} × <b>{n(FOAM[v.weapon].mass * FOAM[v.weapon].speed / MASS, 1)} m/s</b> back</p>}
      </div>}
      {v.say && v.t > 0 && <p key={v.say.id} className={clsx('dz-say', v.say.tone)} role="status">{v.say.text}</p>}
      <p className="dz-help">{help(v, touch, m)}</p>
    </>
  )
}

function Touch({ pilot, v, m }: { pilot: Pilot; v: View; m: Mission }) {
  const [at, setAt] = useState({ x: 0, y: 0 })
  const steer = (e: React.PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / 46, y = (e.clientY - b.top - b.height / 2) / 46, k = Math.max(1, Math.hypot(x, y)); pilot.stick.x = x / k; pilot.stick.y = y / k; setAt({ x: x / k, y: y / k }) }, stop = () => { pilot.stick.x = pilot.stick.y = 0; setAt({ x: 0, y: 0 }) }
  const hold = (b: number) => ({ onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => { e.currentTarget.setPointerCapture(e.pointerId); pilot.tap(b); pilot.touch |= b }, onPointerUp: () => { pilot.touch &= ~b }, onPointerCancel: () => { pilot.touch &= ~b } })
  const ground = v.phase === 'ground', armed = ground && v.ammo !== null
  return (
    <>
      {v.phase !== 'plane' && <div className="stick dz-stick" aria-label="Move" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); steer(e) }} onPointerMove={(e) => e.buttons > 0 && steer(e)} onPointerUp={stop} onPointerCancel={stop}><i style={{ transform: `translate(${at.x * 34}px, ${at.y * 34}px)` }} /></div>}
      <div className="dz-keys">
        {v.phase === 'plane' && <button type="button" className="big" {...hold(JUMP)}>Jump</button>}
        {v.phase === 'fall' && <><button type="button" {...hold(BRACE)}>Dive</button><button type="button" className="big" {...hold(JUMP)}>Open</button></>}
        {v.phase === 'chute' && <button type="button" className="big" {...hold(BRACE)}>Brake</button>}
        {ground && <><button type="button" {...hold(JUMP)}>Jump</button>{armed && <button type="button" {...hold(BRACE)}>Brace</button>}{armed && !m.heavy && <button type="button" onPointerDown={() => pilot.tap(SWAP)}>{v.weapon ? 'Light' : 'Heavy'}</button>}{armed && <button type="button" className="big fire" aria-label="Fire" {...hold(FIRE)}><Crosshair size={30} aria-hidden /></button>}</>}
      </div>
    </>
  )
}

const Parts = ({ list, right }: { list: Part[]; right: boolean }) => <ul className="dz-parts">{list.map((p) => <li key={p.name}>{p.ok ? <Check size={18} className="t-good" aria-label="Met" /> : <X size={18} className="t-bad" aria-label="Not met" />}<span>{p.name}<small>{p.text}</small></span><b className="num">{Math.round(p.got)}</b></li>)}<li>{right ? <Check size={18} className="t-good" aria-label="Right" /> : <X size={18} className="t-bad" aria-label="Wrong" />}<span>Question<small>{right ? 'Right answer' : 'Not right this time'}</small></span><b className="num">{right ? 20 : 0}</b></li></ul>

interface Props {
  level: Level<Mission>; judge: (move: number[]) => Promise<Judged>
  /** Show the first part of a ball's path. */
  guide: boolean
  top: ReactNode; head?: ReactNode; foot?: ReactNode
  /** Something to show instead of a second go, for matches. */
  after?: ReactNode; closed?: boolean
  onAgain?: () => void
  /** When a match closes the round, on this device's clock. */
  deadline?: number | null
}
export default function DropZone({ level, judge, guide, top, head, foot, after, closed, onAgain, deadline }: Props) {
  const m = level.data, host = useRef<HTMLDivElement>(null), round = useRef<Round | null>(null), [pilot, setPilot] = useState<Pilot | null>(null), touch = isTouch()
  const [stage, setStage] = useState<'load' | 'ask' | 'play' | 'wait' | 'end'>('load'), [dead, setDead] = useState(false), [pick, setPick] = useState<number | null>(null), [view, setView] = useState<View | null>(null), [paused, setPaused] = useState(false)
  const [done, setDone] = useState<{ judged: Judged | null; move: number[]; problem?: string } | null>(null), choice = useRef(0), live = useRef(judge); live.current = judge

  const send = useCallback(async (move: number[]) => { setDone({ judged: null, move }); setStage('wait'); try { setDone({ judged: await live.current(move), move }) } catch (e) { setDone({ judged: null, move, problem: (e as Error).message }) } setStage('end') }, [])
  const pause = useCallback(() => { if (round.current && !round.current.state.done && round.current.state.t > 0) setPaused(true) }, [])
  useEffect(() => {
    let alive = true, r: Round | null = null, p: Pilot | null = null
    const canvas = document.createElement('canvas'); canvas.className = 'stage'; host.current!.append(canvas)
    document.fonts.ready.then(async () => {
      if (!alive) return
      p = new Pilot(host.current!, ...firstLook(m), pause); r = new Round(canvas, m, p, guide); r.paused = true
      await r.load(); if (!alive) return r.dispose()
      r.start(); round.current = r; r.onEnd = (_s, log) => { if (document.pointerLockElement) document.exitPointerLock(); void send([choice.current, ...log]) }
      if (import.meta.env.DEV) Object.assign(window, { round: r })
      setPilot(p); setStage('ask')
    }).catch((e: unknown) => { console.error(e); if (alive) setDead(true) })
    return () => { alive = false; p?.dispose(); r?.dispose(); round.current = null; canvas.remove(); stopMusic() }
  }, [m, guide, pause, send])
  useEffect(() => { if (round.current) round.current.paused = stage === 'ask' || stage === 'load' || paused }, [stage, paused])
  useEffect(() => { if (stage !== 'play') return; const t = setInterval(() => { if (round.current) setView(round.current.view()) }, 66); return () => clearInterval(t) }, [stage])
  useEffect(() => { const hide = () => { if (document.hidden && stage === 'play') setPaused(true) }; document.addEventListener('visibilitychange', hide); return () => document.removeEventListener('visibilitychange', hide) }, [stage])

  useEffect(() => { if (!deadline || stage !== 'play') return; const t = setTimeout(() => round.current?.stop(), Math.max(0, deadline - Date.now() - 2000)); return () => clearTimeout(t) }, [deadline, stage])
  useEffect(() => { if (closed && stage === 'play') { if (round.current) { round.current.onEnd = null; round.current.paused = true } setStage('end') } }, [closed, stage])
  const q = m.question, go = () => { if (pick === null) return; choice.current = pick; wakeAudio(); startMusic('drive'); setStage('play') }
  const local = done && result(m, done.move), v = done?.judged?.verdict
  return (
    <>
      <div ref={host} className={clsx('view dz-view', stage === 'play' && 'on')} />
      <header className="bar-top">{top}{stage === 'play' && <button type="button" className="icon" aria-label="Pause" onClick={() => setPaused(true)}><Pause size={19} /></button>}</header>
      {dead && <div className="dz-card"><h2>No 3D on this device</h2><p className="lead">DropZone needs WebGL 2, which this browser does not offer. The topic games also work without it.</p>{foot}</div>}
      {stage === 'load' && !dead && <p className="dz-loading" role="status">Building the island...</p>}
      {(stage === 'ask') && !closed && <section className="dz-card" aria-label="Before you start">
        {head}
        <h2>{level.title}</h2><p className="lead">{level.brief}</p><div className="given">{level.given.map((g) => <span key={g}>{g}</span>)}</div><p className="dim">{level.hint}</p>
        <div className="dz-ask"><h3>{q.text}</h3><div role="group" aria-label="Answers">{q.options.map((o, i) => <button key={o} type="button" aria-pressed={pick === i} onClick={() => setPick(i)}>{o}</button>)}</div></div>
        <button type="button" className="go" disabled={pick === null} onClick={go}>{m.plane ? 'Board the plane' : 'Start'}</button>
      </section>}
      {stage === 'play' && view && <Hud v={view} m={m} touch={touch} />}
      {stage === 'play' && view && touch && pilot && !paused && !round.current?.state.done && <Touch pilot={pilot} v={view} m={m} />}
      {paused && stage === 'play' && <div className="dz-card small"><h2>Paused</h2><p className="dim">{help(view!, touch, m)}</p><button type="button" className="go" onClick={() => setPaused(false)}>Go on</button>{onAgain && <button type="button" className="alt" onClick={onAgain}>Start again</button>}</div>}
      {stage === 'wait' && !closed && <p className="dz-loading" role="status">Working out the result...</p>}
      {((stage === 'end' && done && local) || (closed && stage !== 'play')) && <section className="dz-card" aria-label="Result">
        {done && local ? <>
          <div className="verdict-line"><span className={(v ?? local).solved ? 't-good' : 't-bad'}>{(v ?? local).headline}</span><span className="num">{v?.score ?? local.score}</span></div>
          {done.problem && <p className="t-bad" role="alert">{done.problem} <button type="button" className="link" onClick={() => void send(done.move)}>Send the result again</button></p>}
          {done.judged?.note}
          <Parts list={local.parts} right={local.right} />
          <h3>What happened</h3><ul className="working">{local.lines.map((l) => <li key={l}>{l}</li>)}</ul>
        </> : <p>This round is closed.</p>}
        {after}
        {!after && <div className="pair">{onAgain && <button type="button" className="alt" onClick={onAgain}>Play again</button>}{foot}</div>}
      </section>}
    </>
  )
}
