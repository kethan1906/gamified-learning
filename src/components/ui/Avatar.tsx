import { readAvatar } from '../../../shared/progression'

/** The flat version of a student's figure, for lists. The arena draws the same one in 3D. */
export default function Avatar({ value, size = 40 }: { value: string; size?: number }) {
  const { color, hat } = readAvatar(value)
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden style={{ flex: 'none' }}>
      <circle cx="24" cy="24" r="24" fill="#e0e3e8" />
      <path d="M8 48c0-11 7-17 16-17s16 6 16 17z" fill={color.color} /><circle cx="24" cy="21" r="10.5" fill={color.color} stroke="#17191c" strokeOpacity=".18" />
      <circle cx="20.3" cy="21" r="1.7" fill="#17191c" /><circle cx="27.7" cy="21" r="1.7" fill="#17191c" />
      {hat.id === 'cap' && <path d="M13 17c0-7 5-10 11-10s11 3 11 10zM33 15h9v3h-9z" fill="#22304a" />}
      {hat.id === 'cone' && <><path d="M24 0l8 14H16z" fill="#e8522e" /><circle cx="24" cy="2" r="2.4" fill="#ffe66b" /></>}
      {hat.id === 'halo' && <ellipse cx="24" cy="9" rx="13" ry="4" fill="none" stroke="#3f8fe0" strokeWidth="2.2" />}
      {hat.id === 'crown' && <path d="M14 13V4l5 4 5-6 5 6 5-4v9z" fill="#ffc53d" stroke="#17191c" strokeOpacity=".25" />}
    </svg>
  )
}
