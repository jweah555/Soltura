import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Undo2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, ApiError } from '../api'
import { AudioButton } from '../components/AudioButton'
import { CardForm } from '../components/CardForm'
import { ErrorMessage } from '../components/ErrorMessage'
import { FlagButton } from '../components/FlagButton'
import { formatInterval } from '../interval'
import { useOffline } from '../offline/store'
import { useDecks } from '../queries'
import type { Card, Language, QueuedCard, Rating, ReviewResult } from '../types'

const BATCH_SIZE = 20
const MAX_DURATION_MS = 10 * 60 * 1000

const RATINGS: { rating: Rating; label: string }[] = [
  { rating: 'AGAIN', label: 'Again' },
  { rating: 'HARD', label: 'Hard' },
  { rating: 'GOOD', label: 'Good' },
  { rating: 'EASY', label: 'Easy' },
]

interface Batch {
  fetchedAt: number
  upcoming: QueuedCard[]
  done: number
}

interface Review {
  card: QueuedCard
  result: ReviewResult
  fetchedAt: number
}

export function ReviewPage() {
  const deckId = Number(useParams().deckId)
  const decks = useDecks()
  const language = decks.data?.find((deck) => deck.id === deckId)?.language
  return <ReviewSession deckId={deckId} language={language} back={`/cards/decks/${deckId}`} backLabel="Back to deck" />
}

interface ReviewSessionProps {
  deckId: number
  language?: Language
  back: string
  backLabel: string
}

