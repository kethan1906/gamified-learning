/** What a finished mission reports. The results screen is drawn only from this, and this is built only from recorded samples. */
export interface Part { label: string; weight: number; score: number; detail: string }
export interface Series { name: string; points: [number, number][]; ideal?: boolean }
export interface Graph { title: string; x: string; y: string; series: Series[]; note?: string }
export interface MathStep { title: string; lines: string[] }
export interface Stat { label: string; value: string }
export interface RouteTrace { path: [number, number][]; roads: [number, number][][]; from: string; to: string }
export interface Result {
  score: number; accuracy: number; time: number
  parts: Part[]; stats: Stat[]; mistakes: string[]; graphs: Graph[]; maths: MathStep[]
  route?: RouteTrace
}

export const total = (parts: Part[]) => Math.round(parts.reduce((s, p) => s + p.weight * p.score, 0) / parts.reduce((s, p) => s + p.weight, 0))
export const thin = (points: [number, number][], max = 160) => {
  const step = Math.max(1, Math.ceil(points.length / max))
  return points.filter((_, i) => i % step === 0 || i === points.length - 1)
}
/** Fixed decimals, without the "-0.0" that rounding a tiny negative number gives. */
const fixed = (x: number, digits: number) => { const s = x.toFixed(digits); return Number(s) === 0 ? s.replace('-', '') : s }
export const f1 = (x: number) => fixed(x, 1)
export const f2 = (x: number) => fixed(x, 2)
