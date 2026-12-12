import { Link } from 'react-router'
import { ErrorMessage } from '../components/ErrorMessage'
import { Flag } from '../components/Flag'
import { OfflineStudySwitch } from '../components/OfflineStudySwitch'
import { StudyNotice } from '../components/StudyNotice'
import { useOffline } from '../offline/store'
import { useDecks, useProgress, useStudyBlock } from '../queries'
import { studyCounts } from '../studyCounts'

export function StudyPage() {
  const decks = useDecks()
  const progress = useProgress()
  const block = useStudyBlock()
  const { enabled } = useOffline()
  const error = decks.error ?? progress.error

  if (!decks.data || !progress.data) {
    return error ? (
      <ErrorMessage
        error={error}
        onRetry={() => {
          void decks.refetch()
          void progress.refetch()
        }}
      />
    ) : (
      <p className="muted">Checking what’s ready…</p>
    )
  }

  const data = progress.data
  const { due, fresh, limitReached } = studyCounts(data)
  const readyDecks = decks.data
    .map((deck) => ({ deck, count: studyCounts(data, deck.id) }))
    .filter(({ count }) => count.ready > 0)

  if (readyDecks.length === 0) {
    const noCards = data.decks.length === 0
    const advice = limitReached
      ? 'You’ve started all your new cards for today. More arrive tomorrow, or you can raise the limit in Profile.'
      : 'Come back later, or add more cards to a deck.'
    return (
      <div className="empty">
        <h2>{noCards ? 'No cards yet' : 'You’re all caught up'}</h2>
        <p className="muted">
          {noCards ? 'Make a deck and add a few words to start studying.' : advice}
        </p>
        <Link to="/cards/decks" className="button primary">{noCards ? 'Make a deck' : 'Go to decks'}</Link>
      </div>
    )
  }
  return (
    <>
      <StudyNotice block={block} />
      <dl className="totals">
        <div>
          <dt>To review</dt>
          <dd>{due}</dd>
        </div>
        <div>
          <dt>New today</dt>
          <dd>{fresh}</dd>
        </div>
      </dl>
      <ul className="tiles">
        {readyDecks.map(({ deck, count }) => (
          <li key={deck.id} className="tile">
            <Flag language={deck.language} />
            <span className="tile-text">
              <strong>{deck.name}</strong>
              <span className="muted">{count.due} due, {count.fresh} new</span>
            </span>
            {!block && (
              <Link to={`/cards/decks/${deck.id}/review`} className="button primary" aria-label={`Study ${deck.name}`}>
                Study
              </Link>
            )}
          </li>
        ))}
      </ul>
      {enabled && <section className="panel"><OfflineStudySwitch /></section>}
    </>
  )
}
