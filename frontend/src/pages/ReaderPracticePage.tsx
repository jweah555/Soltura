import { Navigate, useParams } from 'react-router'
import { ErrorMessage } from '../components/ErrorMessage'
import { useReaderWords } from '../queries'
import { LANGUAGES, type Language } from '../types'
import { ReviewSession } from './ReviewPage'

export function ReaderPracticePage() {
  const params = useParams()
  const language = LANGUAGES.find((code) => code.toLowerCase() === params.language)
  return language ? <Practice language={language} /> : <Navigate to="/reader" replace />
}

function Practice({ language }: { language: Language }) {
  const saved = useReaderWords(language)
  const back = `/reader/words/${language.toLowerCase()}`
  if (saved.data?.deckId) {
    return <ReviewSession deckId={saved.data.deckId} language={language} back={back} backLabel="Back to my words" />
  }
  if (saved.data) return <Navigate to={back} replace />
  return (
    <main className="review">
      {saved.error ? (
        <div className="review-message"><ErrorMessage error={saved.error} onRetry={() => saved.refetch()} /></div>
      ) : (
        <p className="review-loading">Loading words…</p>
      )}
    </main>
  )
}
