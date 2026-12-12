import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import type { StudyBlock } from '../queries'
import { ConfirmButton } from './ConfirmButton'
import { ErrorMessage } from './ErrorMessage'

export function StudyNotice({ block }: { block: StudyBlock }) {
  const queryClient = useQueryClient()
  const unlock = useMutation({
    mutationFn: api.unlockCheckout,
    onSuccess: () => queryClient.invalidateQueries(),
  })
  if (!block || block === 'offline') return null
  return (
    <div className="notice">
      <span>
        You’re studying offline on your {block.deviceName} since {formatStart(block.startedAt)}. Finish there to study
        here. You can still flip through your cards.
      </span>
      <ConfirmButton
        label="Unlock anyway"
        question={`Ratings not yet synced from your ${block.deviceName} will be lost.`}
        pending={unlock.isPending}
        onConfirm={() => unlock.mutate(block.id)}
      />
      <ErrorMessage error={unlock.error} />
    </div>
  )
}

function formatStart(value: string) {
  const start = new Date(value)
  const time = start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (start.toDateString() === new Date().toDateString()) return time
  return `${start.toLocaleDateString([], { month: 'long', day: 'numeric' })} at ${time}`
}
