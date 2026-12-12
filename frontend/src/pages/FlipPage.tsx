import { useQuery } from '@tanstack/react-query'
import { RotateCcw, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api'
import { ErrorMessage } from '../components/ErrorMessage'
import { useDecks } from '../queries'

const PAGE_SIZE = 50

export function FlipPage() {
  const deckId = Number(useParams().deckId)
  return <FlipSession key={deckId} deckId={deckId} />
}

function FlipSession({ deckId }: { deckId: number }) {
  const placeKey = `soltura.flip.${deckId}`
  const [index, setIndex] = useState(() => Number(localStorage.getItem(placeKey)) || 0)
  const [revealed, setRevealed] = useState(false)
  const decks = useDecks()
  const page = Math.floor(index / PAGE_SIZE)
  const cards = useCardPage(deckId, page, true)
  const total = cards.data?.page.totalElements
  useCardPage(deckId, page + 1, total !== undefined && (page + 1) * PAGE_SIZE < total)

  const card = cards.data?.content[index % PAGE_SIZE]
  const finished = total !== undefined && index >= total
  const language = decks.data?.find((deck) => deck.id === deckId)?.language
  const deckPath = `/cards/decks/${deckId}`

  function goTo(next: number) {
    setIndex(next)
    setRevealed(false)
    localStorage.setItem(placeKey, String(total !== undefined && next >= total ? 0 : next))
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'ArrowRight' && card) goTo(index + 1)
      if (event.key === 'ArrowLeft' && index > 0) goTo(index - 1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  function content() {
    if (card) {
      return (
        <>
          <article
            key={card.id}
            className="flashcard flippable"
            aria-live="polite"
            onClick={() => setRevealed(!revealed)}
          >
            <p className="prompt" lang={language?.toLowerCase()}>{card.front}</p>
            {revealed && <p className="answer">{card.back}</p>}
          </article>
          <div className="flip-actions">
            <button type="button" className="rating" disabled={index === 0} onClick={() => goTo(index - 1)}>
              Previous
            </button>
            <button
              key={`${card.id}-${revealed}`}
              type="button"
              className="reveal"
              autoFocus
              onClick={() => (revealed ? goTo(index + 1) : setRevealed(true))}
            >
              {revealed ? 'Next card' : 'Show answer'}
            </button>
          </div>
        </>
      )
    }
    if (cards.isError) {
      return (
        <div className="review-message">
          <ErrorMessage error={cards.error} onRetry={() => cards.refetch()} />
        </div>
      )
    }
    if (!finished) return <p className="review-loading">Loading cards…</p>
    return (
      <div className="review-message">
        <h1>{total === 0 ? 'No cards yet' : 'That’s the whole deck'}</h1>
        <p className="muted">
          {total === 0 ? 'Add some cards to this deck first.' : `You’ve reached the last of ${total.toLocaleString()} cards.`}
        </p>
        <Link to={deckPath} className="button primary">Back to deck</Link>
        {total > 0 && <button type="button" className="quiet" onClick={() => goTo(0)}>Start again</button>}
      </div>
    )
  }

  return (
    <main className="review">
      <header>
        <Link to={deckPath} className="round" aria-label="Stop flipping through">
          <X aria-hidden size={22} />
        </Link>
        <progress aria-label="Place in deck" value={total ? Math.min(index + 1, total) : 0} max={total || 1} />
        {total ? <span>{Math.min(index + 1, total).toLocaleString()} of {total.toLocaleString()}</span> : null}
        <button
          type="button"
          className="round"
          aria-label="Go to the first card"
          title="Go to the first card"
          disabled={index === 0}
          onClick={() => goTo(0)}
        >
          <RotateCcw aria-hidden size={20} />
        </button>
      </header>
      {content()}
    </main>
  )
}

function useCardPage(deckId: number, page: number, enabled: boolean) {
  return useQuery({
    queryKey: ['cards', deckId, 'in-order', page],
    queryFn: () => api.cardsInOrder(deckId, page, PAGE_SIZE),
    enabled,
  })
}
