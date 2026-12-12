import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FileUp, Library } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../api'
import { ErrorMessage } from '../components/ErrorMessage'
import { Flag } from '../components/Flag'
import { LanguagePicker } from '../components/LanguagePicker'
import { Ring } from '../components/Ring'
import { useDecks, useLanguages, useProgress } from '../queries'
import { LANGUAGE_NAMES, type Language } from '../types'

export function DecksPage() {
  const decks = useDecks()
  const progress = useProgress()

  return (
    <>
      <div className="deck-actions">
        <Link to="/cards/suggested" className="button"><Library aria-hidden size={18} />Suggested decks</Link>
        <Link to="/cards/import" className="button"><FileUp aria-hidden size={18} />Import a deck</Link>
      </div>
      {decks.isPending && <p className="muted">Loading decks…</p>}
      <ErrorMessage error={decks.error} onRetry={() => decks.refetch()} />
      {decks.data?.length === 0 && (
        <p className="muted">No decks yet. Add a suggested deck, import one from a file, or name your first one below.</p>
      )}
      <ul className="tiles">
        {decks.data?.map((deck) => {
          const count = progress.data?.decks.find((candidate) => candidate.deckId === deck.id)
          const total = count?.cardCount ?? 0
          const started = total - (count?.newCount ?? 0)
          return (
            <li key={deck.id}>
              <Link to={`/cards/decks/${deck.id}`} className="tile">
                <Flag language={deck.language} />
                <span className="tile-text">
                  <strong>{deck.name}</strong>
                  <span className="muted">
                    {LANGUAGE_NAMES[deck.language]}
                    {progress.data && (total === 0 ? ', no cards yet' : `, ${started} of ${total} started`)}
                  </span>
                </span>
                {progress.data && <Ring value={started} total={total} />}
              </Link>
            </li>
          )
        })}
      </ul>
      <NewDeckForm />
    </>
  )
}

function NewDeckForm() {
  const languages = useLanguages()
  const [name, setName] = useState('')
  const [chosen, setChosen] = useState<Language | null>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const language = chosen ?? languages.data?.[0]?.language ?? 'ES'
  const create = useMutation({
    mutationFn: () => api.createDeck({ name, language }),
    onSuccess: async (deck) => {
      await queryClient.invalidateQueries({ queryKey: ['decks'] })
      navigate(`/cards/decks/${deck.id}`)
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    create.mutate()
  }

  return (
    <section className="panel">
      <h2>New deck</h2>
      <form className="new-deck" onSubmit={submit}>
        <label>
          Name
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required />
        </label>
        <LanguagePicker value={language} onChange={setChosen} />
        <button type="submit" className="primary" disabled={create.isPending}>Create deck</button>
      </form>
      <ErrorMessage error={create.error} />
    </section>
  )
}
