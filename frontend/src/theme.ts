import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'soltura.theme'
const root = document.documentElement
const listeners = new Set<() => void>()

function getTheme(): Theme {
  return root.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function setTheme(theme: Theme) {
  root.dataset.theme = theme
  localStorage.setItem(STORAGE_KEY, theme)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useTheme() {
  return useSyncExternalStore(subscribe, getTheme)
}
