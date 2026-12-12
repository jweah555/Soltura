import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, ApiError } from '../api'
import { ErrorMessage } from '../components/ErrorMessage'
import type { Card, Language, Rating, ReviewResult } from '../types'

const BATCH_SIZE = 20
const MAX_DURATION_MS = 10 * 60 * 1000

const RATINGS: { rating: Rating; label: string }[] = [
  { rating: 'AGAIN', label: 'Again' },
  { rating: 'HARD', label: 'Hard' },
  { rating: 'GOOD', label: 'Good' },
  { rating: 'EASY', label: 'Easy' },
]

export function ReviewPage() {
  const deckId = Number(useParams().deckId)
  const [index, setIndex] = useState(0)
  const [dueTimes, setDueTimes] = useState<Record<number, string>>({})
  const decks = useQuery({ queryKey: ['decks'], queryFn: api.decks })
  const queue = useQuery({
    queryKey: ['review-queue', deckId],
    queryFn: () => api.reviewQueue(deckId, BATCH_SIZE),
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  async function loadMore() {
    const result = await queue.refetch()
    if (result.isSuccess) setIndex(0)
  }

  function advance(result?: ReviewResult) {
    if (result) setDueTimes((times) => ({ ...times, [result.cardId]: result.dueAt }))
    setIndex(index + 1)
    if (queue.data && index + 1 >= queue.data.cards.length) void loadMore()
  }

  const backLink = <Link to={`/decks/${deckId}`} className="back">Back to deck</Link>

  if (queue.isError) {
    return (
      <>
        {backLink}
        <ErrorMessage error={queue.error} onRetry={loadMore} />
      </>
    )
  }
  const card = queue.data?.cards[index]
  if (queue.data && card) {
    const remaining = queue.data.dueCount + queue.data.newCount - index
    return (
      <div className="review">
        <div className="review-top">
          {backLink}
          <span className="muted">{remaining} left</span>
        </div>
        <ReviewCard
          key={`${queue.dataUpdatedAt}-${card.id}`}
          card={card}
          language={decks.data?.find((deck) => deck.id === deckId)?.language}
          onDone={advance}
        />
      </div>
    )
  }
  if (queue.isFetching || !queue.data) return <p className="muted">Loading cards…</p>

  const nextDue = Object.values(dueTimes).sort()[0]
  return (
    <div className="done">
      <h1>All caught up</h1>
      <p>{nextDue ? `Your next card from this session is due ${formatDue(nextDue)}.` : 'Nothing is due in this deck right now.'}</p>
      <div className="form-actions">
        <Link to={`/decks/${deckId}`} className="button primary">Back to deck</Link>
        <button type="button" className="quiet" onClick={loadMore}>Check for due cards</button>
      </div>
    </div>
  )
}

interface ReviewCardProps {
  card: Card
  language?: Language
  onDone: (result?: ReviewResult) => void
}

function ReviewCard({ card, language, onDone }: ReviewCardProps) {
  const [revealed, setRevealed] = useState(false)
  const [shownAt] = useState(() => Date.now())
  const { mutate, isPending, error } = useMutation({
    mutationFn: (rating: Rating) =>
      api.review(card.id, rating, Math.min(Date.now() - shownAt, MAX_DURATION_MS)),
    onSuccess: (result) => onDone(result),
    onError: (cause) => {
      if (cause instanceof ApiError && (cause.status === 409 || cause.status === 404)) onDone()
    },
  })

  useEffect(() => {
    if (!revealed || isPending) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const choice = RATINGS[Number(event.key) - 1]
      if (choice) mutate(choice.rating)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [revealed, isPending, mutate])

  return (
    <>
      <article className="flashcard" aria-live="polite">
        <p className="prompt" lang={language?.toLowerCase()}>{card.front}</p>
        {revealed && <p className="answer">{card.back}</p>}
      </article>
      <ErrorMessage error={error} />
      {revealed ? (
        <div className="ratings">
          {RATINGS.map(({ rating, label }, position) => (
            <button
              key={rating}
              type="button"
              className={`rating ${rating}`}
              disabled={isPending}
              autoFocus={rating === 'GOOD'}
              onClick={() => mutate(rating)}
            >
              {label}
              <kbd>{position + 1}</kbd>
            </button>
          ))}
        </div>
      ) : (
        <button type="button" className="primary reveal" autoFocus onClick={() => setRevealed(true)}>
          Show answer
        </button>
      )}
    </>
  )
}

function formatDue(value: string) {
  const due = new Date(value)
  const time = due.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (due.toDateString() === new Date().toDateString()) return `at ${time}`
  return `on ${due.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}`
}
