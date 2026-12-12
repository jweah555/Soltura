import type { ReactNode } from 'react'
import { useBarColor } from '../barColor'
import { useLayout } from '../layout'

export function Frame({ children }: { children: ReactNode }) {
  const { layout } = useLayout()
  const barColor = useBarColor()
  return (
    <div className="stage" data-layout={layout}>
      <div className="frame" data-bar={barColor}>{children}</div>
    </div>
  )
}
