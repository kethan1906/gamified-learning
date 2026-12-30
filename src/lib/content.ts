/** Names, texts and visibility that admins changed. The last known state is used at once; the newest is asked for at the start. */
import { NOTHING, setContent, type SiteContent } from '../../shared/content'

const KEY = 'jeeverse-content'
const stored = () => { try { return localStorage.getItem(KEY) } catch { return null } }
const apply = (text: string) => { const c = JSON.parse(text) as SiteContent; if (!Array.isArray(c.units) || !Array.isArray(c.games)) throw new Error('Not the content'); setContent({ ...NOTHING, ...c }) }
const ask = async (wait: number) => { const r = await fetch('/api/content', { signal: AbortSignal.timeout(wait) }); if (!r.ok) throw new Error(String(r.status)); return r.text() }

/** Waits only on the first visit, and then not for long: without an answer the built-in names are shown. `changed` runs when the newest differs from what is on the screen. */
export const startContent = async (changed: () => void) => {
  let shown = stored()
  try { if (shown) apply(shown) } catch { shown = null }
  const newest = ask(shown ? 20_000 : 3000).then((text) => { const same = text === shown; apply(text); try { localStorage.setItem(KEY, text) } catch { /* private window */ } return same }, () => true)
  if (shown) void newest.then((same) => { if (!same) changed() })
  else await newest
}
/** After an admin has changed something. */
export const refreshContent = async () => { const text = await ask(20_000); apply(text); try { localStorage.setItem(KEY, text) } catch { /* private window */ } }
