export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smoothstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
/** Frame-rate independent approach to a target. */
export const damp = (from: number, to: number, rate: number, dt: number) => lerp(from, to, 1 - Math.exp(-rate * dt))
export const G = 9.8
export const DEG = 180 / Math.PI
/** 100 when `error` is at most `full`, falling in a straight line to 0 at `zero`. */
export const band = (error: number, full: number, zero: number) => clamp(100 * (1 - (Math.abs(error) - full) / (zero - full)), 0, 100)
export const seeded = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }

const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
export const noise2 = (x: number, y: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), u = smoothstep(0, 1, x - xi), v = smoothstep(0, 1, y - yi)
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v)
}
export const fbm = (x: number, y: number, octaves = 4) => {
  let sum = 0, amp = 0.5
  for (let i = 0; i < octaves; i++) { sum += amp * noise2(x, y); x = x * 2.03 + 17; y = y * 2.03 + 31; amp *= 0.5 }
  return sum
}
