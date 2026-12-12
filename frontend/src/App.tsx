import { Link, Navigate, Outlet, Route, Routes } from 'react-router'
import { AuthPage } from './pages/AuthPage'
import { DeckPage } from './pages/DeckPage'
import { DecksPage } from './pages/DecksPage'
import { ReviewPage } from './pages/ReviewPage'
import { setSession, useSession } from './session'

export default function App() {
  return (
    <Routes>
      <Route element={<SignedOut />}>
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/register" element={<AuthPage key="register" mode="register" />} />
      </Route>
      <Route element={<SignedIn />}>
        <Route index element={<DecksPage />} />
        <Route path="/decks/:deckId" element={<DeckPage />} />
        <Route path="/decks/:deckId/review" element={<ReviewPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function SignedOut() {
  return useSession() ? <Navigate to="/" replace /> : <Outlet />
}

function SignedIn() {
  const session = useSession()
  if (!session) return <Navigate to="/login" replace />
  return (
    <>
      <header className="topbar">
        <Link to="/" className="wordmark">Soltura</Link>
        <span className="topbar-user">{session.user.displayName}</span>
        <button type="button" className="quiet" onClick={() => setSession(null)}>Log out</button>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  )
}
