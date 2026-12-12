import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../api'
import { ErrorMessage } from '../components/ErrorMessage'
import { LANGUAGE_NAMES, type Language } from '../types'

export function DecksPage() {
  const decks = useQuery({ queryKey: ['decks'], queryFn: api.decks })

  return (
    <>
      <h1>Your decks</h1>
      {decks.isPending && <p className="muted">Loading decks…</p>}
      <ErrorMessage error={decks.error} onRetry={() => decks.refetch()} />
      {decks.data?.length === 0 && (
        <p className="muted">No decks yet. Name your first one below, then add some cards to it.</p>
      )}
      {decks.data && decks.data.length > 0 && (
        <ul className="rows">
          {decks.data.map((deck) => (
            <li key={deck.id}>
              <Link to={`/decks/${deck.id}`} className="deck-link">
                <span className="deck-name">{deck.name}</span>
                <span className={`language ${deck.language}`}>{LANGUAGE_NAMES[deck.language]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <NewDeckForm />
    </>
  )
}

function NewDeckForm() {
  const [name, setName] = useState('')
  const [language, setLanguage] = useState<Language>('ES')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const create = useMutation({
    mutationFn: () => api.createDeck({ name, language }),
    onSuccess: async (deck) => {
      await queryClient.invalidateQueries({ queryKey: ['decks'] })
      navigate(`/decks/${deck.id}`)
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    create.mutate()
  }

  return (
    <section>
      <h2>New deck</h2>
      <form className="inline-form" onSubmit={submit}>
        <label className="grow">
          Name
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required />
        </label>
        <label>
          Language
          <select value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
            {Object.entries(LANGUAGE_NAMES).map(([code, label]) => (
              <option key={code} value={code}>{label}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="primary" disabled={create.isPending}>Create deck</button>
      </form>
      <ErrorMessage error={create.error} />
    </section>
  )
}
