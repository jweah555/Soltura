import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { CardImporter } from '../components/CardImporter'
import { ErrorMessage } from '../components/ErrorMessage'
import { useDecks } from '../queries'

export function ImportPage() {
  const deckId = Number(useParams().deckId)
  const decks = useDecks()
  const deck = decks.data?.find((candidate) => candidate.id === deckId)

  if (decks.isPending) return <p className="muted">Loading deck…</p>
  if (!decks.data) return <ErrorMessage error={decks.error} onRetry={() => decks.refetch()} />
  if (!deck) {
    return (
      <>
        <h1>Deck not found</h1>
        <p>It may have been deleted. <Link to="/cards/decks">Back to your decks</Link></p>
      </>
    )
  }
  return (
    <>
      <Link to={`/cards/decks/${deck.id}`} className="back"><ArrowLeft aria-hidden size={18} />{deck.name}</Link>
      <h1>Import cards</h1>
      <CardImporter language={deck.language} openDeck={async () => deck.id} />
    </>
  )
}
