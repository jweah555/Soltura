import { ErrorMessage } from '../components/ErrorMessage'
import { Flag } from '../components/Flag'
import { Ring } from '../components/Ring'
import { WeekStrip } from '../components/WeekStrip'
import { useDecks, useProgress } from '../queries'

export function ProgressPage() {
  const decks = useDecks()
  const progress = useProgress()

  if (!progress.data) {
    return progress.error ? (
      <ErrorMessage error={progress.error} onRetry={() => progress.refetch()} />
    ) : (
      <p className="muted">Loading your progress…</p>
    )
  }

  const total = progress.data.decks.reduce((sum, deck) => sum + deck.cardCount, 0)
  const started = total - progress.data.decks.reduce((sum, deck) => sum + deck.newCount, 0)
  return (
    <>
      <WeekStrip progress={progress.data} />
      <section>
        <h2>Cards you’ve started</h2>
        <p className="muted">{total === 0 ? 'Add some cards and they’ll be counted here.' : `${started} of ${total} across all decks`}</p>
        <ul className="tiles">
          {progress.data.decks.map((count) => {
            const deck = decks.data?.find((candidate) => candidate.id === count.deckId)
            if (!deck) return null
            const deckStarted = count.cardCount - count.newCount
            return (
              <li key={deck.id} className="tile">
                <Flag language={deck.language} />
                <span className="tile-text">
                  <strong>{deck.name}</strong>
                  <span className="muted">{deckStarted} of {count.cardCount} started</span>
                </span>
                <Ring value={deckStarted} total={count.cardCount} />
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}
