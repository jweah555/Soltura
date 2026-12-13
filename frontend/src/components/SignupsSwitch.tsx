import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useConnection } from '../connection'
import { useAuthOptions } from '../queries'
import type { AuthOptions } from '../types'
import { ErrorMessage } from './ErrorMessage'

export function SignupsSwitch() {
  const queryClient = useQueryClient()
  const connection = useConnection()
  const options = useAuthOptions()
  const save = useMutation({
    mutationFn: api.setSignupsEnabled,
    onSuccess: (_, signupsEnabled) =>
      queryClient.setQueryData<AuthOptions>(['auth-options'], (old) => old && { ...old, signupsEnabled }),
  })

  return (
    <>
      <label className="switch">
        Allow new sign-ups
        <span className="muted">When this is off, nobody can create an account. People who already have one can still log in.</span>
        <input
          type="checkbox"
          role="switch"
          checked={options.data?.signupsEnabled ?? false}
          disabled={!options.data || save.isPending || connection !== 'online'}
          onChange={(event) => save.mutate(event.target.checked)}
        />
      </label>
      <ErrorMessage error={options.error} onRetry={() => options.refetch()} />
      <ErrorMessage error={save.error} />
    </>
  )
}
