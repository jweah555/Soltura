import { setSounds, useSounds } from '../sounds'

export function SoundsSwitch() {
  const sounds = useSounds()
  return (
    <label className="switch">
      Sound effects
      <span className="muted">
        Plays a sound in Fill in the blank when you get a word right and when you finish a round. Saved on this device.
      </span>
      <input type="checkbox" role="switch" checked={sounds} onChange={(event) => setSounds(event.target.checked)} />
    </label>
  )
}
