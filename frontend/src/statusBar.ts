import { useEffect, useRef } from 'react'
import { useBarColor } from './barColor'
import { useTheme } from './theme'

export function useStatusBarColor<T extends HTMLElement>() {
  const element = useRef<T>(null)
  const theme = useTheme()
  const barColor = useBarColor()

  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta && element.current) meta.content = getComputedStyle(element.current).backgroundColor
  }, [theme, barColor])

  return element
}
