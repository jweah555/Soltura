import { House, UserRound } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { FEATURES } from '../features'
import { LayoutToggle } from './LayoutToggle'
import { OfflineBanner } from './OfflineBanner'
import { ThemeToggle } from './ThemeToggle'

const NAV = [
  { path: '/', label: 'Home', Icon: House },
  ...FEATURES.map((feature) => ({ path: feature.path, label: feature.navName, Icon: feature.icon })),
  { path: '/profile', label: 'Profile', Icon: UserRound },
]

export function Shell() {
  const { pathname } = useLocation()
  const sheet = useRef<HTMLElement>(null)

  useEffect(() => {
    sheet.current?.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="shell">
      <Link to="/" className="wordmark">Soltura</Link>
      <div className="controls">
        <ThemeToggle />
        <LayoutToggle />
      </div>
      <nav className="nav" aria-label="Main">
        {NAV.map(({ path, label, Icon }) => (
          <NavLink key={path} to={path} end={path === '/'}>
            <Icon aria-hidden size={22} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <main className="sheet" ref={sheet}>
        <div className="page">
          <OfflineBanner />
          <Outlet />
        </div>
      </main>
    </div>
  )
}
