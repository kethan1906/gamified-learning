/** Runs one mission: loads the scene, steps the simulation at a fixed rate, draws, and shows the overlay. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { gameOf, type MissionId } from '../../../shared/jeeverse'
import { startMusic, stopMusic } from '../core/audio'
import { STEP, type Game } from '../core/game'
import { Controls } from '../core/input'
import { activeTier, isTouch } from '../core/settings'
import { Stage } from '../core/stage'
import type { Laboratory } from '../lab/laboratory'
import { MISSIONS } from '../learning/content'
import type { Result } from '../sim/types'
import { Hud } from './Hud'
import { LabHud } from './LabHud'
import { SettingsPanel } from './Settings'

interface Props { mission: MissionId; setup: number[]; onDone: (r: Result) => void; onQuit: () => void; onRestart: () => void }

const Loading = ({ mission }: { mission: MissionId }) => (
  <div className="veil" role="status"><div className="stack" style={{ justifyItems: 'center', maxWidth: 460 }}>
    <svg width="54" height="54" viewBox="0 0 24 24" style={{ animation: 'jv-spin 1s linear infinite' }} aria-hidden><path d="M12 2a10 10 0 0 1 10 10" fill="none" stroke="#ff6a2b" strokeWidth="3" /></svg>
    <h2 style={{ fontSize: 30, fontStyle: 'italic' }}>{MISSIONS[mission].title}</h2><p>Building the world. {MISSIONS[mission].hint}</p>
  </div></div>
)

export default function Play({ mission, setup, onDone, onQuit, onRestart }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [game, setGame] = useState<Game | Laboratory | null>(null)
  const [failed, setFailed] = useState('')
  const [paused, setPaused] = useState(false)
  const [upright, setUpright] = useState(false)
  const pausedRef = useRef(false)
  const done = useRef(onDone)
  done.current = onDone
  const lab = mission.startsWith('lab')

  const pause = useCallback((on?: boolean) => setPaused((p) => { const next = on ?? !p; pausedRef.current = next; return next }), [])

  useEffect(() => {
    let live = true, frame = 0, last = 0, bank = 0, current: Game | Laboratory | null = null
    const canvas = document.createElement('canvas')
    canvas.className = 'stage'
    host.current!.prepend(canvas)
    const load = async (): Promise<Game | Laboratory | null> => {
      await document.fonts.ready
      if (!live) return null                             // left again before anything was built
      const finish = (r: Result) => { if (live) done.current(r) }
      const stage = new Stage(canvas, activeTier(), lab ? 0.12 : 0.35)
      if (lab) {
        const [{ Laboratory }, { EXPERIMENTS }] = await Promise.all([import('../lab/laboratory'), import('../lab/experiments')])
        return new Laboratory({ stage, setup, experiment: EXPERIMENTS[mission]!, onDone: finish })
      }
      const options = { stage, mission, setup, controls: new Controls(() => pause()), onDone: finish }
      return mission.startsWith('rr') ? (await import('../river/boating')).RiverGame.create(options) : (await import('../racing/driving')).DrivingGame.create(options)
    }
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!current || pausedRef.current) return
      for (bank += dt; bank >= STEP; bank -= STEP) current.update(STEP)
      current.render(dt)
    }
    load().then((g) => {
      if (!g) return
      if (!live) return g.dispose()
      current = g
      g.stage.renderer.compile(g.stage.scene, g.stage.camera)
      setGame(g)
      if (import.meta.env.DEV) Object.assign(window, { jv: g })
      startMusic(lab ? 'lab' : mission.startsWith('rr') ? 'river' : 'drive')
      frame = requestAnimationFrame((t) => { last = t; tick(t) })
    }).catch((e: unknown) => { console.error(e); if (live) setFailed('The 3D scene could not start. This device or browser may not support WebGL 2, or the download was interrupted.') })
    const hide = () => { if (document.hidden) pause(true) }
    document.addEventListener('visibilitychange', hide)
    return () => { live = false; cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hide); stopMusic(); current?.dispose(); canvas.remove() }
  }, [mission, setup, lab, pause])

  useEffect(() => { if (paused) game?.mute() }, [paused, game])
  useEffect(() => {
    if (!lab) return
    const key = (e: KeyboardEvent) => { if (e.code === 'Escape' && !e.repeat) pause() }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [lab, pause])
  useEffect(() => {
    if (lab || !isTouch()) return
    const q = matchMedia('(orientation: portrait)')
    const check = () => { setUpright(q.matches); if (q.matches) pause(true) }
    check()
    q.addEventListener('change', check)
    return () => q.removeEventListener('change', check)
  }, [lab, pause])

  return (
    <div ref={host} style={{ position: 'absolute', inset: 0 }}>
      {!game && !failed && <Loading mission={mission} />}
      {failed && <div className="veil"><div className="stack" style={{ maxWidth: 460, justifyItems: 'center' }}><h2>Could not load</h2><p>{failed}</p><div className="given"><button type="button" className="go" onClick={onRestart}>Try again</button><button type="button" className="alt" onClick={onQuit}>Back</button></div></div></div>}
      {game && (lab ? <LabHud lab={game as Laboratory} onPause={() => pause(true)} /> : <Hud read={(game as Game & { reader?: never }).hud.bind(game)} controls={(game as Game).controls} game={gameOf(mission).id} throttle={!/^rr[234]$/.test(mission)} onPause={() => pause(true)} />)}
      {paused && game && (
        <div className="veil" role="dialog" aria-label="Paused"><div className="stack" style={{ width: 'min(560px, 100%)' }}>
          {upright ? <><h2 style={{ fontSize: 30 }}>Turn your phone sideways</h2><p>Driving and boating need the wide view.</p></> : <h2 style={{ fontSize: 34, fontStyle: 'italic' }}>Paused</h2>}
          <div className="given" style={{ justifyContent: 'center' }}><button type="button" className="go" onClick={() => pause(false)}>{upright ? 'Continue upright' : 'Resume'}</button><button type="button" className="alt" onClick={onRestart}>Restart</button><button type="button" className="alt" onClick={onQuit}>Quit mission</button></div>
          {!upright && <SettingsPanel compact />}
        </div></div>
      )}
    </div>
  )
}
