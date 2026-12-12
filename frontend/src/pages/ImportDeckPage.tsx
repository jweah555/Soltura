import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { CardImporter } from '../components/CardImporter'
import { LanguagePicker } from '../components/LanguagePicker'
import { useLanguages } from '../queries'
import type { Deck, Language } from '../types'

const MAX_NAME_LENGTH = 100

export function ImportDeckPage() {
  const languages = useLanguages()
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [chosen, setChosen] = useState<Language | null>(null)
  const [created, setCreated] = useState<Deck | null>(null)
  const language = chosen ?? languages.data?.[0]?.language ?? 'ES'

  function describe(fileName: string) {
    const title = fileName.normalize('NFC').replace(/\.[^.]+$/, '')
    setName(title.slice(0, MAX_NAME_LENGTH))
    setChosen(guessLanguage(title))
    setCreated(null)
  }

  async function openDeck() {
    if (created) return created.id
    const deck = await api.createDeck({ name, language })
    setCreated(deck)
    void queryClient.invalidateQueries({ queryKey: ['decks'] })
    return deck.id
  }

  return (
    <>
      <Link to="/cards/decks" className="back"><ArrowLeft aria-hidden size={18} />Decks</Link>
      <h1>Import a deck</h1>
      <CardImporter language={language} openDeck={openDeck} blocked={!name.trim()} onFile={describe}>
        <section className="panel">
          <h2>New deck</h2>
          <fieldset className="new-deck" disabled={created !== null}>
            <label>
              Name
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={MAX_NAME_LENGTH} required />
            </label>
            <LanguagePicker value={language} onChange={setChosen} />
          </fieldset>
        </section>
      </CardImporter>
    </>
  )
}

function guessLanguage(title: string): Language | null {
  if (/french|fran[cç]ais/i.test(title)) return 'FR'
  if (/spanish|espa[nñ]ol/i.test(title)) return 'ES'
  if (/english/i.test(title)) return 'EN'
  return null
}
