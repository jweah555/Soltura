import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'soltura.sounds'
const listeners = new Set<() => void>()

let enabled = localStorage.getItem(STORAGE_KEY) !== 'off'

export function setSounds(next: boolean) {
  enabled = next
  localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off')
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useSounds() {
  return useSyncExternalStore(subscribe, () => enabled)
}

/** Pitch in hertz, then when it starts and how long it rings, in seconds. */
type Note = [pitch: number, start: number, length: number]

interface Sound {
  wave: OscillatorType
  volume: number
  notes: Note[]
  /** Takes the edge off brassy sounds: pitches above this are softened. */
  softenAbove?: number
  /** How much the sound echoes, as in a large hall. */
  echo?: number
}

const MARIMBA: Sound = {
  wave: 'sine',
  volume: 0.2,
  notes: [[523.25, 0, 0.22], [783.99, 0.1, 0.22], [1046.5, 0.2, 0.35], [2093, 0.2, 0.08]],
}

const COIN: Sound = {
  wave: 'square',
  volume: 0.04,
  notes: [[987.77, 0, 0.09], [1318.51, 0.08, 0.5]],
}

const chord = (pitches: number[], start: number, length: number) =>
  pitches.map((pitch): Note => [pitch, start, length])

const run = (pitches: number[], start: number, gap: number, length: number) =>
  pitches.map((pitch, index): Note => [pitch, start + index * gap, length])

const VICTORY_MARCH: Sound = {
  wave: 'sawtooth',
  volume: 0.05,
  softenAbove: 2600,
  echo: 0.35,
  notes: [
    ...run([523.25, 523.25, 523.25], 0, 0.11, 0.1),
    ...chord([523.25, 659.25], 0.33, 0.36),
    ...chord([415.3, 622.25], 0.66, 0.32),
    ...chord([466.16, 698.46], 0.95, 0.22),
    ...chord([130.81, 261.63, 523.25, 659.25, 783.99, 1046.5], 1.2, 1.3),
  ],
}

const FIREWORKS: Sound = {
  wave: 'triangle',
  volume: 0.06,
  echo: 0.6,
  notes: [
    ...run([523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093], 0, 0.07, 0.5),
    ...chord([130.81, 261.63, 523.25, 783.99, 1046.5, 1318.51], 0.54, 1.9),
    ...run([2093, 2637.02, 3135.96, 2637.02, 3135.96, 4186.01, 3135.96, 4186.01], 0.65, 0.12, 0.45),
  ],
}

const ROUND_SECONDS = 2.5

let context: AudioContext | undefined
let hall: AudioBuffer | undefined

const either = (first: Sound, second: Sound) => (Math.random() < 0.5 ? first : second)

export const playCorrect = () => play(either(MARIMBA, COIN))

export const playRoundDone = () => play(either(VICTORY_MARCH, FIREWORKS), ROUND_SECONDS)

/** The browser makes the sounds itself, so there are no files to load and they work offline. */
function play(sound: Sound, seconds?: number) {
  if (!enabled) return
  try {
    context ??= new AudioContext()
    void context.resume()
    const now = context.currentTime
    const output = context.createGain()
    const limiter = context.createDynamicsCompressor()
    output.connect(limiter).connect(context.destination)
    if (seconds) {
      // Fades the echo out, so the whole sound ends on time.
      output.gain.setValueAtTime(1, now + seconds - 0.4)
      output.gain.linearRampToValueAtTime(0, now + seconds)
    }

    const mix = context.createBiquadFilter()
    mix.type = 'lowpass'
    mix.frequency.value = sound.softenAbove ?? 18_000
    mix.connect(output)
    if (sound.echo) {
      const reverb = context.createConvolver()
      const amount = context.createGain()
      reverb.buffer = hall ??= makeHall(context)
      amount.gain.value = sound.echo
      mix.connect(reverb).connect(amount).connect(output)
    }

    for (const [pitch, start, length] of sound.notes) {
      const at = now + start
      const note = context.createOscillator()
      const volume = context.createGain()
      note.type = sound.wave
      note.frequency.value = pitch
      volume.gain.setValueAtTime(0, at)
      volume.gain.linearRampToValueAtTime(sound.volume, at + 0.01)
      volume.gain.exponentialRampToValueAtTime(0.001, at + length)
      note.connect(volume).connect(mix)
      note.start(at)
      note.stop(at + length)
    }
  } catch {
    // Practice works the same without sound.
  }
}

/** Noise that fades away, which is what a large room does to a sound. */
function makeHall({ sampleRate }: AudioContext) {
  const length = sampleRate * 2
  const buffer = new AudioBuffer({ numberOfChannels: 2, length, sampleRate })
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3
  }
  return buffer
}
