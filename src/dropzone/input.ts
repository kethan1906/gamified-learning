/** Keyboard, mouse and touch, all turned into the small whole numbers that the simulation reads. */
import { BRACE, FIRE, JUMP, SWAP, type Input } from '../../shared/dropzone/sim'

const MOVE: Record<string, [number, number]> = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }
const TURN: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }
const PRESS: Record<string, number> = { Space: JUMP, KeyF: FIRE, ShiftLeft: BRACE, ShiftRight: BRACE, KeyQ: SWAP }

export class Pilot {
  yaw: number; pitch: number
  readonly stick = { x: 0, y: 0 }
  /** Buttons held on the touch screen. */
  touch = 0
  private readonly held = new Set<string>()
  private mouse = 0; private once = 0; private drag: { id: number; x: number; y: number } | null = null

  constructor(private readonly view: HTMLElement, yaw: number, pitch: number, private readonly onPause: () => void) {
    this.yaw = yaw; this.pitch = pitch
    addEventListener('keydown', this.down); addEventListener('keyup', this.up); addEventListener('blur', this.clear)
    view.addEventListener('pointerdown', this.press); addEventListener('pointermove', this.move); addEventListener('pointerup', this.lift); addEventListener('pointercancel', this.lift); view.addEventListener('contextmenu', this.menu)
    document.addEventListener('pointerlockchange', this.lock)
  }
  private menu = (e: Event) => e.preventDefault()
  private get locked() { return document.pointerLockElement === this.view }
  private lock = () => { if (!this.locked) { this.mouse = 0; if (this.wasLocked) this.onPause() } this.wasLocked = this.locked }
  private wasLocked = false
  private down = (e: KeyboardEvent) => {
    if (e.code === 'Escape' && !e.repeat && !this.locked) return this.onPause()
    if ((e.target as HTMLElement).tagName === 'INPUT' || !(e.code in MOVE || e.code in TURN || e.code in PRESS)) return
    e.preventDefault(); if (!e.repeat) this.once |= PRESS[e.code] ?? 0; this.held.add(e.code)
  }
  private up = (e: KeyboardEvent) => { this.held.delete(e.code) }
  clear = () => { this.held.clear(); this.mouse = this.touch = 0; this.stick.x = this.stick.y = 0 }
  private press = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      if (!this.locked) { this.wasLocked = false; try { void Promise.resolve(this.view.requestPointerLock()).catch(() => {}) } catch { /* the arrow keys still turn */ } if (!this.fresh) { this.mouse |= e.button === 2 ? BRACE : FIRE } this.fresh = false } else this.mouse |= e.button === 2 ? BRACE : FIRE
      return
    }
    if (!this.drag) this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  /** The first click only takes the mouse. */
  private fresh = true
  private move = (e: PointerEvent) => {
    if (this.locked && e.pointerType === 'mouse') return this.turn(e.movementX * 0.11, -e.movementY * 0.11)
    if (this.drag?.id !== e.pointerId) return
    this.turn((e.clientX - this.drag.x) * 0.24, -(e.clientY - this.drag.y) * 0.2); this.drag.x = e.clientX; this.drag.y = e.clientY
  }
  private lift = (e: PointerEvent) => { if (this.drag?.id === e.pointerId) this.drag = null; if (e.pointerType === 'mouse') this.mouse &= ~(e.button === 2 ? BRACE : FIRE) }
  private turn(yaw: number, pitch: number) { this.yaw += yaw; this.pitch = Math.max(-80, Math.min(70, this.pitch + pitch)) }
  /** A tap on a touch button that is shorter than a step still counts. */
  tap(button: number) { this.once |= button }

  read(dt: number): Input {
    let x = this.stick.x, y = this.stick.y, buttons = this.touch | this.mouse | this.once
    this.once = 0
    for (const k of this.held) { const m = MOVE[k], t = TURN[k]; if (m) { x += m[0]; y += m[1] } if (t) this.turn(t[0] * 85 * dt, t[1] * 45 * dt); buttons |= PRESS[k] ?? 0 }
    const n = Math.max(1, Math.hypot(x, y)), i = (v: number) => Math.round(v) + 0
    return { mx: i(x / n * 8), mz: i(y / n * 8), yaw: i(this.yaw * 4), pitch: i(this.pitch * 4), buttons }
  }
  dispose() {
    removeEventListener('keydown', this.down); removeEventListener('keyup', this.up); removeEventListener('blur', this.clear); removeEventListener('pointermove', this.move); removeEventListener('pointerup', this.lift); removeEventListener('pointercancel', this.lift)
    this.view.removeEventListener('pointerdown', this.press); this.view.removeEventListener('contextmenu', this.menu); document.removeEventListener('pointerlockchange', this.lock)
    this.wasLocked = false; if (this.locked) document.exitPointerLock()
  }
}
