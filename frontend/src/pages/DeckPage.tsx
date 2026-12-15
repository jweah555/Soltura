import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChevronDown, FileUp } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { AudioButton } from '../components/AudioButton'
import { CardForm } from '../components/CardForm'
import { ConfirmButton } from '../components/ConfirmButton'
import { ErrorMessage } from '../components/ErrorMessage'
import { Flag } from '../components/Flag'
import { FlagButton } from '../components/FlagButton'
import { StudyNotice } from '../components/StudyNotice'
import { useDecks, useProgress, useStudyBlock } from '../queries'
import { studyCounts } from '../studyCounts'
import { LANGUAGE_NAMES, type Card, type Deck, type Language } from '../types'

const SEARCH_DELAY_MS = 250
// A new card is recorded within seconds, unless many others are waiting.
const AUDIO_WAIT_MS = 30_000
const AUDIO_CHECK_MS = 4_000

export function DeckPage() {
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
      <Link to="/cards/decks" className="back"><ArrowLeft aria-hidden size={18} />Decks</Link>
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
      navigate('/cards/decks')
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
      <Flag language={deck.language} size={56} />
      <div>
        <h1>{deck.name}</h1>
        <p className="muted">{LANGUAGE_NAMES[deck.language]}</p>
      </div>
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
  const progress = useProgress()
  const block = useStudyBlock()
  if (progress.isPending) return <p className="study">Checking what’s due…</p>
  if (!progress.data) return <ErrorMessage error={progress.error} onRetry={() => progress.refetch()} />

  const { due, fresh, ready, limitReached } = studyCounts(progress.data, deckId)
  const hasCards = progress.data.decks.some((deck) => deck.deckId === deckId && deck.cardCount > 0)
  const flipLink = hasCards && <Link to={`/cards/decks/${deckId}/flip`} className="button">Flip through</Link>
  if (ready === 0) {
    return (
      <div className="study">
        <p>
          {limitReached
            ? 'You’ve started all of this deck’s new cards for today. You can raise the limit in Profile.'
            : 'Nothing to study right now.'}
        </p>
        {flipLink}
      </div>
    )
  }
  return (
    <>
      <StudyNotice block={block} />
      <div className="study">
        <p>
          <strong>{due}</strong> due, <strong>{fresh}</strong> new
        </p>
        <div className="actions">
          {flipLink}
          {!block && <Link to={`/cards/decks/${deckId}/review`} className="button primary">Study now</Link>}
        </div>
      </div>
    </>
  )
}

function Cards({ deck }: { deck: Deck }) {
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(0)
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [awaitAudioUntil, setAwaitAudioUntil] = useState(0)
  const queryClient = useQueryClient()
  const cards = useQuery({
    queryKey: ['cards', deck.id, page, search],
    queryFn: () => api.cards(deck.id, page, search),
    placeholderData: keepPreviousData,
    refetchInterval: (query) =>
      Date.now() < awaitAudioUntil && query.state.data?.content.some((card) => !card.audioId)
        ? AUDIO_CHECK_MS
        : false,
  })

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed.trim())
      setPage(0)
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [typed])

  async function refresh() {
    setAwaitAudioUntil(Date.now() + AUDIO_WAIT_MS)
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['cards', deck.id] }),
      queryClient.invalidateQueries({ queryKey: ['progress'] }),
      queryClient.invalidateQueries({ queryKey: ['flagged-cards'] }),
    ])
  }

  function toggle() {
    setOpen(!open)
    setTyped('')
    setSearch('')
    setPage(0)
  }

  const total = cards.data?.page.totalElements ?? 0
  const totalPages = cards.data?.page.totalPages ?? 0

  return (
    <>
      <section className="panel">
        <div className="panel-heading">
          <h2>Add a card</h2>
          <Link to={`/cards/decks/${deck.id}/import`} className="button"><FileUp aria-hidden size={18} />Import cards</Link>
        </div>
        <CardForm
          language={deck.language}
          submitLabel="Add card"
          onSubmit={async (input) => {
            await api.createCard(deck.id, input)
            setTyped('')
            setSearch('')
            setPage(0)
            await refresh()
          }}
        />
      </section>
      <section>
        <h2 className="cards-tab">
          <button type="button" aria-expanded={open} aria-controls="deck-cards" onClick={toggle}>
            <span>
              <span role="status">
                {cards.data ? `${total.toLocaleString()} ${total === 1 ? 'card' : 'cards'}${search && ' found'}` : 'Cards'}
              </span>
              <small>{open ? 'Click the dropdown to hide the cards' : 'Click the dropdown to see and edit cards'}</small>
            </span>
            <ChevronDown aria-hidden size={26} />
          </button>
        </h2>
        <div id="deck-cards" hidden={!open}>
          {open && (
            <>
              {(total > 0 || typed || search) && (
                <input
                  type="search"
                  className="card-search"
                  aria-label="Search cards"
                  placeholder="Search cards"
                  value={typed}
                  maxLength={200}
                  onChange={(event) => setTyped(event.target.value)}
                />
              )}
              {cards.isPending && <p className="muted">Loading cards…</p>}
              <ErrorMessage error={cards.error} onRetry={() => cards.refetch()} />
              {cards.data && total === 0 && (
                <p className="muted">{search || typed ? `No cards match “${search}”.` : 'Cards you add will show up here.'}</p>
              )}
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
            </>
          )}
        </div>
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
        {card.audioId && <AudioButton key={card.audioId} audioId={card.audioId} inList />}
        <FlagButton card={card} />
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
