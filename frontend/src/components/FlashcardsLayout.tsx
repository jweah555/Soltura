import { NavLink, Outlet } from 'react-router'
import { FLASHCARDS } from '../features'

export function FlashcardsLayout() {
  return (
    <>
      <h1>Flashcards</h1>
      <nav className="tabs" aria-label="Flashcards">
        {FLASHCARDS.parts.map(({ name, path, icon: Icon }) => (
          <NavLink key={name} to={path!} end>
            <Icon aria-hidden size={18} />
            {name}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  )
}
