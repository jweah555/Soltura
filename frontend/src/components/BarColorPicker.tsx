import { BAR_COLORS, setBarColor, useBarColor } from '../barColor'

export function BarColorPicker() {
  const selected = useBarColor()
  return (
    <fieldset className="bar-colors">
      <legend className="muted">Pick a color for the menu. It’s saved on this device.</legend>
      {BAR_COLORS.map(({ id, name }) => (
        <label key={id}>
          <input
            type="radio"
            name="bar-color"
            value={id}
            checked={selected === id}
            onChange={() => setBarColor(id)}
          />
          <span className="swatch" data-bar={id} />
          {name}
        </label>
      ))}
    </fieldset>
  )
}
