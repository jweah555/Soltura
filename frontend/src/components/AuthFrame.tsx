import type { ReactNode } from 'react'
import { useStatusBarColor } from '../statusBar'
import { Flag } from './Flag'

export function AuthFrame({ children }: { children: ReactNode }) {
  const page = useStatusBarColor<HTMLElement>()
  return (
    <main className="auth" ref={page}>
      <div className="welcome">
        <p className="wordmark">Soltura</p>
        <ul className="bubbles" aria-hidden="true">
          <li><Flag language="FR" size={30} />Bonjour</li>
          <li><Flag language="ES" size={30} />Hola</li>
          <li><Flag language="EN" size={30} />Hello</li>
        </ul>
        <p className="pitch">Learn English, Spanish or French a few minutes at a time.</p>
      </div>
      <div className="auth-sheet">{children}</div>
    </main>
  )
}
