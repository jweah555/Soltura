import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Check, Trash2 } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { api } from '../api'
import { AudioButton } from '../components/AudioButton'
import { ErrorMessage } from '../components/ErrorMessage'
import { useOffline } from '../offline/store'
import { useReaderWords } from '../queries'
import { LANGUAGE_NAMES, LANGUAGES, type Language, type ReaderWord } from '../types'

export function ReaderWordsPage() {
  const params = useParams()
  const language = LANGUAGES.find((code) => code.toLowerCase() === params.language)
  return language ? <Words language={language} /> : <Navigate to="/reader" replace />
}

function Words({ language }: { language: Language }) {
  const saved = useReaderWords(language)
  const { checkout } = useOffline()
  const learning = saved.data?.words.filter(({ status }) => status === 'LEARNING') ?? []
  const known = (saved.data?.words.length ?? 0) - learning.length

  return (
    <>
      <Link to="/reader" className="back"><ArrowLeft aria-hidden size={18} />Reader</Link>
      <h1>My {LANGUAGE_NAMES[language]} words</h1>
      {saved.isPending && <p className="muted" role="status">Loading your words…</p>}
      <ErrorMessage error={saved.error} onRetry={() => saved.refetch()} />
      {saved.data && (
        <>
          <p className="muted">
            {learning.length.toLocaleString()} learning, {known.toLocaleString()} known. A word becomes known when you
            remember it well in practice.
          </p>
          {learning.length === 0 ? (
            <div className="empty">
              <p>No words to learn yet. Open a story and tap the words you don’t know.</p>
              <Link to="/reader" className="button primary">Choose a story</Link>
            </div>
          ) : (
            <>
              {checkout ? (
                <p className="hint">Turn off Study offline in your profile to practice these words.</p>
              ) : (
                <Link to={`/reader/words/${language.toLowerCase()}/practice`} className="button primary reader-practice">
                  Practice my words
                </Link>
              )}
              <section className="panel">
                <h2>Learning</h2>
                <ul className="rows">
                  {learning.map((word) => <WordRow key={word.id} word={word} language={language} />)}
                </ul>
              </section>
            </>
          )}
        </>
      )}
    </>
  )
}

function WordRow({ word, language }: { word: ReaderWord; language: Language }) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['reader-words', language] })
  const know = useMutation({ mutationFn: () => api.markReaderWordKnown(word.id), onSettled: refresh })
  const remove = useMutation({ mutationFn: () => api.removeReaderWord(word.id), onSettled: refresh })
  const pending = know.isPending || remove.isPending
  const code = language.toLowerCase()

  return (
    <li className="card-row">
      <span className="card-front" lang={code}>{word.word}</span>
      <span className="card-back">
        {word.meaning}
        <small className="reader-sentence" lang={code}>{word.sentence}</small>
      </span>
      <span className="actions">
        {word.audioId && <AudioButton key={word.audioId} audioId={word.audioId} inList />}
        <button type="button" className="quiet" aria-label={`I know ${word.word}`} title="I know this" disabled={pending} onClick={() => know.mutate()}>
          <Check aria-hidden size={18} />
        </button>
        <button type="button" className="quiet" aria-label={`Remove ${word.word}`} title="Remove" disabled={pending} onClick={() => remove.mutate()}>
          <Trash2 aria-hidden size={18} />
        </button>
      </span>
      <ErrorMessage error={know.error ?? remove.error} />
    </li>
  )
}
