/** Seeded randomness, so the server and the browser build the same level or question from the same seed. */
export interface Rng { next: () => number; int: (lo: number, hi: number) => number; pick: <T>(items: readonly T[]) => T; shuffle: <T>(items: readonly T[]) => T[] }

export const hash = (text: string) => {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619)
  return h >>> 0
}
/** mulberry32: small, fast, and even enough for games. */
export const rng = (seed: string | number): Rng => {
  let a = typeof seed === 'string' ? hash(seed) : seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1))
  return {
    next, int, pick: (items) => items[int(0, items.length - 1)],
    shuffle: (items) => { const out = [...items]; for (let i = out.length - 1; i > 0; i--) { const j = int(0, i); [out[i], out[j]] = [out[j], out[i]] } return out },
  }
}
