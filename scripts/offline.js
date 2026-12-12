// The build prepends a content hash and a closed list of public, same-origin files.
self.addEventListener('install', (event) =>
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(urls))),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('type-') && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== location.origin) return
  const path = urls.includes(url.pathname + '/') ? url.pathname + '/' : url.pathname
  if (!urls.includes(path)) return
  event.respondWith(
    caches.open(version).then(async (cache) => (await cache.match(path)) || fetch(event.request)),
  )
})
