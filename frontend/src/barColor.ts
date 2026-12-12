import { useSyncExternalStore } from 'react'

export const BAR_COLORS = [
  { id: 'forest', name: 'Forest' },
  { id: 'ocean', name: 'Ocean' },
  { id: 'plum', name: 'Plum' },
  { id: 'berry', name: 'Berry' },
  { id: 'cocoa', name: 'Cocoa' },
] as const

export type BarColor = (typeof BAR_COLORS)[number]['id']

const STORAGE_KEY = 'soltura.bar-color'
const listeners = new Set<() => void>()

let choice: BarColor = BAR_COLORS.find(({ id }) => id === localStorage.getItem(STORAGE_KEY))?.id ?? 'forest'

export function setBarColor(next: BarColor) {
  choice = next
  localStorage.setItem(STORAGE_KEY, next)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useBarColor() {
  return useSyncExternalStore(subscribe, () => choice)
}
