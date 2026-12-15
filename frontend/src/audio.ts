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

/** Ends the part that is playing, if there is one. */
let endPart: (() => void) | undefined

export async function play(sound: Blob) {
  endPart?.()
  if (playing) URL.revokeObjectURL(playing)
  playing = URL.createObjectURL(sound)
  player.src = playing
  await player.play()
}

export function stop() {
  endPart?.()
  player.pause()
}

/** Plays a recording between two times, in seconds. Calls onTime until it ends or something else plays, then onEnd. */
export async function playPart(
  sound: Blob, [from, to]: [number, number], speed: number, onTime: (time: number) => void, onEnd: () => void,
) {
  endPart?.()
  player.pause()
  let frame = 0
  let ended = false
  const end = () => {
    if (ended) return
    ended = true
    endPart = undefined
    cancelAnimationFrame(frame)
    player.removeEventListener('timeupdate', check)
    player.removeEventListener('ended', end)
    onEnd()
  }
  function check() {
    if (player.currentTime >= to) {
      player.pause()
      end()
    } else {
      onTime(player.currentTime)
    }
  }
  function follow() {
    check()
    if (!ended) frame = requestAnimationFrame(follow)
  }
  endPart = end
  if (playing) URL.revokeObjectURL(playing)
  playing = URL.createObjectURL(sound)
  player.src = playing
  // Nothing plays before this event, so the start of the recording isn't heard.
  const begin = () => {
    player.currentTime = from
    // Goes back to normal by itself when another recording is loaded.
    player.playbackRate = speed
  }
  player.addEventListener('loadedmetadata', begin, { once: true })
  try {
    await player.play()
  } catch (cause) {
    end()
    throw cause
  }
  if (ended) return
  player.addEventListener('ended', end)
  // The browser draws nothing while the page is in the background, but still sends these.
  player.addEventListener('timeupdate', check)
  follow()
}
