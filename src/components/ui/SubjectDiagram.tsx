/** One study diagram per subject, drawn in the page's own ink so it follows the theme. */
import type { ReactNode } from 'react'

const label = { fill: 'var(--ink)', fontSize: 14, fontFamily: '"Hanken Grotesk Variable", sans-serif', textAnchor: 'middle' as const }
const line = { stroke: 'var(--ink)', strokeWidth: 3, fill: 'none', strokeLinecap: 'round' as const }

const DIAGRAMS: Record<string, { title: string; caption: string; art: ReactNode }> = {
  physics: {
    title: 'Projectile path',
    caption: 'Gravity changes only the vertical velocity. The horizontal velocity stays the same all along the path, and at the top the vertical velocity is zero.',
    art: (
      <>
        <path d="M30 180H390" {...line} />
        <path d="M50 180Q200 -60 350 180" {...line} stroke="var(--c, var(--brand))" strokeDasharray="7 9" />
        {[[50, 180], [125, 90], [200, 60], [275, 90], [350, 180]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="9" fill="#ffe66b" stroke="var(--ink)" strokeWidth="3" />)}
        <path d="M212 60h52m-9-7 9 7-9 7" {...line} /><text x="290" y="58" {...label}>vₓ</text>
        <path d="M200 72v44m-7-9 7 9 7-9" {...line} stroke="var(--bad)" /><text x="216" y="112" {...label}>g</text>
        <text x="200" y="38" {...label}>highest point: vᵧ = 0</text><text x="200" y="202" {...label}>range</text>
      </>
    ),
  },
  chemistry: {
    title: 'Shells of a sodium atom',
    caption: 'Sodium (Z = 11) fills its shells 2, 8, 1. Losing the single outer electron leaves the stable 2, 8 arrangement, so it forms Na⁺.',
    art: (
      <>
        {[34, 62, 90].map((r) => <circle key={r} cx="200" cy="104" r={r} {...line} strokeWidth={2} />)}
        <circle cx="200" cy="104" r="18" fill="#9fdcc4" stroke="var(--ink)" strokeWidth="3" /><text x="200" y="109" {...label} fill="#12162d" fontWeight="700">11+</text>
        {[[34, 2], [62, 8], [90, 1]].flatMap(([r, n]) => Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2 - Math.PI / 5
          return <circle key={`${r}-${i}`} cx={200 + r * Math.cos(a)} cy={104 + r * Math.sin(a)} r="6" fill={r === 90 ? '#ffe66b' : 'var(--c, var(--brand))'} stroke="var(--ink)" strokeWidth="2" />
        }))}
        <text x="348" y="40" {...label}>outer electron</text><path d="M302 42 282 48" {...line} strokeWidth={2} />
      </>
    ),
  },
  biology: {
    title: 'An animal cell',
    caption: 'The nucleus holds the DNA, ribosomes build proteins from its instructions, and mitochondria supply the ATP that pays for it.',
    art: (
      <>
        <ellipse cx="200" cy="104" rx="150" ry="90" fill="#c5e08c" fillOpacity=".35" stroke="var(--ink)" strokeWidth="3" />
        <circle cx="176" cy="100" r="40" fill="#c9d3ea" stroke="var(--ink)" strokeWidth="3" /><circle cx="184" cy="92" r="12" fill="#12162d" />
        {[[276, 74, 20], [262, 146, -14], [94, 140, 30]].map(([x, y, a]) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${a})`}><ellipse rx="27" ry="14" fill="#ffe66b" stroke="var(--ink)" strokeWidth="3" /><path d="M-17 0l7-7 7 14 7-14 7 14 6-7" fill="none" stroke="#12162d" strokeWidth="2.5" /></g>
        ))}
        {[[238, 112], [226, 60], [118, 66], [102, 92], [204, 160], [150, 162], [312, 108]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4.5" fill="var(--ink)" />)}
        <text x="176" y="124" {...label} fill="#12162d" fontSize="13">nucleus</text>
        <text x="366" y="36" {...label}>mitochondrion</text><path d="M330 42 298 62" {...line} strokeWidth={2} />
        <text x="374" y="172" {...label}>ribosome</text><path d="M350 160 318 114" {...line} strokeWidth={2} />
      </>
    ),
  },
  mathematics: {
    title: 'The unit circle',
    caption: 'A point at angle θ on a circle of radius 1 has coordinates (cos θ, sin θ). The right triangle inside it gives sin²θ + cos²θ = 1.',
    art: (
      <>
        <path d="M90 104H310M200 8V200" {...line} strokeWidth={2} /><circle cx="200" cy="104" r="84" {...line} />
        <path d="M200 104H265V51Z" fill="#ffe66b" fillOpacity=".55" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
        <path d="M224 104a24 24 0 0 0-5-15" {...line} strokeWidth={2} />
        <circle cx="265" cy="51" r="7" fill="var(--c, var(--brand))" stroke="var(--ink)" strokeWidth="2" />
        <text x="236" y="97" {...label}>θ</text><text x="234" y="122" {...label}>cos θ</text><text x="290" y="84" {...label}>sin θ</text><text x="224" y="70" {...label}>1</text>
        <text x="338" y="40" {...label}>(cos θ, sin θ)</text>
      </>
    ),
  },
}

export default function SubjectDiagram({ subjectId }: { subjectId: string }) {
  const diagram = DIAGRAMS[subjectId]
  if (!diagram) return null
  return (
    <figure className="m-0 grid gap-3">
      <svg viewBox="0 0 430 210" className="block w-full" role="img" aria-label={diagram.title}>{diagram.art}</svg>
      <figcaption><strong>{diagram.title}.</strong> {diagram.caption}</figcaption>
    </figure>
  )
}
