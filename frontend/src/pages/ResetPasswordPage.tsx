import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { api } from '../api'
import { AuthFrame } from '../components/AuthFrame'
import { ErrorMessage } from '../components/ErrorMessage'
import { useSession } from '../session'

export function ResetPasswordPage() {
  const token = useLocation().hash.slice(1)
  const session = useSession()
  const [password, setPassword] = useState('')
  const reset = useMutation({ mutationFn: () => api.resetPassword({ token, password }) })

  function submit(event: FormEvent) {
    event.preventDefault()
    reset.mutate()
  }

  if (reset.isSuccess) {
    return (
      <AuthFrame>
        <h1>Password changed</h1>
        <p role="status">Use your new password the next time you log in.</p>
        <p><Link to={session ? '/' : '/login'}>{session ? 'Go to Soltura' : 'Log in'}</Link></p>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame>
      <h1>Choose a new password</h1>
      {token ? (
        <form onSubmit={submit}>
          <label>
            New password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
            />
            <span className="hint">At least 8 characters</span>
          </label>
          <ErrorMessage error={reset.error} />
          <button type="submit" className="primary" disabled={reset.isPending}>Change password</button>
        </form>
      ) : (
        <p>This link is incomplete. Open it again from your email, or ask for a new one.</p>
      )}
      {!session && <p><Link to="/forgot-password">Send a new link</Link></p>}
    </AuthFrame>
  )
}
