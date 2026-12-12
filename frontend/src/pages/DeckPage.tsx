import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { CardForm } from '../components/CardForm'
import { ConfirmButton } from '../components/ConfirmButton'
import { ErrorMessage } from '../components/ErrorMessage'
import { LANGUAGE_NAMES, type Card, type Deck, type Language } from '../types'

export function DeckPage() {
  const deckId = Number(useParams().deckId)
  const decks = useQuery({ queryKey: ['decks'], queryFn: api.decks })
  const deck = decks.data?.find((candidate) => candidate.id === deckId)

  if (decks.isPending) return <p className="muted">Loading deck…</p>
  if (!decks.data) return <ErrorMessage error={decks.error} onRetry={() => decks.refetch()} />
  if (!deck) {
    return (
      <>
        <h1>Deck not found</h1>
        <p>It may have been deleted. <Link to="/">Back to your decks</Link></p>
      </>
    )
  }
  return (
    <>
      <Link to="/" className="back">Your decks</Link>
      <DeckHeader key={deck.id} deck={deck} />
      <StudyPanel deckId={deck.id} />
      <Cards key={`cards-${deck.id}`} deck={deck} />
    </>
  )
}

function DeckHeader({ deck }: { deck: Deck }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(deck.name)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const refreshDecks = () => queryClient.invalidateQueries({ queryKey: ['decks'] })

  const rename = useMutation({
    mutationFn: () => api.renameDeck(deck.id, name),
    onSuccess: async () => {
      await refreshDecks()
      setEditing(false)
    },
  })
  const remove = useMutation({
    mutationFn: () => api.deleteDeck(deck.id),
    onSuccess: () => {
      navigate('/')
      return refreshDecks()
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    rename.mutate()
  }

  if (editing) {
    return (
      <form className="inline-form" onSubmit={submit}>
        <label className="grow">
          Deck name
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} autoFocus required />
        </label>
        <button type="submit" className="primary" disabled={rename.isPending}>Save</button>
        <button type="button" className="quiet" onClick={() => setEditing(false)}>Cancel</button>
        <ErrorMessage error={rename.error} />
      </form>
    )
  }
  return (
    <div className="deck-header">
      <h1>{deck.name}</h1>
      <span className={`language ${deck.language}`}>{LANGUAGE_NAMES[deck.language]}</span>
      <div className="actions">
        <button
          type="button"
          className="quiet"
          onClick={() => {
            setName(deck.name)
            setEditing(true)
          }}
        >
          Rename
        </button>
        <ConfirmButton
          label="Delete deck"
          question="Delete this deck and all its cards?"
          pending={remove.isPending}
          onConfirm={() => remove.mutate()}
        />
      </div>
      <ErrorMessage error={remove.error} />
    </div>
  )
}

function StudyPanel({ deckId }: { deckId: number }) {
  const counts = useQuery({
    queryKey: ['review-counts', deckId],
    queryFn: () => api.reviewQueue(deckId, 1),
    staleTime: 0,
  })
  if (counts.isPending) return <p className="study muted">Checking what's due…</p>
  if (!counts.data) return <ErrorMessage error={counts.error} onRetry={() => counts.refetch()} />

  const { dueCount, newCount } = counts.data
  if (dueCount + newCount === 0) return <p className="study muted">Nothing to study right now.</p>
  return (
    <div className="study">
      <p>
        <strong>{dueCount}</strong> due, <strong>{newCount}</strong> new
      </p>
      <Link to={`/decks/${deckId}/review`} className="button primary">Study now</Link>
    </div>
  )
}

function Cards({ deck }: { deck: Deck }) {
  const [page, setPage] = useState(0)
  const queryClient = useQueryClient()
  const cards = useQuery({
    queryKey: ['cards', deck.id, page],
    queryFn: () => api.cards(deck.id, page),
    placeholderData: keepPreviousData,
  })

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['cards', deck.id] }),
      queryClient.invalidateQueries({ queryKey: ['review-counts', deck.id] }),
    ])
  }

  const total = cards.data?.page.totalElements ?? 0
  const totalPages = cards.data?.page.totalPages ?? 0

  return (
    <>
      <section>
        <h2>Add a card</h2>
        <CardForm
          language={deck.language}
          submitLabel="Add card"
          onSubmit={async (input) => {
            await api.createCard(deck.id, input)
            setPage(0)
            await refresh()
          }}
        />
      </section>
      <section>
        <h2>{total === 1 ? '1 card' : `${total} cards`}</h2>
        {cards.isPending && <p className="muted">Loading cards…</p>}
        <ErrorMessage error={cards.error} onRetry={() => cards.refetch()} />
        {cards.data && total === 0 && <p className="muted">Cards you add will show up here.</p>}
        <ul className="rows">
          {cards.data?.content.map((card) => (
            <CardRow
              key={card.id}
              card={card}
              language={deck.language}
              onChanged={refresh}
              onDeleted={async () => {
                if (cards.data.content.length === 1 && page > 0) setPage(page - 1)
                await refresh()
              }}
            />
          ))}
        </ul>
        {totalPages > 1 && (
          <nav className="pager" aria-label="Card pages">
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Newer</button>
            <span>Page {page + 1} of {totalPages}</span>
            <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage(page + 1)}>Older</button>
          </nav>
        )}
      </section>
    </>
  )
}

interface CardRowProps {
  card: Card
  language: Language
  onChanged: () => Promise<void>
  onDeleted: () => Promise<void>
}

function CardRow({ card, language, onChanged, onDeleted }: CardRowProps) {
  const [editing, setEditing] = useState(false)
  const remove = useMutation({ mutationFn: () => api.deleteCard(card.id), onSuccess: onDeleted })

  if (editing) {
    return (
      <li>
        <CardForm
          language={language}
          initial={card}
          submitLabel="Save"
          onSubmit={async (input) => {
            await api.updateCard(card.id, input)
            await onChanged()
            setEditing(false)
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    )
  }
  return (
    <li className="card-row">
      <span className="card-front" lang={language.toLowerCase()}>{card.front}</span>
      <span className="card-back">{card.back}</span>
      <span className="actions">
        <button type="button" className="quiet" onClick={() => setEditing(true)}>Edit</button>
        <ConfirmButton
          label="Delete"
          question="Delete card?"
          pending={remove.isPending}
          onConfirm={() => remove.mutate()}
        />
      </span>
      <ErrorMessage error={remove.error} />
    </li>
  )
}
