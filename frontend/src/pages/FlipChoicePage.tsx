import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { ErrorMessage } from '../components/ErrorMessage'
import { SAMPLE_SIZES, savedPlace } from '../flip'
import { useDecks, useProgress } from '../queries'

export function FlipChoicePage() {
  const deckId = Number(useParams().deckId)
  const decks = useDecks()
  const progress = useProgress()
  const deckPath = `/cards/decks/${deckId}`
  const name = decks.data?.find((deck) => deck.id === deckId)?.name
  const total = progress.data?.decks.find((deck) => deck.deckId === deckId)?.cardCount ?? 0
  const place = savedPlace(deckId)
  const sizes = SAMPLE_SIZES.filter((size) => size < total)

  return (
    <>
      <Link to={deckPath} className="back"><ArrowLeft aria-hidden size={18} />{name ?? 'Deck'}</Link>
      <h1>Flip through</h1>
      {progress.isPending && <p className="muted">Loading cards…</p>}
      {!progress.data && <ErrorMessage error={progress.error} onRetry={() => progress.refetch()} />}
      {progress.data && total === 0 && <p className="muted">Add some cards to this deck first.</p>}
      {total > 0 && (
        <section className="panel flip-choice">
          <h2>Whole deck</h2>
          <p className="muted">All {total.toLocaleString()} cards in order. Your place is saved.</p>
          <Link to={`${deckPath}/flip/all`} className="button primary">
            {place > 0 && place < total ? `Continue from card ${(place + 1).toLocaleString()}` : 'Start'}
          </Link>
        </section>
      )}
      {sizes.length > 0 && (
        <section className="panel flip-choice">
          <h2>Random cards</h2>
          <p className="muted">A new mix from this deck each time. How many cards?</p>
          <div className="sample-sizes">
            {sizes.map((size) => (
              <Link key={size} to={`${deckPath}/flip/${size}`} className="button" aria-label={`${size} random cards`}>
                {size}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
