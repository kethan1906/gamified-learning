import { useId } from 'react'

/** The J of JEEVERSE with an electron on its orbit. */
export default function Logo({ size = 32 }: { size?: number }) {
  // Its own name each time: a gradient that belongs to a hidden copy is not painted.
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7565ff" /><stop offset="1" stopColor="#2f6bff" /></linearGradient></defs>
      <rect width="64" height="64" rx="17" fill={`url(#${id})`} /><ellipse cx="32" cy="33" rx="25" ry="10.5" transform="rotate(-28 32 33)" fill="none" stroke="#fff" strokeOpacity=".42" strokeWidth="2.6" />
      <path d="M41 14H30.500v24c0 4-1.700 6-5 6-2.900 0-4.700-1.600-5.900-4.400l-8 4.700C14 50 18.700 53 25.700 53 35 53 41 47.600 41 38z" fill="#fff" /><circle cx="53.500" cy="21" r="5.200" fill="#ffc53d" />
    </svg>
  )
}
