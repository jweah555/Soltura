import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { AuthFrame } from '../components/AuthFrame'
import { ErrorMessage } from '../components/ErrorMessage'
import { useAuthOptions } from '../queries'
import { setSession } from '../session'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const registering = mode === 'register'
  const options = useAuthOptions().data
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const auth = useMutation({
    mutationFn: () =>
      registering ? api.register({ firstName, lastName, email, password }) : api.login({ email, password }),
    onSuccess: setSession,
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    auth.mutate()
  }

  if (registering && options?.signupsEnabled === false) {
    return (
      <AuthFrame>
        <h1>Sign-ups are closed</h1>
        <p>Soltura isn’t taking new accounts right now.</p>
        <p><Link to="/login">Log in</Link></p>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame>
      <h1>{registering ? 'Create your account' : 'Log in'}</h1>
      <form onSubmit={submit}>
        {registering && (
          <div className="name-fields">
            <label>
              First name
              <input
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                autoComplete="given-name"
                maxLength={50}
                required
              />
            </label>
            <label>
              Last name
              <input
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                autoComplete="family-name"
                maxLength={50}
                required
              />
            </label>
          </div>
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
      {!registering && options?.passwordResetEnabled && (
        <p><Link to="/forgot-password">Forgot password?</Link></p>
      )}
      {registering && <p>Already have an account? <Link to="/login">Log in</Link></p>}
      {!registering && options?.signupsEnabled && <p>New here? <Link to="/register">Create an account</Link></p>}
    </AuthFrame>
  )
}
