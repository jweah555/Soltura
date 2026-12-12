import { useSyncExternalStore } from 'react'
import type { AuthResponse } from './types'

const STORAGE_KEY = 'soltura.session'

let session: AuthResponse | null = read()
const listeners = new Set<() => void>()

function read(): AuthResponse | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
  } catch {
    return null
  }
}

export function getSession() {
  return session
}

export function setSession(next: AuthResponse | null) {
  session = next
  if (next) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } else {
    localStorage.removeItem(STORAGE_KEY)
  }
  listeners.forEach((listener) => listener())
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useSession() {
  return useSyncExternalStore(subscribe, getSession)
}
