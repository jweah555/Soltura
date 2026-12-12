import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Plus } from 'lucide-react'
import { Link } from 'react-router'
import { api } from '../api'
import { ErrorMessage } from '../components/ErrorMessage'
import { Flag } from '../components/Flag'
import { useSuggestedDecks } from '../queries'
import { LANGUAGE_NAMES, type SuggestedDeck } from '../types'

export function SuggestedDecksPage() {
  const suggestions = useSuggestedDecks()

  return (
    <>
      <Link to="/cards/decks" className="back"><ArrowLeft aria-hidden size={18} />Decks</Link>
      <h1>Suggested decks</h1>
      <p className="muted">Ready-made decks you can add to your own. Once added, a deck is yours to study and edit.</p>
      {suggestions.isPending && <p className="muted">Loading suggested decks…</p>}
      <ErrorMessage error={suggestions.error} onRetry={() => suggestions.refetch()} />
      {suggestions.data?.length === 0 && <p className="muted">No suggested decks yet.</p>}
      <ul className="tiles">
        {suggestions.data?.map((suggestion) => <Suggestion key={suggestion.id} suggestion={suggestion} />)}
      </ul>
    </>
  )
}

function Suggestion({ suggestion }: { suggestion: SuggestedDeck }) {
  const queryClient = useQueryClient()
  const add = useMutation({
    mutationFn: () => api.addSuggestedDeck(suggestion.id),
    onSuccess: () =>
      Promise.all(
        ['suggested-decks', 'decks', 'progress'].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ),
  })

  return (
    <li className="tile suggestion">
      <Flag language={suggestion.language} />
      <div className="tile-text">
        <strong>{suggestion.name}</strong>
        <span className="muted">
          {LANGUAGE_NAMES[suggestion.language]}, {suggestion.cardCount.toLocaleString()} cards
        </span>
        <span>{suggestion.description}</span>
      </div>
      {suggestion.deckId === null ? (
        <button
          type="button"
          className="primary"
          aria-label={`Add ${suggestion.name}`}
          disabled={add.isPending}
          onClick={() => add.mutate()}
        >
          <Plus aria-hidden size={18} />
          {add.isPending ? 'Adding…' : 'Add'}
        </button>
      ) : (
        <Link to={`/cards/decks/${suggestion.deckId}`} className="button" aria-label={`Open ${suggestion.name}`}>
          Open deck
        </Link>
      )}
      <ErrorMessage error={add.error} />
    </li>
  )
}
