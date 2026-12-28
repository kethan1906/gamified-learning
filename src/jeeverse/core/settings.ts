import { Store } from './store'

export type Tier = 'low' | 'medium' | 'high'
export interface Settings { quality: 'auto' | Tier; music: number; sfx: number; steering: number; paint: string; car: number }
export const settings = new Store<Settings>({ quality: 'auto', music: 0.35, sfx: 0.8, steering: 1, paint: 'sky', car: 1 }, 'jeeverse-settings')
// The coupe arrived in sky blue: show it once to players whose saved paint is from the car before it.
if (settings.get().car < 2) settings.set((s) => ({ ...s, car: 2, paint: 'sky' }))

export const isTouch = () => matchMedia('(pointer: coarse)').matches

/** A first guess at what the device can draw. The stage lowers its resolution afterwards if frames run long. */
export const detectTier = (): Tier => {
  const { hardwareConcurrency: cores = 4 } = navigator
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 4
  if (isTouch()) return cores >= 8 && memory >= 6 ? 'medium' : 'low'
  return cores >= 8 && memory >= 8 && !sharedGraphics() ? 'high' : 'medium'
}
let shared: boolean | null = null
/** Many fast laptops draw with the graphics built into the processor. Core count says nothing about that. */
const sharedGraphics = () => {
  if (shared !== null) return shared
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info'), name = gl && String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    shared = !name || /intel(?!.*\barc\b)|radeon\(tm\) graphics|vega \d|swiftshader|llvmpipe|basic render/i.test(name)
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { shared = true }
  return shared
}
export const activeTier = (): Tier => { const q = settings.get().quality; return q === 'auto' ? detectTier() : q }
