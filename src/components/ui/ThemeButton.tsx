import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../lib/theme'

/** Switches between light and dark. Following the device is a choice in the settings. */
export default function ThemeButton() {
  const { setMode } = useTheme()
  const flip = () => setMode(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')
  return <button type="button" className="chip !w-10 justify-center !px-0" aria-label="Switch between light and dark" title="Light or dark" onClick={flip}><Moon size={18} aria-hidden className="block [[data-theme=dark]_&]:hidden" /><Sun size={18} aria-hidden className="hidden [[data-theme=dark]_&]:block" /></button>
}
