/** Checks the live site from outside, without an account and without writing anything: `npm run live`. */
const site = (process.argv[2] ?? 'https://jeeverse-kethan.onrender.com').replace(/\/$/, ''), failed: string[] = []
const check = async (name: string, f: () => Promise<boolean>) => { const ok = await f().catch((e) => { console.log(String(e)); return false }); console.log(ok ? 'ok    ' : 'FAILED', name); if (!ok) failed.push(name) }
const status = async (path: string) => (await fetch(site + path, { signal: AbortSignal.timeout(90_000) })).status

/** The answer to an upgrade request. 401 means that the line reached our match server, which then asked who we are. */
const upgrade = async (path: string, origin = site) => {
  const { request } = await import(site.startsWith('https') ? 'node:https' : 'node:http') as typeof import('node:https')
  return new Promise<number>((ok, no) => {
    const r = request(site + path, { headers: { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', Origin: origin }, timeout: 30_000 })
    r.on('response', (x) => { x.resume(); ok(x.statusCode!) }); r.on('upgrade', (x, s) => { s.destroy(); ok(x.statusCode!) }); r.on('timeout', () => r.destroy(new Error('No answer'))); r.on('error', no); r.end()
  })
}

await check('the site and its database answer', async () => (await status('/api/ready')) === 200)
await check('the first page opens', async () => (await status('/')) === 200)
await check('the app can be installed (manifest and service worker)', async () => (await status('/manifest.webmanifest')) === 200 && (await status('/sw.js')) === 200)
await check('accounts are private', async () => (await status('/api/dashboard')) === 401)
await check('admin is closed', async () => [401, 403].includes(await status('/api/admin/users')))
await check('the live line reaches the match server, which asks for an account', async () => (await upgrade('/ws')) === 401)
await check('another site cannot open the live line', async () => (await upgrade('/ws', 'https://example.com')) === 403)
if (failed.length) process.exit(1)
export {}
