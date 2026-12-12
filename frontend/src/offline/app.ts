export async function installApp() {
  if (!import.meta.env.PROD) return
  if (!('serviceWorker' in navigator)) throw new Error('This browser can’t open Soltura offline.')
  await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
}

export async function removeApp() {
  if (!('serviceWorker' in navigator)) return
  const registration = await navigator.serviceWorker.getRegistration()
  await registration?.unregister()
  for (const name of await caches.keys()) if (name.startsWith('soltura-')) await caches.delete(name)
}
