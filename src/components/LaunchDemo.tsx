/** The idea of JEEVERSE in one move: set the angle, launch, and see the working. Real physics, drawn as a flat picture so that it opens at once. */
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Minus, Plus, Rocket } from 'lucide-react'
import { Link } from 'react-router-dom'

const V = 21, G = 9.8, TARGET = 40, NEAR = 1.2, S = 9.6, X0 = 46, Y0 = 262
const rad = (a: number) => a * Math.PI / 180, range = (a: number) => V * V * Math.sin(2 * rad(a)) / G, time = (a: number) => 2 * V * Math.sin(rad(a)) / G
const at = (a: number, t: number) => [X0 + V * Math.cos(rad(a)) * t * S, Y0 - (V * Math.sin(rad(a)) * t - G * t * t / 2) * S] as const
const path = (a: number, upTo: number) => Array.from({ length: 41 }, (_, i) => at(a, upTo * i / 40)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')

export default function LaunchDemo() {
  const [angle, setAngle] = useState(48), [flight, setFlight] = useState<{ angle: number; t: number } | null>(null), [last, setLast] = useState<number | null>(null), frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  const flying = Boolean(flight) && flight!.t < 1, landed = last === null ? null : range(last), hit = landed !== null && Math.abs(landed - TARGET) <= NEAR
  const launch = () => {
    const a = angle, still = matchMedia('(prefers-reduced-motion: reduce)').matches, start = performance.now(), long = 650 + time(a) * 180
    cancelAnimationFrame(frame.current); setLast(null)
    const step = (now: number) => { const t = still ? 1 : Math.min(1, Math.max(0, (now - start) / long)); setFlight({ angle: a, t }); if (t < 1) frame.current = requestAnimationFrame(step); else setLast(a) }
    frame.current = requestAnimationFrame(step)
  }
  const [tx, ty] = at(angle, 0.17), ball = flight ? at(flight.angle, time(flight.angle) * flight.t) : null, turn = (by: number) => { setAngle((a) => Math.min(80, Math.max(10, a + by))) }
  return (
    <section className="overflow-hidden rounded-[var(--r-xl)] bg-[#10172f] text-white shadow-[var(--shadow-2)]" aria-label="Try it: hit the target">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5"><strong className="text-lg tracking-tight">Hit the target</strong><span className="flex flex-wrap gap-2 text-sm font-semibold"><span className="rounded-lg bg-white/10 px-2.5 py-1">Speed 21 m/s</span><span className="rounded-lg bg-white/10 px-2.5 py-1">Target at 40 m</span></span></div>
      <svg viewBox="0 0 520 290" className="block w-full" role="img" aria-label={`A launcher at ${angle} degrees and a target 40 metres away`}>
        <defs><linearGradient id="demo-sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#10172f" /><stop offset="1" stopColor="#24387e" /></linearGradient></defs>
        <rect width="520" height="264" fill="url(#demo-sky)" /><rect y="262" width="520" height="28" fill="#1d6b57" /><rect y="262" width="520" height="4" fill="#39a582" />
        {[10, 20, 30, 40].map((m) => <g key={m}><line x1={X0 + m * S} x2={X0 + m * S} y1="262" y2="269" stroke="#fff" strokeOpacity=".6" strokeWidth="2" /><text x={X0 + m * S} y="283" fill="#fff" fillOpacity=".8" fontSize="12" fontWeight="600" textAnchor="middle">{m} m</text></g>)}
        <ellipse cx={X0 + TARGET * S} cy="261" rx={NEAR * S + 7} ry="6" fill={hit ? '#5fd6a2' : '#ffc53d'} /><ellipse cx={X0 + TARGET * S} cy="261" rx={NEAR * S - 2} ry="3" fill="#10172f" /><path d={`M${X0 + TARGET * S} 258V212l24 8-24 9`} fill={hit ? '#5fd6a2' : '#ffc53d'} stroke={hit ? '#5fd6a2' : '#ffc53d'} strokeWidth="2.5" strokeLinejoin="round" />
        {flight && <path d={path(flight.angle, time(flight.angle) * flight.t)} fill="none" stroke="#a99bff" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />}
        <path d={`M${X0 + 26} 262a26 26 0 0 0 ${(26 * Math.cos(rad(angle)) - 26).toFixed(1)} ${(-26 * Math.sin(rad(angle))).toFixed(1)}`} fill="none" stroke="#ffc53d" strokeWidth="2" />
        <line x1={X0} y1={Y0} x2={tx} y2={ty} stroke="#dfe4ff" strokeWidth="13" strokeLinecap="round" /><circle cx={X0} cy={Y0} r="13" fill="#6f5ff5" />
        {ball && <circle cx={ball[0]} cy={ball[1]} r="7" fill="#fff" />}
      </svg>
      <div className="grid gap-4 bg-[#0c1226] p-5">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <label htmlFor="demo-angle" className="w-24"><span className="block text-sm text-[#b6bedf]">Angle</span><output className="text-3xl font-extrabold tabular-nums leading-none">{angle}°</output></label>
          <span className="flex min-w-[180px] flex-1 items-center gap-2"><button type="button" className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg bg-white/10 hover:bg-white/20" aria-label="One degree less" disabled={flying} onClick={() => turn(-1)}><Minus size={18} /></button><input id="demo-angle" type="range" min={10} max={80} value={angle} disabled={flying} onChange={(e) => setAngle(Number(e.target.value))} className="h-10 min-w-0 flex-1 cursor-pointer accent-[#8f80ff]" /><button type="button" className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-lg bg-white/10 hover:bg-white/20" aria-label="One degree more" disabled={flying} onClick={() => turn(1)}><Plus size={18} /></button></span>
          <button type="button" className="btn btn-primary" disabled={flying} onClick={launch}><Rocket size={18} aria-hidden />Launch</button>
        </div>
        <div className="min-h-[52px] text-[15px] leading-relaxed text-[#cdd3ee]" role="status">
          {landed === null ? 'Which angle lands the ball at 40 m? Try one.' : hit
            ? <><strong className="flex items-center gap-1.5 text-[#74e3b0]"><Check size={18} aria-hidden />Hit, at {landed.toFixed(1)} m.</strong> R = v² sin 2θ/g = 441 × sin {2 * last!}°/9.8 = {landed.toFixed(1)} m. <Link to="/play/arc" className="inline-flex items-center gap-1 font-bold text-white underline underline-offset-4">Play the full game<ArrowRight size={15} aria-hidden /></Link></>
            : <><strong className="text-[#ffcf5c]">Landed at {landed.toFixed(1)} m, {Math.abs(landed - TARGET).toFixed(1)} m too {landed < TARGET ? 'short' : 'far'}.</strong> R = v² sin 2θ/g. {last! < 45 === landed < TARGET ? 'Raise the angle.' : 'Lower the angle.'}</>}
        </div>
      </div>
    </section>
  )
}
