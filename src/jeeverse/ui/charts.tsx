import { useMemo } from 'react'
import type { Graph, RouteTrace, Series } from '../sim/types'
import type { Vec } from '../sim/river'

const nice = (lo: number, hi: number, n = 4) => {
  const span = hi - lo || 1, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw)!
  const from = Math.floor(lo / step) * step, out: number[] = []
  for (let v = from; v <= hi + step * 0.999; v += step) out.push(Math.round(v / step) * step)
  return out
}
const path = (pts: [number, number][], x: (v: number) => number, y: (v: number) => number) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${x(a).toFixed(1)} ${y(b).toFixed(1)}`).join('')

/** Your data as a solid line, the ideal as dashes. Scales come from the data. */
export function Chart({ graph }: { graph: Graph }) {
  const W = 340, H = 200, L = 40, B = 34, T = 12, R = 10
  const { x, y, xs, ys } = useMemo(() => {
    const all = graph.series.flatMap((s) => s.points)
    const [ax, ay] = [all.map((p) => p[0]), all.map((p) => p[1])]
    let [lo, hi] = [Math.min(...ay), Math.max(...ay)]
    if (hi - lo < 1) { lo -= 1; hi += 1 }
    if (lo > 0 && lo < hi * 0.6) lo = 0
    const xs = nice(Math.min(...ax), Math.max(...ax)), ys = nice(lo, hi)
    const [x0, x1] = [Math.min(...ax), Math.max(...ax, Math.min(...ax) + 1e-6)], [y0, y1] = [ys[0], ys[ys.length - 1]]
    return { xs: xs.filter((v) => v >= x0 - 1e-9 && v <= x1 + 1e-9), ys, x: (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - R), y: (v: number) => H - B - ((v - y0) / (y1 - y0)) * (H - B - T) }
  }, [graph])
  const tick = (v: number) => String(+v.toFixed(2))
  return (
    <figure className="box">
      <h3 style={{ fontSize: 16 }}>{graph.title}</h3>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={graph.title} style={{ display: 'block' }}>
        {ys.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={Math.abs(v) < 1e-9 ? 2 : 1} /><text x={L - 6} y={y(v) + 4} textAnchor="end" fill="var(--dim)" fontSize="11.5">{tick(v)}</text></g>)}
        {xs.map((v) => <text key={v} x={x(v)} y={H - B + 15} textAnchor="middle" fill="var(--dim)" fontSize="11.5">{tick(v)}</text>)}
        <text x={W - R} y={H - 4} textAnchor="end" fill="var(--dim)" fontSize="12">{graph.x}</text><text x={L + 4} y={T + 2} fill="var(--dim)" fontSize="12">{graph.y}</text>
        {[...graph.series].sort((a, b) => Number(!!b.ideal) - Number(!!a.ideal)).map((s) => <path key={s.name} d={path(s.points, x, y)} fill="none" stroke={color(s)} strokeWidth={s.ideal ? 2.5 : 3} strokeDasharray={s.ideal ? '7 5' : undefined} strokeLinejoin="round" strokeLinecap="round" />)}
      </svg>
      {graph.series.length > 1 && <div style={{ display: 'flex', gap: 16, fontSize: 13.5 }}>{graph.series.map((s) => <span key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 6 }}><svg width="22" height="6" aria-hidden><line x1="0" x2="22" y1="3" y2="3" stroke={color(s)} strokeWidth="3" strokeDasharray={s.ideal ? '6 4' : undefined} /></svg>{s.name}</span>)}</div>}
      {graph.note && <figcaption>{graph.note}</figcaption>}
    </figure>
  )
}
const color = (s: Series) => (s.ideal ? '#f7f1e3' : '#ff6a2b')

/** Small graph in the corner of the HUD, drawn from the running simulation. */
export function LiveGraph({ label, unit, points, target, max, min = 0 }: { label: string; unit: string; points: [number, number][]; target: [number, number][] | null; max: number; min?: number }) {
  const W = 180, H = 86
  const all = [...points, ...(target ?? [])]
  const x0 = Math.min(...all.map((p) => p[0]), 0 + (all[0]?.[0] ?? 0)), x1 = Math.max(x0 + 4, ...all.map((p) => p[0]))
  const x = (v: number) => 6 + ((v - x0) / (x1 - x0)) * (W - 12), y = (v: number) => H - 6 - (Math.min(Math.max(v, min), max) - min) / (max - min) * (H - 26)
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} live graph`}>
      <text x="8" y="14" fill="#f7f1e3" fontSize="12" fontWeight="600">{label} ({unit})</text>
      {min < 0 && <line x1="6" x2={W - 6} y1={y(0)} y2={y(0)} stroke="rgb(247 241 227 / .3)" />}
      {target && <path d={path(target, x, y)} fill="none" stroke="#f7f1e3" strokeWidth="1.6" strokeDasharray="5 4" />}
      {points.length > 1 && <path d={path(points, x, y)} fill="none" stroke="#ff6a2b" strokeWidth="2.4" strokeLinejoin="round" />}
    </svg>
  )
}

