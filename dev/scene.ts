/** Test bench, not shipped: loads one mission without the menus and lets a script play it. See dev/play.py. */
import type { MissionId } from '../shared/jeeverse'
import { Controls } from '../src/jeeverse/core/input'
import type { Tier } from '../src/jeeverse/core/settings'
import { Stage } from '../src/jeeverse/core/stage'
import { STEP, type Game } from '../src/jeeverse/core/game'
import type { Result } from '../src/jeeverse/sim/types'

type Probe = Record<string, never>
const q = new URLSearchParams(location.search)
const bench = { result: null as Result | null, game: null as Game | null, error: '', bot: null as null | ((game: Game, p: Probe) => void),
  /** Advance the simulation without drawing. */
  run(seconds: number) { const g = this.game as Game & { probe: () => Probe }; for (let i = 0; i < seconds / STEP && !this.result; i++) { this.bot?.(g, g.probe()); g.update(STEP) } return this.result !== null },
  draw(warm = 30) { for (let i = 0; i < warm; i++) { this.run(1 / 60); const r = this.game!.stage.render; this.game!.stage.render = i === warm - 1 ? r : () => {}; this.game!.render(1 / 60); this.game!.stage.render = r } },
}
Object.assign(window, { bench })
const mission = q.get('m') as MissionId
const stage = new Stage(document.getElementById('c') as HTMLCanvasElement, (q.get('tier') ?? 'medium') as Tier)
const options = { mission, setup: (q.get('setup') ?? '').split(',').map(Number), stage, controls: new Controls(() => {}), onDone: (r: Result) => { bench.result = r } }
const start = async () => {
  await document.fonts.ready
  if (mission.startsWith('vr')) return (await import('../src/jeeverse/racing/driving')).DrivingGame.create(options)
  if (mission.startsWith('rr')) return (await import('../src/jeeverse/river/boating')).RiverGame.create(options)
  const [{ Laboratory }, { EXPERIMENTS }] = await Promise.all([import('../src/jeeverse/lab/laboratory'), import('../src/jeeverse/lab/experiments')])
  const lab = new Laboratory({ ...options, experiment: EXPERIMENTS[mission]! })
  /** Pour like a person: tilt until close, then drops. */
  const pour = (from: string, to: string, amount: number) => {
    lab.startPour(lab.item(from), lab.item(to))
    for (let i = 0; i < 6000 && lab.view().pour; i++) { const left = amount - lab.view().pour!.given; if (left < 0.05) break; if (left > 1) { lab.setTilt(Math.min(0.8, 0.35 + left * 0.02)); lab.update(1 / 60) } else { lab.setTilt(0); lab.drop(); lab.update(1 / 60) } }
    lab.putDown()
  }
  Object.assign(bench, { lab, pour })
  return Object.assign(lab, { probe: () => ({}), hud: () => ({ task: JSON.stringify(lab.view().goals) }) }) as unknown as Game
}
start().then((g) => { bench.game = g }, (e) => { bench.error = String(e.stack ?? e) })
