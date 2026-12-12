const CACHE = 'soltura-app'
const PAGE = '/'
const EXTRAS = ['/favicon.svg', '/manifest.json', '/icon-192.png']
const SLOW_PAGE_MS = 4000

async function saveApp(page) {
  const cache = await caches.open(CACHE)
  const html = await page.clone().text()
  const assets = new Set(html.match(/\/assets\/[^"']+/g) ?? [])
  for (const asset of [...assets]) {
    const response = (await cache.match(asset)) ?? (await fetch(asset))
    if (!response.ok) throw new Error(`Could not save ${asset}`)
    await cache.put(asset, response.clone())
    if (asset.endsWith('.css')) {
      for (const [, file] of (await response.text()).matchAll(/url\(["']?([^"')]+\.woff2)/g)) {
        const path = new URL(file, new URL(asset, location.origin)).pathname
        assets.add(path)
        if (!(await cache.match(path))) await cache.add(path)
      }
    }
  }
  await cache.put(PAGE, page)
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/assets/') && !assets.has(pathname)) await cache.delete(request)
  }
}

async function openPage(event) {
  const network = fetch(event.request)
  event.waitUntil(
    network.then((response) => (response.ok ? saveApp(response.clone()) : undefined)).catch(() => undefined),
  )
  const saved = await caches.match(PAGE)
  if (!saved) return network
  const slow = new Promise((resolve) => setTimeout(() => resolve(saved), SLOW_PAGE_MS))
  return Promise.race([network.then((response) => (response.ok ? response : saved)).catch(() => saved), slow])
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      await saveApp(await fetch(PAGE, { cache: 'no-cache' }))
      await (await caches.open(CACHE)).addAll(EXTRAS)
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== location.origin) return
  if (event.request.mode === 'navigate') event.respondWith(openPage(event))
  else if (url.pathname.startsWith('/assets/') || EXTRAS.includes(url.pathname)) {
    event.respondWith(caches.match(url.pathname).then((saved) => saved ?? fetch(event.request)))
  }
})
