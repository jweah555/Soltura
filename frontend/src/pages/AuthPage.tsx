import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { ErrorMessage } from '../components/ErrorMessage'
import { Flag } from '../components/Flag'
import { setSession } from '../session'
import { useStatusBarColor } from '../statusBar'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const registering = mode === 'register'
  const page = useStatusBarColor<HTMLElement>()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const auth = useMutation({
    mutationFn: () =>
      registering ? api.register({ displayName, email, password }) : api.login({ email, password }),
    onSuccess: setSession,
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    auth.mutate()
  }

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
      <div className="auth-sheet">
        <h1>{registering ? 'Create your account' : 'Log in'}</h1>
        <form onSubmit={submit}>
          {registering && (
            <label>
              Name
              <input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="name"
                maxLength={100}
                required
              />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={registering ? 'new-password' : 'current-password'}
              minLength={registering ? 8 : undefined}
              maxLength={registering ? 72 : undefined}
              required
            />
            {registering && <span className="hint">At least 8 characters</span>}
          </label>
          <ErrorMessage error={auth.error} />
          <button type="submit" className="primary" disabled={auth.isPending}>
            {registering ? 'Create account' : 'Log in'}
          </button>
        </form>
        <p>
          {registering ? 'Already have an account? ' : 'New here? '}
          <Link to={registering ? '/login' : '/register'}>
            {registering ? 'Log in' : 'Create an account'}
          </Link>
        </p>
      </div>
    </main>
  )
}
