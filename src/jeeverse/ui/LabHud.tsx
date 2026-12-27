import { useEffect, useRef, useState } from 'react'
import { BookOpen, Check, Home, Pause, X } from 'lucide-react'
import * as THREE from 'three'
import { isTouch } from '../core/settings'
import type { Entry } from '../lab/experiments'
import type { Laboratory } from '../lab/laboratory'
import { clamp } from '../sim/math'

export function Notebook({ entries }: { entries: Entry[] }) {
  if (!entries.length) return <p>Nothing recorded yet. Mix two substances and a page writes itself.</p>
  return <div className="book">{entries.map((e) => (
    <article key={e.title} className="page"><h3 style={{ fontSize: 20 }}>{e.title}</h3><dl>
      <dt>Used</dt><dd>{e.chemicals.join(', ')}</dd><dt>Equation</dt><dd style={{ fontWeight: 700 }}>{e.equation}{e.ionic && <><br />{e.ionic}</>}</dd>
      <dt>Observed</dt><dd>{e.observations.join('. ')}.</dd><dt>Result</dt><dd>{e.result}</dd><dt>Why</dt><dd>{e.why}</dd><dt>JEE topics</dt><dd>{e.concepts}</dd></dl></article>
  ))}</div>
}

/** Pointers become rays here; the laboratory never sees the screen. */
const usePointers = (lab: Laboratory, surface: React.RefObject<HTMLDivElement | null>) => useEffect(() => {
  const el = surface.current!
  const fingers = new Map<number, { x: number; y: number; holds: boolean }>()
  const ray = (x: number, y: number) => { const b = el.getBoundingClientRect(), c = new THREE.Raycaster(); c.setFromCamera(new THREE.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), lab.stage.camera); return c.ray }
  let gap = 0
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  const down = (e: PointerEvent) => {
    el.setPointerCapture(e.pointerId)
    const first = fingers.size === 0
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, holds: first && lab.grab(ray(e.clientX, e.clientY)) })
    if (fingers.size === 2) gap = spread()
  }
  const move = (e: PointerEvent) => {
    const f = fingers.get(e.pointerId)
    if (!f) return
    const [dx, dy] = [e.clientX - f.x, e.clientY - f.y]
    f.x = e.clientX; f.y = e.clientY
    // Fingers hide what they hold, so a touched object rides a little above the fingertip.
    if (f.holds) lab.move(ray(e.clientX, e.clientY - (e.pointerType === 'touch' ? 26 : 0)))
    else if (fingers.size === 2) { const g = spread(); lab.pinch(g / Math.max(1, gap)); gap = g } else lab.turn((-dx / el.clientHeight) * 1.6, (-dy / el.clientHeight) * -1.3)
  }
  const up = (e: PointerEvent) => { if (fingers.get(e.pointerId)?.holds) lab.release(); fingers.delete(e.pointerId) }
  const wheel = (e: WheelEvent) => { e.preventDefault(); lab.pinch(Math.exp(-e.deltaY * 0.001)) }
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', wheel, { passive: false })
  return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel) }
}, [lab, surface])

function Stick({ lab }: { lab: Laboratory }) {
  const [at, setAt] = useState([0, 0])
  const set = (x: number, y: number) => { const l = Math.max(1, Math.hypot(x, y)); lab.walk.x = x / l; lab.walk.z = -y / l; setAt([x / l, y / l]) }
  const read = (e: React.PointerEvent<HTMLDivElement>) => { const b = e.currentTarget.getBoundingClientRect(); set(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1) }
  return <div className="stick" role="group" aria-label="Walk" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); read(e) }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) read(e) }} onPointerUp={() => set(0, 0)} onPointerCancel={() => set(0, 0)}><i style={{ transform: `translate(${at[0] * 28}px, ${at[1] * 28}px)` }} /></div>
}

/** Fires once on press, then keeps going while held. */
const useHold = (act: () => void) => {
  const timer = useRef<ReturnType<typeof setInterval>>(undefined), latest = useRef(act)
  latest.current = act
  const stop = () => clearInterval(timer.current)
  useEffect(() => stop, [])
  return { onPointerDown: () => { latest.current(); const start = Date.now(); stop(); timer.current = setInterval(() => { if (Date.now() - start > 400) latest.current() }, 90) }, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop, onKeyDown: (e: React.KeyboardEvent) => { if (e.code === 'Enter') latest.current() } }
}

