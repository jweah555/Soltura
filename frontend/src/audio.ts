import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'soltura.autoplay'
const listeners = new Set<() => void>()

let autoplay = localStorage.getItem(STORAGE_KEY) === 'on'

export function setAutoplay(next: boolean) {
  autoplay = next
  localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off')
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useAutoplay() {
  return useSyncExternalStore(subscribe, () => autoplay)
}

// One player for the whole app: a new sound stops the last one, and iPhones keep allowing it after the first tap.
const player = new Audio()
let playing: string | undefined

export async function play(sound: Blob) {
  if (playing) URL.revokeObjectURL(playing)
  playing = URL.createObjectURL(sound)
  player.src = playing
  await player.play()
}

export const stop = () => player.pause()
