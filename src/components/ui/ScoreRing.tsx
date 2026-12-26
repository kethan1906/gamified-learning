import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

/** The result of a quiz as a ring that fills to `share` (0 to 1): the one loud element of the page. */
export default function ScoreRing({ share, children }: { share: number; children: ReactNode }) {
  const ring = { cx: 130, cy: 130, r: 112, fill: 'none', strokeWidth: 16 }
  return (
    <div className="relative mx-auto w-full max-w-[270px]">
      <svg viewBox="0 0 260 260" className="block w-full -rotate-90" aria-hidden>
        <circle {...ring} stroke="var(--track)" />
        {share > 0 && <motion.circle {...ring} stroke="var(--primary)" initial={{ pathLength: 0 }} animate={{ pathLength: share }} transition={{ duration: 0.9, ease: 'easeOut' }} />}
      </svg>
      <div className="absolute inset-0 grid place-content-center gap-1 text-center">{children}</div>
    </div>
  )
}
