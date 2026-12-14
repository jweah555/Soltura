import { useQuery } from '@tanstack/react-query'
import { Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { play, stop, useAutoplay } from '../audio'
import { audioQuery } from '../queries'

interface AudioButtonProps {
  audioId: number
  /** One of many on the page: loads when pressed, with no automatic play or keyboard shortcut. */
  inList?: boolean
  /** The main thing on the page, for when the answer is what you hear. */
  large?: boolean
  /** Plays by itself this many milliseconds after it appears, even when automatic audio is off in the settings. */
  playAfter?: number
}

/** Plays the recording of a card. Use the recording's number as the key, so a new card starts fresh. */
export function AudioButton({ audioId, inList = false, large = false, playAfter }: AudioButtonProps) {
  const autoplay = useAutoplay()
  const [failed, setFailed] = useState(false)
  const sound = useQuery({ ...audioQuery(audioId), enabled: !inList })
  const delay = playAfter ?? (autoplay && !inList ? 0 : undefined)

  useEffect(() => {
    const data = sound.data
    if (delay === undefined || !data) return
    // Browsers refuse to play before the first tap on the page. The button still works then.
    const start = () => void play(data).catch(() => {})
    // Without a timer, the sound still counts as part of the tap that brought up this button.
    if (delay === 0) return start()
    const timer = setTimeout(start, delay)
    return () => clearTimeout(timer)
  }, [delay, sound.data])

  useEffect(() => stop, [])

  async function listen() {
    setFailed(false)
    try {
      const blob = sound.data ?? (await sound.refetch({ throwOnError: true })).data
      if (blob) await play(blob)
    } catch (cause) {
      // Moving to the next card while a sound is starting also ends up here.
      if (!(cause instanceof DOMException && cause.name === 'AbortError')) setFailed(true)
    }
  }

  useEffect(() => {
    if (inList) return
    function onKeyDown(event: KeyboardEvent) {
      const { target } = event
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.key.toLowerCase() !== 'p') return
      void listen()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <>
      <button
        type="button"
        className={large ? 'play-audio large' : 'play-audio'}
        aria-label="Listen"
        title={inList ? 'Listen' : 'Listen (P)'}
        // Keeps the cursor in the answer box while listening again.
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          event.stopPropagation()
          void listen()
        }}
      >
        <Volume2 aria-hidden size={large ? 40 : inList ? 20 : 24} />
      </button>
      {failed && <small className="muted" role="status">Couldn’t play the audio. Try again.</small>}
    </>
  )
}
