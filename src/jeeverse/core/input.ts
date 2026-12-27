/** Keyboard and touch both end up in one small state, read by the simulation every step. */
import { clamp } from '../sim/math'

const KEYS: Record<string, 'left' | 'right' | 'up' | 'down' | 'hand'> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'hand',
}

export class Controls {
  readonly touch = { steer: 0, throttle: 0, brake: 0 }
  private held = new Set<string>()
  throttle = 0
  brake = 0
  steer = 0
  handbrake = false

  constructor(private readonly onPause: () => void) {
    addEventListener('keydown', this.down)
    addEventListener('keyup', this.up)
    addEventListener('blur', this.clear)
  }

  private down = (e: KeyboardEvent) => {
    if (e.code === 'Escape' && !e.repeat) return this.onPause()
    const key = KEYS[e.code]
    if (!key || (e.target as HTMLElement).tagName === 'INPUT') return
    e.preventDefault()
    this.held.add(key)
  }
  private up = (e: KeyboardEvent) => { const key = KEYS[e.code]; if (key) this.held.delete(key) }
  clear = () => { this.held.clear(); this.touch.steer = this.touch.throttle = this.touch.brake = 0 }

  /** Keys are on or off, so their pedals travel over a short time. A touch pedal is already analogue. */
  update(dt: number) {
    const has = (k: string) => this.held.has(k)
    const travel = (now: number, key: boolean, touch: number, rise: number, fall: number) => (key ? Math.min(1, now + rise * dt) : touch > 0 ? touch : Math.max(0, now - fall * dt))
    this.throttle = travel(this.throttle, has('up'), this.touch.throttle, 5, 9)
    this.brake = travel(this.brake, has('down'), this.touch.brake, 14, 14)
    const target = clamp(Number(has('right')) - Number(has('left')) + this.touch.steer, -1, 1)
    this.steer += clamp(target - this.steer, -(target ? 3.2 : 7) * dt, (target ? 3.2 : 7) * dt)
    this.handbrake = has('hand')
  }

  dispose() {
    removeEventListener('keydown', this.down)
    removeEventListener('keyup', this.up)
    removeEventListener('blur', this.clear)
  }
}
