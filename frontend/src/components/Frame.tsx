import type { ReactNode } from 'react'
import { useLayout } from '../layout'

export function Frame({ children }: { children: ReactNode }) {
  const { layout } = useLayout()
  return (
    <div className="stage" data-layout={layout}>
      <div className="frame">{children}</div>
    </div>
  )
}
