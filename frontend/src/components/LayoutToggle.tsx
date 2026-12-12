import { Monitor, Smartphone } from 'lucide-react'
import { setLayout, useLayout, type Layout } from '../layout'

const OPTIONS: { layout: Layout; label: string; Icon: typeof Monitor }[] = [
  { layout: 'phone', label: 'Phone', Icon: Smartphone },
  { layout: 'computer', label: 'Computer', Icon: Monitor },
]

export function LayoutToggle() {
  const { layout, canSwitch } = useLayout()
  if (!canSwitch) return null
  return (
    <div className="layout-toggle" role="group" aria-label="App layout">
      {OPTIONS.map(({ layout: option, label, Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={layout === option}
          aria-label={`${label} layout`}
          title={`${label} layout`}
          onClick={() => setLayout(option)}
        >
          <Icon aria-hidden size={18} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  )
}
