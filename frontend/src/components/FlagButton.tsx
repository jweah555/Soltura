import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Flag } from 'lucide-react'
import { api } from '../api'
import { useFlaggedCards } from '../queries'
import type { Card } from '../types'

export function FlagButton({ card }: { card: Card }) {
  const queryClient = useQueryClient()
  const flags = useFlaggedCards()
  const flagged = flags.data?.some(({ id }) => id === card.id) ?? false
  const change = useMutation({
    mutationFn: (flag: boolean) => (flag ? api.flagCard(card.id) : api.unflagCard(card.id)),
    onSuccess: async (_, flag) => {
      await queryClient.cancelQueries({ queryKey: ['flagged-cards'] })
      queryClient.setQueryData<Card[]>(['flagged-cards'], (cards = []) => {
        const others = cards.filter(({ id }) => id !== card.id)
        return flag ? [...others, card] : others
      })
    },
  })

  // Without a connection there is nowhere to save the flag.
  if (!flags.data) return null
  const label = change.isError ? 'Couldn’t save the flag. Try again' : flagged ? 'Remove flag' : 'Flag a problem'
  return (
    <button
      type="button"
      className="flag-card"
      aria-label={label}
      aria-pressed={flagged}
      title={label}
      data-failed={change.isError}
      disabled={change.isPending}
      onClick={(event) => {
        event.stopPropagation()
        change.mutate(!flagged)
      }}
    >
      <Flag aria-hidden size={18} fill={flagged ? 'currentColor' : 'none'} />
    </button>
  )
}
