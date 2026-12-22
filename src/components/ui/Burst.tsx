import type { ReactNode } from 'react'
import { motion } from 'framer-motion'

const POINTS = 18

/** Points of a jagged star around the centre of a 400 x 300 box, alternating long and short. */
const outline = Array.from({ length: POINTS * 2 }, (_, i) => {
  const angle = (i / (POINTS * 2)) * Math.PI * 2 - Math.PI / 2
  const reach = i % 2 ? 0.74 : 0.92 + 0.07 * ((i / 2) % 3)
  return `${(200 + Math.cos(angle) * 190 * reach).toFixed(1)},${(150 + Math.sin(angle) * 142 * reach).toFixed(1)}`
}).join(' ')

/** The score burst: the one loud element of the page. */
export default function Burst({ children }: { children: ReactNode }) {
  return (
    <motion.div className="relative mx-auto w-full max-w-[400px]" initial={{ scale: 0.6, rotate: -8, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
      <svg viewBox="0 0 400 300" className="block w-full" aria-hidden><polygon points={outline} fill="#ffcb3d" stroke="#16213e" strokeWidth="5" strokeLinejoin="round" /></svg>
      <div className="absolute inset-0 grid place-content-center text-center text-[#16213e]">{children}</div>
    </motion.div>
  )
}
