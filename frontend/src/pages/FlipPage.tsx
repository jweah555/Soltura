import { useQuery } from '@tanstack/react-query'
import { RotateCcw, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { api } from '../api'
import { AudioButton } from '../components/AudioButton'
import { ErrorMessage } from '../components/ErrorMessage'
import { FlagButton } from '../components/FlagButton'
import { SAMPLE_SIZES, savedPlace, savePlace } from '../flip'
import { useDecks } from '../queries'
import type { Card } from '../types'

const PAGE_SIZE = 50

export function FlipPage() {
  const params = useParams()
  const deckId = Number(params.deckId)
  const size = Number(params.amount)
  if (params.amount === 'all') return <WholeDeck key={deckId} deckId={deckId} />
  if (SAMPLE_SIZES.includes(size)) return <RandomCards key={`${deckId}-${size}`} deckId={deckId} size={size} />
  return <Navigate to={`/cards/decks/${deckId}/flip`} replace />
}

function WholeDeck({ deckId }: { deckId: number }) {
  const [index, setIndex] = useState(() => savedPlace(deckId))
  const page = Math.floor(index / PAGE_SIZE)
  const cards = useCardPage(deckId, page, true)
  const total = cards.data?.page.totalElements
  useCardPage(deckId, page + 1, total !== undefined && (page + 1) * PAGE_SIZE < total)

  function goTo(next: number) {
    setIndex(next)
    savePlace(deckId, total !== undefined && next >= total ? 0 : next)
  }

  return (
    <FlipSession
      deckId={deckId}
      index={index}
      total={total}
      card={cards.data?.content[index % PAGE_SIZE]}
      error={cards.error}
      onRetry={() => cards.refetch()}
      onGoTo={goTo}
    >
      <h1>That’s the whole deck</h1>
      <p className="muted">You’ve reached the last of {total?.toLocaleString()} cards.</p>
      <Link to={`/cards/decks/${deckId}`} className="button primary">Back to deck</Link>
      <button type="button" className="quiet" onClick={() => goTo(0)}>Start again</button>
    </FlipSession>
  )
}

function RandomCards({ deckId, size }: { deckId: number; size: number }) {
  const [index, setIndex] = useState(0)
  const [round, setRound] = useState(0)
  const sample = useQuery({
    queryKey: ['card-sample', deckId, size, round],
    queryFn: () => api.cardSample(deckId, size),
    // Keeps the same cards until the user asks for new ones, even if the app refreshes its data.
    staleTime: 'static',
    gcTime: 0,
  })
  const total = sample.data?.length

  return (
    <FlipSession
      deckId={deckId}
      index={index}
      total={total}
      card={sample.data?.[index]}
      error={sample.error}
      onRetry={() => sample.refetch()}
      onGoTo={setIndex}
    >
      <h1>That’s all {total}</h1>
      <p className="muted">You’ve flipped through {total} random cards from this deck.</p>
      <button
        type="button"
        className="primary"
        onClick={() => {
          setRound(round + 1)
          setIndex(0)
        }}
      >
        {size} new random cards
      </button>
      <button type="button" className="quiet" onClick={() => setIndex(0)}>Same cards again</button>
      <Link to={`/cards/decks/${deckId}`} className="button quiet">Back to deck</Link>
    </FlipSession>
  )
}

interface FlipSessionProps {
  deckId: number
  index: number
  total?: number
  card?: Card
  error: Error | null
  onRetry: () => void
  onGoTo: (index: number) => void
  /** Shown after the last card. */
  children: ReactNode
}

function FlipSession({ deckId, index, total, card, error, onRetry, onGoTo, children }: FlipSessionProps) {
  const [revealed, setRevealed] = useState(false)
  const decks = useDecks()
  const language = decks.data?.find((deck) => deck.id === deckId)?.language
  const deckPath = `/cards/decks/${deckId}`

  function goTo(next: number) {
    setRevealed(false)
    onGoTo(next)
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
            <div className="card-tools"><FlagButton card={card} /></div>
            <p className="prompt" lang={language?.toLowerCase()}>{card.front}</p>
            {card.audioId && <AudioButton key={card.audioId} audioId={card.audioId} />}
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
    if (error) {
      return (
        <div className="review-message">
          <ErrorMessage error={error} onRetry={onRetry} />
        </div>
      )
    }
    if (total === undefined || (total > 0 && index < total)) return <p className="review-loading">Loading cards…</p>
    if (total === 0) {
      return (
        <div className="review-message">
          <h1>No cards yet</h1>
          <p className="muted">Add some cards to this deck first.</p>
          <Link to={deckPath} className="button primary">Back to deck</Link>
        </div>
      )
    }
    return <div className="review-message">{children}</div>
  }

  return (
    <main className="review">
      <header>
        <Link to={deckPath} className="round" aria-label="Stop flipping through">
          <X aria-hidden size={22} />
        </Link>
        <progress aria-label="Progress through the cards" value={total ? Math.min(index + 1, total) : 0} max={total || 1} />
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
