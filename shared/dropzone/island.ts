/** The island of DropZone: its shape, its buildings and what the ground is made of. Drawn by the browser, walked on by the server. */
export const ISLAND = { shore: 300, edge: 420 }
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Named places. `flat` is the radius that is levelled to the height `y`. */
export const PLACES = [
  { id: 'town', name: 'Newton Town', x: 120, z: 70, y: 9, flat: 62 }, { id: 'meadow', name: 'Galileo Meadow', x: 30, z: -70, y: 8, flat: 70 }, { id: 'range', name: 'Target Range', x: -150, z: 95, y: 8, flat: 66 },
  { id: 'lake', name: 'Glass Lake', x: 165, z: -115, y: 11, flat: 52 }, { id: 'camp', name: 'Training Camp', x: -30, z: 185, y: 7, flat: 48 }, { id: 'peak', name: 'Mount Stokes', x: -135, z: -115, y: 0, flat: 0 },
] as const
export type PlaceId = (typeof PLACES)[number]['id']
export const place = (id: PlaceId) => PLACES.find((p) => p.id === id)!
const LAKE = { ...place('lake'), r: 40 }

/** The river comes down from the mountain, passes the bridge and reaches the sea in the east. */
const riverZ = (x: number) => 14 + 16 * Math.sin(x / 52)
export const height = (x: number, z: number): number => {
  const far = Math.hypot(x, z) + 22 * Math.sin(Math.atan2(z, x) * 5) + 9 * Math.sin(x / 31 + 2) * Math.cos(z / 27)
  const hills = 9 + 4.2 * Math.sin(x / 41) * Math.cos(z / 36 + 1) + 2 * Math.sin(x / 17 + z / 23)
  const p = place('peak'), up = Math.max(0, 1 - Math.hypot(x - p.x, z - p.z) / 105)
  let h = hills + up * up * (92 + 12 * Math.sin(x / 9) * Math.cos(z / 11))
  for (const s of PLACES) if (s.flat) h = mix(s.y, h, smooth(s.flat * 0.8, s.flat * 1.25, Math.hypot(x - s.x, z - s.z)))
  if (x > -75) h = mix(-3.2, h, Math.max(smooth(7, 17, Math.abs(z - riverZ(x))), 1 - smooth(-75, -50, x)))
  return mix(h, -14, smooth(ISLAND.shore - 45, ISLAND.shore + 55, far))
}

/** Solid blocks. The player can land on a roof, and walks around walls. */
export interface Block { x: number; z: number; w: number; d: number; h: number; kind: 'house' | 'tower' | 'hangar' | 'crate'; base: number }
const block = (kind: Block['kind'], x: number, z: number, w: number, d: number, h: number): Block => ({ kind, x, z, w, d, h, base: height(x, z) - 0.3 })
export const BLOCKS: Block[] = [
  block('tower', 120, 70, 16, 16, 26), block('house', 92, 50, 14, 11, 7), block('house', 96, 88, 12, 14, 8), block('house', 146, 48, 13, 13, 9), block('house', 150, 90, 15, 11, 7), block('house', 122, 106, 13, 10, 10), block('house', 118, 36, 11, 12, 8), block('house', 166, 68, 11, 15, 11),
  block('hangar', -30, 208, 34, 18, 11), block('house', -58, 176, 10, 10, 6), block('house', -4, 172, 10, 12, 6),
  block('crate', -128, 70, 4, 4, 3), block('crate', -120, 116, 4, 4, 3), block('crate', -168, 126, 5, 4, 3.4), block('crate', 14, -40, 4, 4, 3), block('crate', 58, -92, 5, 5, 3.4), block('crate', -8, -96, 4, 5, 3), block('crate', 96, -30, 4, 4, 3), block('crate', -60, 60, 4, 4, 3),
]
/** The bridge: only its deck carries. */
export const BRIDGE = { x: 40, z: riverZ(40), w: 9, d: 46, top: 8.6 }
export type Ground = 'water' | 'ice' | 'rock' | 'sand' | 'grass' | 'roof'
export const GRIP: Record<Ground, number> = { water: 0.25, ice: 0.02, rock: 0.75, sand: 0.5, grass: 0.6, roof: 0.7 }
const inside = (b: { x: number; z: number; w: number; d: number }, x: number, z: number, pad = 0) => Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(z - b.z) < b.d / 2 + pad

/** What somebody at height `y` stands on: the highest surface that is not above their knees. */
export const footing = (x: number, z: number, y: number): { y: number; ground: Ground } => {
  const land = height(x, z), ice = Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r
  let top = land < 0 ? 0 : land, ground: Ground = land < 0 ? 'water' : ice ? 'ice' : land > 34 ? 'rock' : land < 2.4 ? 'sand' : 'grass'
  for (const b of BLOCKS) if (inside(b, x, z)) { const roof = b.base + b.h; if (y > roof - 0.8 && roof > top) { top = roof; ground = 'roof' } }
  if (inside(BRIDGE, x, z) && y > BRIDGE.top - 0.8 && BRIDGE.top > top) { top = BRIDGE.top; ground = 'roof' }
  return { y: top, ground }
}
/** Push somebody out of the walls. */
export const outside = (x: number, z: number, y: number, r = 0.5) => {
  for (const b of BLOCKS) if (y < b.base + b.h - 0.8 && inside(b, x, z, r)) {
    const dx = b.w / 2 + r - Math.abs(x - b.x), dz = b.d / 2 + r - Math.abs(z - b.z)
    if (dx < dz) x = b.x + Math.sign(x - b.x || 1) * (b.w / 2 + r); else z = b.z + Math.sign(z - b.z || 1) * (b.d / 2 + r)
  }
  return { x, z }
}
/** Is a point inside a wall or under the ground? Used for foam balls. */
export const solid = (x: number, y: number, z: number) => y < Math.max(0, height(x, z)) || BLOCKS.some((b) => y < b.base + b.h && inside(b, x, z))
