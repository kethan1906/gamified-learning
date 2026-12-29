/** Light, dark, or whatever the device uses. Kept on the device. */
import { Store, useStore } from '../jeeverse/core/store'

export type Mode = 'system' | 'light' | 'dark'
const store = new Store<{ mode: Mode }>({ mode: 'system' }, 'jeeverse-theme'), device = matchMedia('(prefers-color-scheme: dark)')
const shown = () => { const { mode } = store.get(); return mode === 'system' ? (device.matches ? 'dark' : 'light') : mode }
const apply = () => { document.documentElement.dataset.theme = shown(); document.querySelector('meta[name=theme-color]')?.setAttribute('content', shown() === 'dark' ? '#0b0f20' : '#f6f7fc') }
/** Before the first paint, so the page never flashes in the other theme. */
export const startTheme = () => { apply(); store.subscribe(apply); device.addEventListener('change', apply) }
export const useTheme = () => ({ mode: useStore(store).mode, setMode: (mode: Mode) => store.set({ mode }) })
