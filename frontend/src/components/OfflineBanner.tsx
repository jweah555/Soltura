import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useConnection } from '../connection'
import { finishOfflineStudy, refreshSaved } from '../offline/actions'
import { showResult, useOffline } from '../offline/store'
import { useCheckout, useDecks } from '../queries'
import { ErrorMessage } from './ErrorMessage'

const REFRESH_AFTER_MS = 12 * 60 * 60 * 1000

export function OfflineBanner() {
  const queryClient = useQueryClient()
  const connection = useConnection()
  const { enabled, savedAt, deckIds, checkout, pendingCount, result } = useOffline()
  const serverCheckout = useCheckout()
  const decks = useDecks()
  const online = connection === 'online'

  const finish = useMutation({
    mutationFn: finishOfflineStudy,
    onSettled: () => queryClient.invalidateQueries(),
  })
  const refresh = useMutation({ mutationFn: refreshSaved })
  const { mutate: finishNow } = finish
  const { mutate: refreshNow } = refresh

  const endedElsewhere =
    checkout !== null && serverCheckout.data !== undefined && serverCheckout.data?.id !== checkout.id
  const shouldFinish = online && checkout !== null && (checkout.usedOffline || endedElsewhere)
  useEffect(() => {
    if (shouldFinish) finishNow()
  }, [shouldFinish, finishNow])

  const currentIds = decks.data?.map((deck) => deck.id).join()
  const decksChanged = currentIds !== undefined && currentIds !== deckIds.join()
  useEffect(() => {
    if (!online || !enabled || checkout) return
    if (decksChanged || Date.now() - (savedAt ?? 0) > REFRESH_AFTER_MS) refreshNow()
  }, [online, enabled, checkout, decksChanged, savedAt, refreshNow])

  if (checkout) {
    return (
      <div className="notice" role="status">
        <span>
          Studying offline on this device. {pendingCount === 1 ? '1 rating' : `${pendingCount} ratings`} to sync.
        </span>
        <button type="button" disabled={!online || finish.isPending} onClick={() => finishNow()}>
          {finish.isPending ? 'Syncing…' : 'Finish and sync'}
        </button>
        <ErrorMessage error={finish.error} />
      </div>
    )
  }
  if (connection === 'offline') {
    return (
      <p className="notice" role="status">
        <span>
          {enabled
            ? 'You’re offline. You can still flip through your cards.'
            : 'You’re offline. To use Soltura without internet, turn on Offline mode in Profile when you’re back online.'}
        </span>
      </p>
    )
  }
  if (!result) return null
  return (
    <div className="notice" role="status">
      <span>
        {result.outcome === 'synced'
          ? `Back online. ${result.saved === 1 ? '1 rating' : `${result.saved} ratings`} synced.`
          : `Offline study was unlocked on another device, so ${result.lost === 1 ? '1 rating' : `${result.lost} ratings`} from this device couldn’t be saved.`}
      </span>
      <button type="button" onClick={() => showResult(null)}>OK</button>
    </div>
  )
}
