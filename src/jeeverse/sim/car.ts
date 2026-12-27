/**
 * Car model. The car is electric with a torque-controlled drive, so the pedal asks for an acceleration in m/s².
 * That keeps the link the student is learning exact: pedal steady means acceleration steady, and velocity is only ever
 * changed by integrating acceleration. Steering is a kinematic bicycle limited by tyre grip.
 */
import { clamp, damp, G, smoothstep } from './math'

export interface CarInput { throttle: number; brake: number; steer: number; handbrake: boolean }
export interface CarSetup { drive: number; brake: number; grip: number; coast: number; top: number }
export interface CarState { x: number; z: number; heading: number; v: number; a: number; steer: number; yaw: number; drift: number }

export const CAR_SETUP: CarSetup = { drive: 6, brake: 9, grip: 1, coast: 0.5, top: 60 }
const WHEELBASE = 2.8
const LATERAL_G = 1.15

export const newCar = (x: number, z: number, heading: number, v = 0): CarState => ({ x, z, heading, v, a: 0, steer: 0, yaw: 0, drift: 0 })

/** Acceleration the drive, brakes, rolling drag and slope ask for. */
export const demand = (v: number, input: CarInput, setup: CarSetup, grade: number) => {
  // A touch of pedal cancels rolling drag, so a steady pedal gives exactly pedal x drive.
  let a = input.throttle * setup.drive - setup.coast * (1 - smoothstep(0, 0.12, input.throttle)) * (v > 0 ? 1 : 0) - G * grade
  const braking = input.brake * setup.brake + (input.handbrake ? 5 : 0)
  if (v > 0) a -= braking
  else if (a <= braking) a = 0
  return a
}

export const stepCar = (c: CarState, input: CarInput, setup: CarSetup, grade: number, dt: number) => {
  let a = demand(c.v, input, setup, grade)
  let v = c.v + a * dt
  if (v < 0) { a = -c.v / dt; v = 0 }              // brakes stop the car, they never push it backwards
  if (v > setup.top) { a = (setup.top - c.v) / dt; v = setup.top }
  const mean = (c.v + v) / 2                        // trapezoid: exact for constant acceleration
  c.v = v
  c.a = a

  const maxAngle = Math.min(0.55, Math.atan((WHEELBASE * LATERAL_G * G * setup.grip) / Math.max(1, v * v)))
  c.steer = damp(c.steer, input.steer * maxAngle, 9, dt)
  const yaw = (mean * Math.tan(c.steer)) / WHEELBASE * (input.handbrake ? 1.5 : 1)
  c.yaw = damp(c.yaw, yaw, 14, dt)
  c.heading -= c.yaw * dt                         // steer > 0 turns right, and heading grows to the left
  c.drift = damp(c.drift, clamp(c.yaw * v * (input.handbrake ? 0.03 : 0.006), -0.5, 0.5), 6, dt)
  c.x += Math.sin(c.heading) * mean * dt
  c.z += Math.cos(c.heading) * mean * dt
}

/** Keep the car between the barriers. Returns the speed lost, or 0 when there was no contact. */
export const hitBarrier = (c: CarState, lateral: number, limit: number, tx: number, tz: number) => {
  const over = Math.abs(lateral) - limit
  if (over <= 0) return 0
  const side = Math.sign(lateral)
  c.x += tz * side * over
  c.z -= tx * side * over
  const along = Math.atan2(tx, tz)
  const angle = Math.atan2(Math.sin(c.heading - along), Math.cos(c.heading - along))
  const before = c.v
  c.v *= clamp(1 - Math.abs(Math.sin(angle)) * 0.7 - 0.002, 0.3, 1)
  if (Math.sign(-angle) === side) c.heading = along + angle * 0.4
  c.yaw *= 0.3
  return before - c.v
}
