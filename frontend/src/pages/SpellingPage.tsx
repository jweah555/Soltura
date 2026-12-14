import { ArrowLeft } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { PracticeDecks } from '../components/PracticeDecks'

const TEXTS = {
  word: { title: 'Spell one word', description: 'Listen to a word, then write it.' },
  phrase: { title: 'Write a phrase', description: 'Listen to a phrase, then write all of it.' },
}

export function SpellingPage() {
  const { spelling } = useParams()
  if (spelling !== 'word' && spelling !== 'phrase') return <Navigate to="/blanks" replace />
  const { title, description } = TEXTS[spelling]

  return (
    <>
      <Link to="/blanks" className="back"><ArrowLeft aria-hidden size={18} />Fill in the blank</Link>
      <h1>{title}</h1>
      <p className="muted">{description}</p>
      <PracticeDecks practice={spelling} />
    </>
  )
}
