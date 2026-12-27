import * as THREE from 'three'
import { fbm, seeded } from '../sim/math'

export const canvasTexture = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false, color = true) => {
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  draw(canvas.getContext('2d')!)
  const t = new THREE.CanvasTexture(canvas)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

/** Tileable value-noise heights in 0..1. */
const heights = (size: number, cells: number, octaves: number) => {
  const out = new Float32Array(size * size)
  const rnd = seeded(size * 31 + cells)
  let amp = 0.5
  for (let o = 0; o < octaves; o++, cells *= 2, amp *= 0.5) {
    const grid = Array.from({ length: cells * cells }, rnd)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x / size) * cells, v = (y / size) * cells, i = Math.floor(u), j = Math.floor(v)
      const s = (u - i) ** 2 * (3 - 2 * (u - i)), t = (v - j) ** 2 * (3 - 2 * (v - j))
      const g = (a: number, b: number) => grid[(b % cells) * cells + (a % cells)]
      out[y * size + x] += amp * ((g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t)
    }
  }
  return out
}

/** A tileable normal map made from noise: asphalt grain, water ripples, plaster. */
export const normalTexture = (size: number, cells: number, octaves: number, strength: number) => {
  const h = heights(size, cells, octaves)
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const at = (a: number, b: number) => h[((b + size) % size) * size + ((a + size) % size)]
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y - 1) - at(x, y + 1)) * strength
    const l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4
    data[i] = (dx / l) * 127 + 128; data[i + 1] = (dy / l) * 127 + 128; data[i + 2] = 127 / l + 128; data[i + 3] = 255
  }
  const t = new THREE.DataTexture(data, size, size)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}

/** Grey grain that multiplies a surface colour, so close ground is not flat. */
export const grainTexture = (size: number, cells: number, low: number) => {
  const h = heights(size, cells, 5)
  return canvasTexture(size, size, (c) => {
    const im = c.createImageData(size, size)
    h.forEach((v, i) => { const g = 255 * (low + (1 - low) * v); im.data.set([g, g, g, 255], i * 4) })
    c.putImageData(im, 0, 0)
  }, true)
}

/** Four-lane asphalt, 14 m wide and 16 m long: worn wheel tracks, dashed lanes, solid edges, patches. */
export const roadTexture = (wet: boolean) => canvasTexture(1024, 1024, (c) => {
  c.fillStyle = wet ? '#2b2e31' : '#56555a'
  c.fillRect(0, 0, 1024, 1024)
  const im = c.getImageData(0, 0, 1024, 1024), rnd = seeded(7)
  for (let i = 0; i < im.data.length; i += 4) {
    const x = (i / 4) % 1024, lane = (x % 256) / 256
    const track = Math.exp(-((lane - 0.27) ** 2) / 0.006) + Math.exp(-((lane - 0.73) ** 2) / 0.006)
    const g = (rnd() - 0.5) * 30 - track * 8 + (fbm(x / 90, i / 4 / 1024 / 90, 3) - 0.45) * 12
    im.data[i] += g; im.data[i + 1] += g; im.data[i + 2] += g
  }
  c.putImageData(im, 0, 0)
  c.strokeStyle = 'rgba(20,20,22,.55)'
  c.lineWidth = 3
  for (let k = 0; k < 7; k++) { c.beginPath(); let x = rnd() * 1024, y = rnd() * 1024; c.moveTo(x, y); for (let j = 0; j < 12; j++) { x += (rnd() - 0.5) * 60; y += rnd() * 26; c.lineTo(x, y) } c.stroke() }
  c.fillStyle = 'rgba(236,232,220,.9)'
  for (const x of [256, 768]) for (const y of [0, 512]) c.fillRect(x - 5, y + 90, 10, 200)
  c.fillRect(18, 0, 11, 1024); c.fillRect(995, 0, 11, 1024)
  c.fillStyle = 'rgba(240,170,30,.95)'
  c.fillRect(501, 0, 9, 1024); c.fillRect(516, 0, 9, 1024)
}, true)

/** Text on a sign. */
export const signTexture = (lines: string[], background: string, ink: string, w = 1024, h = 256) => canvasTexture(w, h, (c) => {
  c.fillStyle = background
  c.fillRect(0, 0, w, h)
  c.fillStyle = ink
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const size = (h / lines.length) * 0.72
  lines.forEach((text, i) => {
    let px = size
    do { c.font = `800 ${px}px "Saira Variable", "Arial Narrow", sans-serif`; px -= 4 } while (c.measureText(text).width > w * 0.92 && px > 12)
    c.fillText(text, w / 2, (h / lines.length) * (i + 0.54))
  })
})

/** Soft round sprite for smoke, spray, foam and light pools. */
export const puffTexture = () => canvasTexture(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 31)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
})
