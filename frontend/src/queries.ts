import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import { useConnection } from './connection'
import { useOffline } from './offline/store'
import type { OfflineCheckout } from './types'

export const useDecks = () => useQuery({ queryKey: ['decks'], queryFn: api.decks })

export const useSuggestedDecks = () =>
  useQuery({ queryKey: ['suggested-decks'], queryFn: api.suggestedDecks, refetchOnMount: 'always' })

export const useProgress = () => useQuery({ queryKey: ['progress'], queryFn: api.progress })

export const useLanguages = () => useQuery({ queryKey: ['languages'], queryFn: api.languages })

export function useCheckout() {
  const connection = useConnection()
  const { checkout } = useOffline()
  return useQuery({
    queryKey: ['offline-checkout', checkout?.id ?? null],
    queryFn: api.currentCheckout,
    enabled: connection === 'online',
    refetchOnMount: 'always',
  })
}

export type StudyBlock = 'offline' | OfflineCheckout | null

export function useStudyBlock(): StudyBlock {
  const { checkout } = useOffline()
  const connection = useConnection()
  const current = useCheckout()
  if (checkout) return null
  if (connection === 'offline') return 'offline'
  return current.data ?? null
}

export const useAuthOptions = () => useQuery({ queryKey: ['auth-options'], queryFn: api.authOptions })

export const useFlaggedCards = () => useQuery({ queryKey: ['flagged-cards'], queryFn: api.flaggedCards })

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: api.me })
