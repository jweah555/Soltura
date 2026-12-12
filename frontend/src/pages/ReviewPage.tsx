import { useMutation, useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, ApiError } from '../api'
import { ErrorMessage } from '../components/ErrorMessage'
import { useDecks } from '../queries'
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
  const [reviewed, setReviewed] = useState(0)
  const [dueTimes, setDueTimes] = useState<Record<number, string>>({})
  const decks = useDecks()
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
    setReviewed(reviewed + 1)
    setIndex(index + 1)
    if (queue.data && index + 1 >= queue.data.cards.length) void loadMore()
  }

  const deckPath = `/cards/decks/${deckId}`
  const deck = decks.data?.find((candidate) => candidate.id === deckId)
  const card = queue.data?.cards[index]
  const remaining = queue.data ? Math.max(queue.data.dueCount + queue.data.newCount - index, 0) : 0
  const nextDue = Object.values(dueTimes).sort()[0]

  function content() {
    if (queue.isError) {
      return (
        <div className="review-message">
          <ErrorMessage error={queue.error} onRetry={loadMore} />
        </div>
      )
    }
    if (card) {
      return (
        <ReviewCard
          key={`${queue.dataUpdatedAt}-${card.id}`}
          card={card}
          language={deck?.language}
          onDone={advance}
        />
      )
    }
    if (queue.isFetching) return <p className="review-loading">Loading cards…</p>
    return (
      <div className="review-message">
        <h1>All caught up</h1>
        <p className="muted">
          {nextDue ? `Your next card from this session is due ${formatDue(nextDue)}.` : 'Nothing is due in this deck right now.'}
        </p>
        <Link to={deckPath} className="button primary">Back to deck</Link>
        <button type="button" className="quiet" onClick={loadMore}>Check for due cards</button>
      </div>
    )
  }

  return (
    <main className="review">
      <header>
        <Link to={deckPath} className="round" aria-label="Stop studying">
          <X aria-hidden size={22} />
        </Link>
        <progress
          aria-label="Session progress"
          value={reviewed}
          max={Math.max(reviewed + remaining, 1)}
        />
        <span>{remaining} left</span>
      </header>
      {content()}
    </main>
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