export function ReviewSession({ deckId, language, back, backLabel }: ReviewSessionProps) {
  const queryClient = useQueryClient()
  const [batch, setBatch] = useState<Batch | null>(null)
  const [history, setHistory] = useState<Review[]>([])
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState(false)
  const queue = useQuery({
    queryKey: ['review-queue', deckId],
    queryFn: () => api.reviewQueue(deckId, BATCH_SIZE),
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  const fetchedAt = queue.dataUpdatedAt
  const { upcoming, done } =
    batch?.fetchedAt === fetchedAt ? batch : { upcoming: queue.data?.cards ?? [], done: 0 }
  const latest = [...new Map(history.map((review) => [review.card.id, review])).values()]
  const learning = latest.filter(({ result }) => result.state !== 'REVIEW')

  async function loadMore(first?: QueuedCard) {
    setLoading(true)
    const { data, dataUpdatedAt, isSuccess } = await queue.refetch()
    if (first && isSuccess) {
      setBatch({
        fetchedAt: dataUpdatedAt,
        upcoming: [
          data.cards.find((candidate) => candidate.id === first.id) ?? first,
          ...data.cards.filter((candidate) => candidate.id !== first.id),
        ],
        done: 0,
      })
    }
    setLoading(false)
  }

  function advance(result?: ReviewResult) {
    const [answered, ...rest] = upcoming
    if (result) setHistory([...history, { card: answered, result, fetchedAt }])
    setBatch({ fetchedAt, upcoming: rest, done: done + 1 })
    const now = Date.now()
    const cameBack = learning.some(
      ({ card, result: { dueAt } }) =>
        Date.parse(dueAt) <= now && card.id !== answered.id && !rest.some(({ id }) => id === card.id),
    )
    if (rest.length === 0 || cameBack) void loadMore()
  }

  const undo = useMutation({
    mutationFn: async ({ result }: Review) => {
      try {
        await api.undoReview(result.reviewId)
      } catch (cause) {
        if (!(cause instanceof ApiError && cause.status === 404)) throw cause
      }
    },
    onSuccess: (_, review) => {
      setHistory((reviews) => reviews.filter((candidate) => candidate !== review))
      return loadMore(review.card)
    },
  })

  function changeCard(changed: Card) {
    const apply = (card: QueuedCard) =>
      card.id === changed.id ? { ...card, front: changed.front, back: changed.back, audioId: changed.audioId } : card
    setBatch({ fetchedAt, upcoming: upcoming.map(apply), done })
    setHistory(history.map((review) => ({ ...review, card: apply(review.card) })))
    void queryClient.invalidateQueries({ queryKey: ['cards', deckId] })
  }

  const card = upcoming[0]
  const busy = loading || queue.isFetching || undo.isPending
  const comingBack = learning.filter((review) => review.fetchedAt === fetchedAt).length
  const total = queue.data ? queue.data.dueCount + queue.data.newCount : 0
  const remaining = Math.max(total - done + comingBack, upcoming.length)
  const nextDue = latest.map(({ result }) => result.dueAt).sort()[0]
  const lastReview = history.at(-1)
  const canUndo = lastReview !== undefined && !busy && !editing

  const { mutate: undoReview } = undo
  useEffect(() => {
    if (!canUndo) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'z') return
      event.preventDefault()
      if (lastReview) undoReview(lastReview)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [canUndo, lastReview, undoReview])

  function content() {
    if (busy) return <p className="review-loading">Loading cards…</p>
    if (queue.isError) {
      return (
        <div className="review-message">
          <ErrorMessage error={queue.error} onRetry={() => loadMore()} />
        </div>
      )
    }
    if (card) {
      return (
        <ReviewCard
          key={`${fetchedAt}-${card.id}-${card.reps}`}
          card={card}
          language={language}
          editing={editing}
          onEditing={setEditing}
          onChanged={changeCard}
          onDone={advance}
        />
      )
    }
    return (
      <div className="review-message">
        <h1>All caught up</h1>
        <p className="muted">
          {nextDue ? `Your next card from this session is due ${formatDue(nextDue)}.` : 'Nothing is due in this deck right now.'}
        </p>
        <Link to={back} className="button primary">{backLabel}</Link>
        <button type="button" className="quiet" onClick={() => loadMore()}>Check for due cards</button>
      </div>
    )
  }

  return (
    <main className="review">
      <header>
        <Link to={back} className="round" aria-label="Stop studying">
          <X aria-hidden size={22} />
        </Link>
        <progress
          aria-label="Session progress"
          value={history.length}
          max={Math.max(history.length + remaining, 1)}
        />
        <span>{remaining} left</span>
        <button
          type="button"
          className="round"
          aria-label="Undo last rating"
          title="Undo last rating (Z)"
          disabled={!canUndo}
          onClick={() => lastReview && undo.mutate(lastReview)}
        >
          <Undo2 aria-hidden size={20} />
        </button>
      </header>
      {content()}
      <ErrorMessage error={busy ? null : undo.error} />
    </main>
  )
}

interface ReviewCardProps {
  card: QueuedCard
  language?: Language
  editing: boolean
  onEditing: (editing: boolean) => void
  onChanged: (card: Card) => void
  onDone: (result?: ReviewResult) => void
}

function ReviewCard({ card, language, editing, onEditing, onChanged, onDone }: ReviewCardProps) {
  const [revealed, setRevealed] = useState(false)
  const { checkout } = useOffline()
  const [shownAt] = useState(() => Date.now())
  const { mutate, isPending, error } = useMutation({
    mutationFn: (rating: Rating) =>
      api.review(card, rating, Math.min(Date.now() - shownAt, MAX_DURATION_MS)),
    onSuccess: (result) => onDone(result),
    onError: (cause) => {
      if (cause instanceof ApiError && (cause.status === 409 || cause.status === 404)) onDone()
    },
  })

  useEffect(() => {
    if (!revealed || isPending || editing) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const choice = RATINGS[Number(event.key) - 1]
      if (choice) mutate(choice.rating)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [revealed, isPending, editing, mutate])

  if (editing && language) {
    return (
      <section className="flashcard-edit">
        <h2>Edit card</h2>
        <CardForm
          language={language}
          initial={card}
          submitLabel="Save"
          onSubmit={async (input) => {
            onChanged(await api.updateCard(card.id, input))
            onEditing(false)
          }}
          onCancel={() => onEditing(false)}
        />
      </section>
    )
  }

  return (
    <>
      <article className="flashcard" aria-live="polite">
        <div className="card-tools">
          {language && !checkout && (
            <button
              type="button"
              aria-label="Edit card"
              title="Edit card"
              disabled={isPending}
              onClick={() => onEditing(true)}
            >
              <Pencil aria-hidden size={18} />
            </button>
          )}
          <FlagButton card={card} />
        </div>
        <p className="prompt" lang={language?.toLowerCase()}>{card.front}</p>
        {card.audioId && <AudioButton key={card.audioId} audioId={card.audioId} />}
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
              <span>{label} <kbd>{position + 1}</kbd></span>
              <small>{formatInterval(card.intervalSeconds[rating])}</small>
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
