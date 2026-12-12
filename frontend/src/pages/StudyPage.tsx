import { Link } from 'react-router'
import { ErrorMessage } from '../components/ErrorMessage'
import { Flag } from '../components/Flag'
import { useDecks, useProgress } from '../queries'

export function StudyPage() {
  const decks = useDecks()
  const progress = useProgress()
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

  const counts = progress.data.decks
  const due = counts.reduce((sum, deck) => sum + deck.dueCount, 0)
  const fresh = counts.reduce((sum, deck) => sum + deck.newCount, 0)
  const readyDecks = decks.data.flatMap((deck) => {
    const count = counts.find((candidate) => candidate.deckId === deck.id)
    return count && count.dueCount + count.newCount > 0 ? [{ deck, count }] : []
  })

  if (readyDecks.length === 0) {
    const noCards = counts.length === 0
    return (
      <div className="empty">
        <h2>{noCards ? 'No cards yet' : 'You’re all caught up'}</h2>
        <p className="muted">
          {noCards ? 'Make a deck and add a few words to start studying.' : 'Come back later, or add more cards to a deck.'}
        </p>
        <Link to="/cards/decks" className="button primary">{noCards ? 'Make a deck' : 'Go to decks'}</Link>
      </div>
    )
  }
  return (
    <>
      <dl className="totals">
        <div>
          <dt>To review</dt>
          <dd>{due}</dd>
        </div>
        <div>
          <dt>New</dt>
          <dd>{fresh}</dd>
        </div>
      </dl>
      <ul className="tiles">
        {readyDecks.map(({ deck, count }) => (
          <li key={deck.id} className="tile">
            <Flag language={deck.language} />
            <span className="tile-text">
              <strong>{deck.name}</strong>
              <span className="muted">{count.dueCount} due, {count.newCount} new</span>
            </span>
            <Link to={`/cards/decks/${deck.id}/review`} className="button primary" aria-label={`Study ${deck.name}`}>
              Study
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
