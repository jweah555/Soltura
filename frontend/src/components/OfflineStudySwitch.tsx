import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useConnection } from '../connection'
import { finishOfflineStudy, startOfflineStudy } from '../offline/actions'
import { useOffline } from '../offline/store'
import { ErrorMessage } from './ErrorMessage'

export function OfflineStudySwitch() {
  const queryClient = useQueryClient()
  const connection = useConnection()
  const { checkout } = useOffline()
  const change = useMutation({
    mutationFn: async () => {
      if (checkout) await finishOfflineStudy()
      else await startOfflineStudy()
    },
    onSettled: () => queryClient.invalidateQueries(),
  })

  return (
    <>
      <label className="switch">
        Study offline
        <span className="muted">
          {change.isPending
            ? 'Please wait…'
            : checkout
              ? 'On. Only this device can study until you turn it off.'
              : 'Turn this on before you lose internet. Other devices can’t study while it’s on.'}
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={checkout !== null}
          disabled={change.isPending || connection !== 'online'}
          onChange={() => change.mutate()}
        />
      </label>
      <ErrorMessage error={change.error} />
    </>
  )
}
