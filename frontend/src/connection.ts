import { useSyncExternalStore } from 'react'

export type Connection = 'connecting' | 'online' | 'offline'

const listeners = new Set<() => void>()
let connection: Connection = navigator.onLine ? 'connecting' : 'offline'

export function getConnection() {
  return connection
}

export function setConnection(next: Connection) {
  if (next === connection) return
  connection = next
  listeners.forEach((listener) => listener())
}

const LONG_BREAK_MS = 10 * 60 * 1000
let hiddenAt: number | null = null

document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now()
  else if (hiddenAt && Date.now() - hiddenAt > LONG_BREAK_MS && connection === 'online') setConnection('connecting')
})

window.addEventListener('offline', () => setConnection('offline'))
window.addEventListener('online', () => setConnection('connecting'))

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useConnection() {
  return useSyncExternalStore(subscribe, getConnection)
}