export function LabHud({ lab, onPause }: { lab: Laboratory; onPause: () => void }) {
  const surface = useRef<HTMLDivElement>(null)
  const [v, setView] = useState(() => lab.view())
  const [book, setBook] = useState(false)
  const [sure, setSure] = useState(false)
  const [help, setHelp] = useState(true)
  const touch = useRef(isTouch()).current
  usePointers(lab, surface)
  useEffect(() => { const id = setInterval(() => setView(lab.view()), 60); return () => clearInterval(id) }, [lab])
  const drop = useHold(() => lab.drop())
  const p = v.pour, all = v.goals.every((g) => g.done)
  return (
    <>
      <div ref={surface} style={{ position: 'absolute', inset: 0, touchAction: 'none', cursor: 'grab' }} />
      <div className="hud">
        {v.tags.map((t) => <div key={t.key} className={`tag num${p ? ' beside' : ''}`} style={{ left: `${clamp(t.x * 100, 6, 92)}%`, top: `${clamp(t.y * 100, 14, 92)}%` }}><b>{t.lines[0]}</b>{t.lines.slice(1).map((l) => <div key={l}>{l}</div>)}</div>)}
        <div className="top">
          <button type="button" className="icon" aria-label="Pause" onClick={onPause}><Pause size={20} /></button>
          <ul className="plain goals" aria-label="Goals" style={{ gap: 4 }}>{v.goals.map((g) => <li key={g.text} className={g.done ? 't-good' : ''}><span style={{ width: 16, flex: 'none' }}>{g.done ? <Check size={16} strokeWidth={3.5} aria-label="Done" /> : '•'}</span>{g.text}</li>)}</ul>
          <span className="fill" />
          <button type="button" className="icon" aria-label="Back to the bench" onClick={() => lab.toBench()}><Home size={20} /></button>
          <button type="button" className="icon" aria-label={`Notebook, ${v.entries.length} pages`} onClick={() => setBook(true)}><BookOpen size={20} /></button>
          <button type="button" className={all ? 'go' : 'alt'} onClick={() => (all ? lab.finish() : setSure(true))}>Finish</button>
        </div>
        {v.flash && <div key={v.flash.id} className={`flash t-${v.flash.tone}`} style={{ top: '19%' }}>{v.flash.text}</div>}
        {touch && !p && <Stick lab={lab} />}
        {help && !p && <div className="chosen" style={{ bottom: '22%' }}><p>{touch ? 'Drag a bottle over a vessel to pour. Tap a bottle to open it. Swipe the background to look round, pinch to zoom.' : 'Drag a bottle over a vessel to pour. Click a bottle to open it. Drag the background to look round, scroll to zoom, WASD to walk.'}</p><button type="button" className="icon" aria-label="Close help" onClick={() => setHelp(false)}><X size={18} /></button></div>}
        {v.selected && !help && <div className="chosen"><div><b>{v.selected.name}</b><div className="dim num">{v.selected.lines.join(', ')}</div></div>{v.selected.cap && <button type="button" className="alt" onClick={() => lab.toggleCap()}>{v.selected.cap === 'open' ? 'Close' : 'Open'}</button>}{v.selected.canRinse && <button type="button" className="alt" onClick={() => lab.rinse()}>Rinse</button>}</div>}
        {p && (
          <div className="pour" role="group" aria-label={`Pouring ${p.from} into ${p.to}`}>
            <div className="dim">{p.from} into {p.to.toLowerCase()}</div>
            {p.blocked ? <div>{p.blocked}</div> : <><div className="big num">{p.given.toFixed(1)} {p.unit}</div><label>Tilt<input type="range" min="0" max="1" step="0.01" value={p.tilt} aria-label="Tilt" onChange={(e) => lab.setTilt(+e.target.value)} onPointerUp={() => lab.setTilt(0)} onTouchEnd={() => lab.setTilt(0)} /></label><div className="dim">Slide to pour, let go to stop{touch ? '' : '. Or hold Space, and Q to tilt back'}</div></>}
            <div style={{ display: 'flex', gap: 8 }}><button type="button" className="alt fill" style={{ padding: '0 14px' }} {...drop}>{p.drop}</button><button type="button" className="go" style={{ padding: '0 18px' }} onClick={lab.putDown}>Put down</button></div>
          </div>
        )}
      </div>
      {book && <div className="sheet solid" role="dialog" aria-label="Notebook"><header><h2>Lab notebook</h2><span className="fill" /><button type="button" className="icon" aria-label="Close notebook" onClick={() => setBook(false)}><X /></button></header><div className="scroll"><Notebook entries={v.entries} /><p className="dim">Simplified model: ideal solutions, volumes add, 25 °C constants, no heat lost to the room.</p></div></div>}
      {sure && <div className="veil" role="dialog" aria-label="Finish now?"><div className="stack" style={{ maxWidth: 440, justifyItems: 'center' }}><h2>Hand in as it is?</h2><p>{v.goals.filter((g) => !g.done).length} of {v.goals.length} goals are still open.</p><div className="given"><button type="button" className="go" onClick={() => setSure(false)}>Keep working</button><button type="button" className="alt" onClick={() => lab.finish()}>Hand in</button></div></div></div>}
    </>
  )
}
