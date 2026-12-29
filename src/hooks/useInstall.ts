/** The browser's own "install this app" prompt, kept until somebody asks for it. */
import { useSyncExternalStore } from 'react'

interface Prompt extends Event { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: string }> }
let waiting: Prompt | null = null
const tell = new Set<() => void>(), set = (p: Prompt | null) => { waiting = p; tell.forEach((f) => f()) }
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); set(e as Prompt) })
addEventListener('appinstalled', () => set(null))
export const useInstall = () => {
  const p = useSyncExternalStore((f) => { tell.add(f); return () => tell.delete(f) }, () => waiting), standalone = matchMedia('(display-mode: standalone)').matches || Boolean((navigator as { standalone?: boolean }).standalone)
  return { standalone, ios: /iphone|ipad/i.test(navigator.userAgent), install: p && (async () => { await p.prompt(); await p.userChoice; set(null) }) }
}
