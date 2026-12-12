import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { AuthFrame } from '../components/AuthFrame'
import { ErrorMessage } from '../components/ErrorMessage'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const request = useMutation({ mutationFn: () => api.forgotPassword(email) })

  function submit(event: FormEvent) {
    event.preventDefault()
    request.mutate()
  }

  return (
    <AuthFrame>
      <h1>{request.isSuccess ? 'Check your email' : 'Reset your password'}</h1>
      {request.isSuccess ? (
        <p role="status">
          If {email} has an account, a reset link is on its way. It works for 1 hour. If you don’t see it, check your
          spam folder.
        </p>
      ) : (
        <form onSubmit={submit}>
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
            <span className="hint">We’ll send you a link to choose a new password.</span>
          </label>
          <ErrorMessage error={request.error} />
          <button type="submit" className="primary" disabled={request.isPending}>Send the link</button>
        </form>
      )}
      <p><Link to="/login">Back to log in</Link></p>
    </AuthFrame>
  )
}
