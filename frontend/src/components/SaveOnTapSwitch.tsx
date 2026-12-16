import { setSaveOnTap, useSaveOnTap } from '../reader/settings'

export function SaveOnTapSwitch() {
  const saveOnTap = useSaveOnTap()
  return (
    <label className="switch">
      Save words when you tap them
      <span className="muted">
        When this is off, tapping a word in a story shows its meaning with a Save button. Saved on this device.
      </span>
      <input type="checkbox" role="switch" checked={saveOnTap} onChange={(event) => setSaveOnTap(event.target.checked)} />
    </label>
  )
}
