/** A road centre line: Catmull-Rom through control points, resampled evenly so that s is arc length in metres. */
import { clamp, lerp } from './math'

export interface RoadPoint { x: number; z: number; tx: number; tz: number; y: number }
export interface Projection { s: number; lateral: number; tx: number; tz: number; y: number; grade: number }
const STEP = 2

export class Road {
  readonly length: number
  readonly samples: RoadPoint[]

  constructor(points: [x: number, z: number][], readonly height: (s: number) => number = () => 0, readonly halfWidth = 7) {
    const fine: [number, number][] = []
    for (let i = 0; i < points.length - 1; i++) {
      const [p0, p1, p2, p3] = [points[i - 1] ?? mirror(points[0], points[1]), points[i], points[i + 1], points[i + 2] ?? mirror(points[i + 1], points[i])]
      for (let k = 0; k < 40; k++) fine.push([0, 1].map((c) => catmull(p0[c], p1[c], p2[c], p3[c], k / 40)) as [number, number])
    }
    fine.push(points[points.length - 1])
    const at = [0]
    for (let i = 1; i < fine.length; i++) at.push(at[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]))
    this.length = at[at.length - 1]
    this.samples = []
    const n = Math.round(this.length / STEP)
    let j = 0
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * this.length
      while (j < at.length - 2 && at[j + 1] < s) j++
      const t = (s - at[j]) / (at[j + 1] - at[j])
      this.samples.push({ x: lerp(fine[j][0], fine[j + 1][0], t), z: lerp(fine[j][1], fine[j + 1][1], t), tx: 0, tz: 0, y: height(s) })
    }
    this.samples.forEach((p, i) => {
      const a = this.samples[Math.max(0, i - 1)], b = this.samples[Math.min(n, i + 1)]
      const l = Math.hypot(b.x - a.x, b.z - a.z)
      p.tx = (b.x - a.x) / l
      p.tz = (b.z - a.z) / l
    })
  }

  at(s: number, lateral = 0): RoadPoint {
    const f = clamp(s / this.length, 0, 1) * (this.samples.length - 1)
    const i = Math.min(Math.floor(f), this.samples.length - 2)
    const [a, b, t] = [this.samples[i], this.samples[i + 1], f - i]
    const tx = lerp(a.tx, b.tx, t), tz = lerp(a.tz, b.tz, t)
    return { x: lerp(a.x, b.x, t) - tz * lateral, z: lerp(a.z, b.z, t) + tx * lateral, tx, tz, y: lerp(a.y, b.y, t) }
  }

  /** Nearest point on the road. Lateral is positive to the right of travel. */
  project(x: number, z: number): Projection & { gap: number } {
    let best = 0, dist = Infinity
    this.samples.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < dist) { dist = d; best = i } })
    const p = this.samples[best]
    const along = (x - p.x) * p.tx + (z - p.z) * p.tz
    const spacing = this.length / (this.samples.length - 1)
    const s = clamp(best * spacing + along, 0, this.length)
    const q = this.at(s)
    const lateral = -(x - q.x) * q.tz + (z - q.z) * q.tx
    return { s, lateral, tx: q.tx, tz: q.tz, y: q.y, grade: (this.height(s + 1) - this.height(s - 1)) / 2, gap: Math.sqrt(dist) }
  }
}

const mirror = (a: [number, number], b: [number, number]): [number, number] => [2 * a[0] - b[0], 2 * a[1] - b[1]]
const catmull = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
