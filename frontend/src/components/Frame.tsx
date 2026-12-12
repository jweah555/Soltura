import type { ReactNode } from 'react'
import { useBarColor } from '../barColor'
import { useLayout } from '../layout'
import { useStatusBarColor } from '../statusBar'

export function Frame({ children }: { children: ReactNode }) {
  const { layout } = useLayout()
  const barColor = useBarColor()
  const frame = useStatusBarColor<HTMLDivElement>()
  return (
    <div className="stage" data-layout={layout}>
      <div ref={frame} className="frame" data-bar={barColor}>{children}</div>
    </div>
  )
}
