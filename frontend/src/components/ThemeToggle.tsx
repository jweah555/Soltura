import { Moon, Sun } from 'lucide-react'
import { setTheme, useTheme } from '../theme'

export function ThemeToggle() {
  const dark = useTheme() === 'dark'
  const Icon = dark ? Sun : Moon
  const label = dark ? 'Light mode' : 'Dark mode'
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={label}
      title={label}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      <Icon aria-hidden size={20} />
      <span>{label}</span>
    </button>
  )
}
