// Offline support: the last version you opened is kept on the device, so it opens without a connection.
// Pages are fetched network-first (so updates arrive), assets cache-first (they are content-hashed).
// Every build lists its files in precache.json (see vite.config.ts).
const CACHE = 'mt-v3'
const EXTRA = ['./manifest.webmanifest', './favicon.svg']

const lists = (res) => (res && res.ok ? res.json() : [])

/** Save this version's files and page. The page is saved last, so it never points at missing files. */
async function saveVersion(page) {
  const cache = await caches.open(CACHE)
  const listRes = await fetch('./precache.json', { cache: 'no-store' })
  if (!listRes.ok) return
  const saved = await cache.match('./precache.json')
  const before = await lists(saved)
  const now = await lists(listRes.clone())
  for (const f of now) if (!(await cache.match(f))) await cache.add(f)
  await cache.put('./index.html', page)
  if (JSON.stringify(before) === JSON.stringify(now)) return
  await cache.put('./precache.json', listRes)
  // Keep this version and the one before it (a tab may still be using that); drop older files.
  const keep = new Set([...now, ...before].map((f) => new URL(f, self.location).href))
  for (const req of await cache.keys()) if (req.url.includes('/assets/') && !keep.has(req.url)) await cache.delete(req)
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      await (await caches.open(CACHE)).addAll(EXTRA)
      const page = await fetch('./index.html', { cache: 'no-store' })
      if (!page.ok) throw new Error('page not available')
      await saveVersion(page)
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('mt-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return // APIs and other sites: straight to the network
  if (req.mode === 'navigate') {
    const network = fetch(req)
    // Copy the page right away: once the browser has started reading it, it can no longer be copied.
    const copy = network.then((res) => (res.ok ? res.clone() : null))
    e.waitUntil(copy.then((page) => page && saveVersion(page)).catch(() => {}))
    e.respondWith(network.catch(() => caches.match('./index.html')))
    return
  }
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && url.pathname.includes('/assets/')) {
            const copy = res.clone()
            e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)))
          }
          return res
        }),
    ),
  )
})
