import { useQueries } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { hasBlanks, missedBlanks, savedMode, saveMode, type Mode } from '../blanks'
import { ErrorMessage } from '../components/ErrorMessage'
import { FeatureArt } from '../components/FeatureArt'
import { Flag } from '../components/Flag'
import { BLANKS } from '../features'
import { useDecks } from '../queries'
import { LANGUAGE_NAMES } from '../types'

const MODES: { mode: Mode; label: string; description: string }[] = [
  { mode: 'choose', label: 'Multiple choice', description: 'Pick from four words' },
  { mode: 'type', label: 'Type it', description: 'Write the word yourself' },
]

export function BlanksPage() {
  const [mode, setMode] = useState(savedMode)
  const [missed] = useState(() => missedBlanks().length)
  const decks = useDecks()
  const counts = useQueries({
    queries: (decks.data ?? []).map((deck) => ({
      queryKey: ['blanks', deck.id],
      queryFn: () => hasBlanks(deck),
      staleTime: 5 * 60 * 1000,
    })),
  })
  const checked = (decks.data ?? []).map((deck, index) => ({ deck, ...counts[index] }))
  const ready = checked.filter(({ data }) => data)
  const without = checked.filter(({ data }) => data === false)
  const failed = checked.filter(({ isError }) => isError)
  const checking = decks.isPending || checked.some(({ isPending }) => isPending)

  return (
    <>
      <header className="hero blanks">
        <div>
          <h1>{BLANKS.name}</h1>
          <p>{BLANKS.tagline}</p>
        </div>
        <FeatureArt feature="blanks" />
      </header>
      <fieldset className="language-picker blanks-modes">
        <legend>How do you want to answer?</legend>
        {MODES.map((option) => (
          <label key={option.mode}>
            <input
              type="radio"
              name="blanks-mode"
              checked={mode === option.mode}
              onChange={() => {
                setMode(option.mode)
                saveMode(option.mode)
              }}
            />
            <span>
              {option.label}
              <small className="muted">{option.description}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {missed > 0 && (
        <section className="panel flip-choice">
          <h2>Missed words</h2>
          <p className="muted">
            {missed === 1 ? '1 word' : `${missed} words`} you got wrong. Answer one correctly and it leaves the list.
            The list is saved on this device.
          </p>
          <Link to="/blanks/missed" className="button primary">Practice missed words</Link>
        </section>
      )}
      <section>
        <h2>Choose a deck</h2>
        <p className="muted">Practice ten sentences at a time. This doesn’t change your flashcard schedule.</p>
        <ul className="tiles">
          {ready.map(({ deck }) => (
            <li key={deck.id}>
              <Link to={`/blanks/${deck.id}`} className="tile">
                <Flag language={deck.language} />
                <span className="tile-text">
                  <strong>{deck.name}</strong>
                  <span className="muted">{LANGUAGE_NAMES[deck.language]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {checking && !decks.isError && <p className="muted" role="status">Looking for sentences in your decks…</p>}
        <ErrorMessage error={decks.error} onRetry={() => decks.refetch()} />
        {failed.length > 0 && (
          <ErrorMessage error={failed[0].error} onRetry={() => failed.forEach(({ refetch }) => void refetch())} />
        )}
        {!checking && !decks.isError && ready.length === 0 && failed.length === 0 && (
          <div className="empty">
            <p>None of your decks have sentences yet. Add one that does, such as French Sentences or 3k Palabras Esenciales.</p>
            <Link to="/cards/suggested" className="button primary">See suggested decks</Link>
          </div>
        )}
        {ready.length > 0 && without.length > 0 && (
          <p className="hint blanks-without">No sentences found in {without.map(({ deck }) => deck.name).join(', ')}.</p>
        )}
      </section>
    </>
  )
}
