import { useMutation } from '@tanstack/react-query'
import { useConnection } from '../connection'
import { disableOffline, enableOffline, refreshSaved } from '../offline/actions'
import { useOffline } from '../offline/store'
import { ErrorMessage } from './ErrorMessage'
import { OfflineStudySwitch } from './OfflineStudySwitch'

export function OfflineSettings() {
  const connection = useConnection()
  const { enabled, savedAt, checkout } = useOffline()
  const change = useMutation({ mutationFn: () => (enabled ? disableOffline() : enableOffline()) })
  const update = useMutation({ mutationFn: refreshSaved })
  const busy = change.isPending || update.isPending

  return (
    <div className="offline-settings">
      <label className="switch">
        Use Soltura offline
        <span className="muted">
          {change.isPending && !enabled
            ? 'Saving your decks…'
            : 'Saves your decks on this device, so you can flip through them without internet.'}
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={enabled}
          disabled={busy || checkout !== null || (!enabled && connection !== 'online')}
          onChange={() => change.mutate()}
        />
      </label>
      <ErrorMessage error={change.error} />
      {enabled && savedAt && (
        <>
          <p className="saved muted">
            Decks saved {new Date(savedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
            {!checkout && (
              <button
                type="button"
                className="quiet"
                disabled={busy || connection !== 'online'}
                onClick={() => update.mutate()}
              >
                {update.isPending ? 'Updating…' : 'Update now'}
              </button>
            )}
          </p>
          <ErrorMessage error={update.error} />
          <OfflineStudySwitch />
        </>
      )}
    </div>
  )
}
