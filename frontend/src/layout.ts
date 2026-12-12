import { useSyncExternalStore } from 'react'

export type Layout = 'phone' | 'computer'

const STORAGE_KEY = 'soltura.layout'
const wideScreen = window.matchMedia('(min-width: 48rem)')
const listeners = new Set<() => void>()

let choice: Layout = localStorage.getItem(STORAGE_KEY) === 'phone' ? 'phone' : 'computer'

export function setLayout(next: Layout) {
  choice = next
  localStorage.setItem(STORAGE_KEY, next)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  wideScreen.addEventListener('change', listener)
  return () => {
    listeners.delete(listener)
    wideScreen.removeEventListener('change', listener)
  }
}

export function useLayout() {
  const layout = useSyncExternalStore(subscribe, () => (wideScreen.matches ? choice : 'phone'))
  const canSwitch = useSyncExternalStore(subscribe, () => wideScreen.matches)
  return { layout, canSwitch }
}