const Head = ({ id, fill }: { id: string; fill: string }) => <marker id={id} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill={fill} /></marker>
/** The velocity triangle, to scale. Across is up, downstream is right. */
export function Triangle({ water, current, size = 150, labels = true }: { water: Vec; current: Vec; size?: number; labels?: boolean }) {
  const ground: Vec = [water[0] + current[0], water[1] + current[1]]
  const pts: Vec[] = [[0, 0], water, ground]
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1), k = (size - 50) / span
  const at = ([a, b]: Vec): [number, number] => [size / 2 + (a - (Math.max(...xs) + Math.min(...xs)) / 2) * k, size / 2 - (b - (Math.max(...ys) + Math.min(...ys)) / 2) * k]
  const flat = Math.abs(water[1]) < 0.4, up = flat ? 11 : 0
  const [o, w, g] = pts.map(at)
  const seg = (a: number[], b: number[], c: string, id: string, dy = 0) => <line x1={a[0]} y1={a[1] + dy} x2={b[0]} y2={b[1] + dy} stroke={c} strokeWidth="4" markerEnd={`url(#${id})`} />
  const f = (v: Vec) => Math.hypot(...v).toFixed(1)
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Velocity triangle" style={{ flex: 'none' }}>
        <defs><Head id="hw" fill="#ff8a3c" /><Head id="hc" fill="#46b8ff" /><Head id="hg" fill="#fff3c9" /></defs>
        {seg(o, w, '#ff8a3c', 'hw', -up)}{seg(w, g, '#46b8ff', 'hc', 0)}{seg(o, g, '#fff3c9', 'hg', up)}
      </svg>
      {labels && <div className="num" style={{ display: 'grid', gap: 3, fontWeight: 600, fontSize: 14 }}><span style={{ color: '#ff8a3c' }}>Boat in water {f(water)}</span><span style={{ color: '#46b8ff' }}>River {f(current)}</span><span style={{ color: '#fff3c9' }}>Over ground {f(ground)} m/s</span></div>}
    </div>
  )
}

export function RouteMap({ route }: { route: RouteTrace }) {
  const all = route.roads.flat().concat(route.path), xs = all.map((p) => p[0]), zs = all.map((p) => p[1])
  const box = [Math.min(...xs) - 40, Math.min(...zs) - 40, Math.max(...xs) - Math.min(...xs) + 80, Math.max(...zs) - Math.min(...zs) + 80]
  const d = (p: [number, number][]) => p.map(([x, z], i) => `${i ? 'L' : 'M'}${x.toFixed(0)} ${z.toFixed(0)}`).join(''), [a, b] = [route.path[0], route.path[route.path.length - 1]]
  return (
    <figure className="box">
      <h3 style={{ fontSize: 16 }}>Your route from above</h3>
      <svg viewBox={box.join(' ')} width="100%" style={{ maxHeight: 340, display: 'block' }} role="img" aria-label="Map of the route driven and the displacement">
        <defs><Head id="hd" fill="#f2b632" /></defs>
        {route.roads.map((r, i) => <path key={i} d={d(r)} fill="none" stroke="rgb(247 241 227 / .2)" strokeWidth="15" strokeLinecap="round" />)}
        <path d={d(route.path)} fill="none" stroke="#ff6a2b" strokeWidth="6" strokeLinejoin="round" />
        <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#f2b632" strokeWidth="6" strokeDasharray="16 9" markerEnd="url(#hd)" />
        {[[a, route.from], [b, route.to]].map(([p, t]) => <g key={t as string}><circle cx={(p as number[])[0]} cy={(p as number[])[1]} r="17" fill="#f7f1e3" /><text x={(p as number[])[0]} y={(p as number[])[1] + 8} textAnchor="middle" fontSize="24" fontWeight="800" fill="#0d1719">{t as string}</text></g>)}
      </svg>
      <figcaption><span style={{ color: '#ff6a2b' }}>Orange: distance.</span> <span style={{ color: '#f2b632' }}>Gold: displacement.</span></figcaption>
    </figure>
  )
}

export function RiverMap({ width, target, paths }: { width: number; target: number; paths: { name: string; points: [number, number][]; ideal?: boolean }[] }) {
  const xs = paths.flatMap((p) => p.points.map((q) => q[0])).concat(0, target), lo = Math.min(...xs) - 25, w = Math.max(...xs) - lo + 25
  return (
    <figure className="box">
      <h3 style={{ fontSize: 16 }}>Your crossing from above</h3>
      <svg viewBox={`${lo} -16 ${w} ${width + 32}`} width="100%" style={{ maxHeight: 300, display: 'block' }} role="img" aria-label="Path across the river">
        <rect x={lo} y={0} width={w} height={width} fill="#0f4a55" />
        <line x1="0" x2="0" y1="0" y2={width} stroke="rgb(247 241 227 / .4)" strokeDasharray="4 4" />
        {paths.map((p) => <path key={p.name} d={p.points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${(width - y).toFixed(1)}`).join('')} fill="none" stroke={p.ideal ? '#fff3c9' : '#ff6a2b'} strokeWidth="2.6" strokeLinecap="round" />)}
        <rect x={target - 6} y={-8} width="12" height="8" fill="#f2b632" /><rect x={-6} y={width} width="12" height="8" fill="#f7f1e3" />
      </svg>
      <figcaption>The river flows to the right. {paths.length > 1 ? 'Cream: shortest time. Orange: shortest path.' : 'Gold marks the target.'}</figcaption>
    </figure>
  )
}
