import { useEffect, useRef, useState } from 'react'
import { Pause, Sigma } from 'lucide-react'
import type { GameKey } from '../../../shared/jeeverse'
import type { Hud as HudModel } from '../core/game'
import type { Controls } from '../core/input'
import { isTouch } from '../core/settings'
import { LESSONS } from '../learning/content'
import { clamp } from '../sim/math'
import { LiveGraph, Triangle } from './charts'

const arc = (from: number, to: number, r: number) => { const p = (a: number) => `${100 + Math.cos(a) * r} ${96 + Math.sin(a) * r}`; const [a, b] = [Math.PI * (1 + from), Math.PI * (1 + to)]; return `M${p(a)}A${r} ${r} 0 0 1 ${p(b)}` }

function Speed({ speed }: { speed: HudModel['speed'] }) {
  const f = (v: number) => clamp(v / speed.max, 0, 1), t = speed.target
  const on = t ? speed.value >= t[0] && speed.value <= t[1] : false
  return (
    <div className="speed">
      <svg viewBox="0 0 200 104" aria-hidden>
        <path d={arc(0, 1, 84)} fill="none" stroke="rgb(13 23 25 / .55)" strokeWidth="16" />
        <path d={arc(0, Math.max(0.004, f(speed.value)), 84)} fill="none" stroke={on ? '#35d07f' : '#ff6a2b'} strokeWidth="10" />
        {t && <path d={arc(f(t[0]), f(t[1]), 97)} fill="none" stroke="#f7f1e3" strokeWidth="5" />}
        <text x="100" y="78" textAnchor="middle" fill="#f7f1e3" fontSize="50" fontWeight="800" fontStyle="italic" className="num">{speed.value.toFixed(1)}</text>
        <text x="100" y="98" textAnchor="middle" fill="#f7f1e3" fontSize="15">m/s</text>
      </svg>
    </div>
  )
}

/** A pedal reads how far up it the finger is, so a light touch is a light touch. */
function Pedal({ controls, name, label, brake }: { controls: Controls; name: 'throttle' | 'brake'; label: string; brake?: boolean }) {
  const [level, setLevel] = useState(0)
  const set = (v: number) => { controls.touch[name] = v; setLevel(v) }
  const read = (e: React.PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); set(clamp(1.12 - (e.clientY - b.top) / b.height * 1.1, 0.05, 1)) }
  return (
    <div className={`pedal${brake ? ' brake' : ''}`} role="button" aria-label={label} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); read(e) }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) read(e) }} onPointerUp={() => set(0)} onPointerCancel={() => set(0)}>
      <i style={{ height: `${level * 100}%` }} /><span>{label}</span>
    </div>
  )
}

function Steering({ controls }: { controls: Controls }) {
  const [side, setSide] = useState(0)
  const set = (v: number) => { controls.touch.steer = v; setSide(v) }
  const read = (e: React.PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); set(e.clientX < b.left + b.width / 2 ? -1 : 1) }
  return (
    <div className="pad steer" role="group" aria-label="Steering" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); read(e) }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) read(e) }} onPointerUp={() => set(0)} onPointerCancel={() => set(0)}>
      {[-1, 1].map((d) => <div key={d} className={side === d ? 'held' : ''}><svg width="34" height="34" viewBox="0 0 24 24" aria-hidden><path d={d < 0 ? 'M16 4L7 12L16 20' : 'M8 4L17 12L8 20'} fill="none" stroke="currentColor" strokeWidth="3.4" /></svg></div>)}
    </div>
  )
}

export function Hud({ read, controls, game, throttle, onPause }: { read: () => HudModel; controls: Controls; game: GameKey; throttle: boolean; onPause: () => void }) {
  const [h, setHud] = useState(read)
  const [panel, setPanel] = useState(false)
  const touch = useRef(isTouch()).current
  useEffect(() => { const id = setInterval(() => setHud(read()), 80); return () => clearInterval(id) }, [read])
  return (
    <div className="hud">
      <div className="top">
        <button type="button" className="icon" aria-label="Pause" onClick={onPause}><Pause size={20} /></button>
        <dl className="stats num" style={{ margin: 0 }}>{h.stats.map((s) => <div key={s.label}><span>{s.label}</span><b className={s.tone ? `t-${s.tone}` : ''}>{s.value}</b></div>)}</dl>
        <span className="fill" />
        <div className="live">{h.vectors ? <div className="vec" style={{ background: 'rgb(13 23 25 / .55)', borderRadius: 10, padding: 4 }}><Triangle water={h.vectors.water} current={h.vectors.current} size={112} /></div> : h.live.map((g) => <LiveGraph key={g.label} {...g} />)}</div>
        <button type="button" className="icon" aria-label="Formulas" aria-pressed={panel} onClick={() => setPanel(!panel)}><Sigma size={20} /></button>
      </div>
      {h.phase !== 'done' && <div className="task" role="status">{h.task}<div className="bar"><i style={{ width: `${h.progress * 100}%`, transition: 'none' }} /></div></div>}
      {h.heading !== undefined && h.phase === 'play' && <svg width="46" height="46" viewBox="-12 -12 24 24" style={{ position: 'absolute', left: '50%', top: '21%', transform: `translateX(-50%) rotate(${(-h.heading * 180) / Math.PI}deg)` }} aria-label="Direction to B"><path d="M0 -10L7 7L0 3L-7 7z" fill="#f2b632" /></svg>}
      {h.flash && <div key={h.flash.id} className={`flash t-${h.flash.tone}`}>{h.flash.text}</div>}
      {h.count && <div className="count"><span key={h.count}>{h.count}</span></div>}
      <Speed speed={h.speed} />
      {touch && h.phase !== 'done' && <><Steering controls={controls} /><div className="pad pedals"><Pedal controls={controls} name="brake" label="Brake" brake />{throttle && <Pedal controls={controls} name="throttle" label="Go" />}</div></>}
      {panel && <aside className="panel-r scroll" aria-label="Formulas">{LESSONS[game].formulas.map((f) => <div key={f.math} className="formula"><b>{f.math}</b><span className="dim">{f.means}</span></div>)}</aside>}
    </div>
  )
}
