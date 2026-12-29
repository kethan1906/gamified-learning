/*
 * Makes JEEVERSE installable and quick to open. Built files have a hash in their name and never change, so they are kept.
 * Pages always come from the network first. Nothing under /api is ever stored: scores and accounts must be live.
 */
const KEEP = 'jeeverse-2', MOST = 220
self.addEventListener('install', (e) => { e.waitUntil(caches.open(KEEP).then((c) => c.addAll(['/offline.html', '/favicon.svg']))); self.skipWaiting() })
self.addEventListener('activate', (e) => { e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== KEEP) await caches.delete(k); await self.clients.claim() })()) })
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return
  if (request.mode === 'navigate') { e.respondWith(fetch(request).catch(() => caches.match('/offline.html'))); return }
  if (!url.pathname.startsWith('/assets/')) return
  e.respondWith((async () => {
    const cache = await caches.open(KEEP), had = await cache.match(request)
    if (had) return had
    const fresh = await fetch(request)
    if (fresh.ok && fresh.status === 200) { await cache.put(request, fresh.clone()); const all = await cache.keys(); for (const old of all.filter((k) => k.url.includes('/assets/')).slice(0, Math.max(0, all.length - MOST))) await cache.delete(old) }
    return fresh
  })())
})
