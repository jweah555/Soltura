import { useSyncExternalStore } from 'react'
import { LANGUAGES, type Language } from '../types'

const SAVE_ON_TAP_KEY = 'soltura.reader.saveOnTap'
const COLORS_KEY = 'soltura.reader.colors'
const LANGUAGE_KEY = 'soltura.reader.language'
const listeners = new Set<() => void>()

let saveOnTap = localStorage.getItem(SAVE_ON_TAP_KEY) !== 'off'
let colors = localStorage.getItem(COLORS_KEY) !== 'off'

export function setSaveOnTap(next: boolean) {
  saveOnTap = next
  localStorage.setItem(SAVE_ON_TAP_KEY, next ? 'on' : 'off')
  listeners.forEach((listener) => listener())
}

export function setColors(next: boolean) {
  colors = next
  localStorage.setItem(COLORS_KEY, next ? 'on' : 'off')
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useSaveOnTap() {
  return useSyncExternalStore(subscribe, () => saveOnTap)
}

/** Whether an open translation shows which words mean the same. */
export function useColors() {
  return useSyncExternalStore(subscribe, () => colors)
}

export const savedLanguage = () => LANGUAGES.find((language) => language === localStorage.getItem(LANGUAGE_KEY))

export const saveLanguage = (language: Language) => localStorage.setItem(LANGUAGE_KEY, language)
