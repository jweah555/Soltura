import { setAutoplay, useAutoplay } from '../audio'

export function AutoplaySwitch() {
  const autoplay = useAutoplay()
  return (
    <label className="switch">
      Play audio automatically
      <span className="muted">
        Plays each card’s audio as soon as the card appears. Fill in the blank always plays its audio.
        The voices are AI-generated, not recordings of people. Saved on this device. The front of each card
        you add is sent to Speechify, the service that makes the voices.
      </span>
      <input type="checkbox" role="switch" checked={autoplay} onChange={(event) => setAutoplay(event.target.checked)} />
    </label>
  )
}
