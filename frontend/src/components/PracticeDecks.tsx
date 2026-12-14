import { useQueries } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ITEM_NAMES, practicePath, practicesIn, type Practice } from '../blanks'
import { useDecks } from '../queries'
import { LANGUAGE_NAMES } from '../types'
import { ErrorMessage } from './ErrorMessage'
import { Flag } from './Flag'

const NONE_YET: Record<Practice, string> = {
  blank: 'None of your decks have sentences yet. Add one that does, such as French Sentences or 3k Palabras Esenciales.',
  word: 'None of your decks have words with audio. Add a suggested deck, and check that you’re online.',
  phrase: 'None of your decks have phrases with audio. Add one that does, such as French Sentences, and check that you’re online.',
}

/** The decks that have something for this kind of practice. */
export function PracticeDecks({ practice }: { practice: Practice }) {
  const { many } = ITEM_NAMES[practice]
  const decks = useDecks()
  const found = useQueries({
    queries: (decks.data ?? []).map((deck) => ({
      queryKey: ['blanks', deck.id],
      queryFn: () => practicesIn(deck),
      staleTime: 5 * 60 * 1000,
    })),
  })
  const checked = (decks.data ?? []).map((deck, index) => ({ deck, ...found[index] }))
  const ready = checked.filter(({ data }) => data?.includes(practice))
  const without = checked.filter(({ data }) => data && !data.includes(practice))
  const failed = checked.filter(({ isError }) => isError)
  const checking = decks.isPending || checked.some(({ isPending }) => isPending)

  return (
    <section>
      <h2>Choose a deck</h2>
      <p className="muted">Practice ten {many} at a time. This doesn’t change your flashcard schedule.</p>
      <ul className="tiles">
        {ready.map(({ deck }) => (
          <li key={deck.id}>
            <Link to={`${practicePath(practice)}/${deck.id}`} className="tile">
              <Flag language={deck.language} />
              <span className="tile-text">
                <strong>{deck.name}</strong>
                <span className="muted">{LANGUAGE_NAMES[deck.language]}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {checking && !decks.isError && <p className="muted" role="status">Looking for {many} in your decks…</p>}
      <ErrorMessage error={decks.error} onRetry={() => decks.refetch()} />
      {failed.length > 0 && (
        <ErrorMessage error={failed[0].error} onRetry={() => failed.forEach(({ refetch }) => void refetch())} />
      )}
      {!checking && !decks.isError && ready.length === 0 && failed.length === 0 && (
        <div className="empty">
          <p>{NONE_YET[practice]}</p>
          <Link to="/cards/suggested" className="button primary">See suggested decks</Link>
        </div>
      )}
      {ready.length > 0 && without.length > 0 && (
        <p className="hint blanks-without">No {many} found in {without.map(({ deck }) => deck.name).join(', ')}.</p>
      )}
    </section>
  )
}
