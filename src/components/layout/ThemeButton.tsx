import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../hooks/useTheme'

export default function ThemeButton() {
  const { theme, toggle } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  return <button type="button" className="chip" onClick={toggle} aria-label={`Switch to ${next} theme`}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
}
