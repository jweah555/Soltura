import { useQuery, useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import {
  check,
  levelRound,
  loadRandomRound,
  missedBlanks,
  recordResult,
  ROUND_SIZE,
  savedMode,
  savedPlace,
  savePlace,
  shuffled,
  type Blank,
  type Result,
} from '../blanks'
import { AudioButton } from '../components/AudioButton'
import { ErrorMessage } from '../components/ErrorMessage'
import { SENTENCE_LEVELS, type SentenceLevel } from '../levels'
import { blankLevelsQuery, useDecks } from '../queries'
import { playCorrect, playRoundDone } from '../sounds'

const RESULT_TEXT: Record<Result, string> = {
  right: 'Correct',
  accent: 'Correct, but check the accents',
  wrong: 'Not quite',
}

interface RoundData {
  blanks: Blank[]
  /** Only when going through a level: how many sentences were done before this round, and how many there are. */
  start?: number
  total?: number
}

/** Missed words, random sentences from a deck, or the next sentences of one level. */
export function BlanksRoundPage() {
  const params = useParams()
  const deckId = params.deckId === undefined ? undefined : Number(params.deckId)
  const level = SENTENCE_LEVELS.find((name) => name.toLowerCase() === params.order)
  const queryClient = useQueryClient()
  const [round, setRound] = useState(0)
  const decks = useDecks()
  const deck = decks.data?.find(({ id }) => id === deckId)

  async function load(): Promise<RoundData> {
    if (!deck) return { blanks: shuffled(missedBlanks()).slice(0, ROUND_SIZE) }
    if (!level) return { blanks: await loadRandomRound(deck) }
    const levels = await queryClient.fetchQuery(blankLevelsQuery(deck))
    const total = levels[level].length
    const place = savedPlace(deck.id, level)
    const start = place < total ? place : 0
    return { blanks: levelRound(levels, level, start), start, total }
  }

  const practice = useQuery({
    queryKey: ['blanks-round', deckId ?? 'missed', level ?? 'random', round],
    queryFn: load,
    enabled: deckId === undefined || deck !== undefined,
    // Keeps the same sentences for the whole round, even if the app refreshes its data.
    staleTime: 'static',
    gcTime: 0,
  })
  const back = deckId === undefined ? '/blanks' : `/blanks/${deckId}`

  if (params.order !== undefined && !level && params.order !== 'random') return <Navigate to={back} replace />

  if (practice.data?.blanks.length) {
    return (
      <Round
        key={round}
        {...practice.data}
        back={back}
        deckId={deckId}
        level={level}
        onAgain={() => setRound(round + 1)}
      />
    )
  }

  const error = practice.error ?? (deckId === undefined ? null : decks.error)
  const nothing = practice.data || (deckId !== undefined && decks.data && !deck)
  return (
    <main className="review">
      <header><StopLink to={back} /></header>
      {error ? (
        <div className="review-message">
          <ErrorMessage error={error} onRetry={() => (practice.error ? practice.refetch() : decks.refetch())} />
        </div>
      ) : nothing ? (
        <div className="review-message">
          <h1>{deckId === undefined ? 'No missed words' : 'No sentences here'}</h1>
          <p className="muted">
            {deckId === undefined
              ? 'You have answered all of them correctly.'
              : 'Choose another level, or a deck that has sentences on its cards.'}
          </p>
          <Link to="/blanks" className="button primary">Choose a deck</Link>
        </div>
      ) : (
        <p className="review-loading">Loading sentences…</p>
      )}
    </main>
  )
}

function StopLink({ to }: { to: string }) {
  return (
    <Link to={to} className="round" aria-label="Stop practicing">
      <X aria-hidden size={22} />
    </Link>
  )
}

interface Turn {
  blank: Blank
  /** A missed word comes back once at the end of the round. It still counts as missed. */
  secondTry: boolean
}

interface RoundProps extends RoundData {
  back: string
  deckId?: number
  level?: SentenceLevel
  onAgain: () => void
}

function Round({ blanks, start = 0, total = 0, back, deckId, level, onAgain }: RoundProps) {
  const missedOnly = deckId === undefined
  const [mode] = useState(savedMode)
  const [turns, setTurns] = useState<Turn[]>(() => blanks.map((blank) => ({ blank, secondTry: false })))
  const [results, setResults] = useState<Result[]>([])
  const [given, setGiven] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  // The current sentence already has a result while its answer is showing.
  const index = given === null ? results.length : results.length - 1
  const turn = turns[index] as Turn | undefined
  const blank = turn?.blank
  const result = given === null ? undefined : results[index]

  function answer(text: string) {
    if (!turn || given !== null) return
    const next = check(text, turn.blank.answer)
    if (next !== 'wrong') playCorrect()
    if (!turn.secondTry) {
      recordResult(turn.blank, next)
      if (level && deckId !== undefined) savePlace(deckId, level, start + results.length + 1)
      if (next === 'wrong') {
        const again = { ...turn.blank, options: shuffled(turn.blank.options) }
        setTurns([...turns, { blank: again, secondTry: true }])
      }
    }
    setResults([...results, next])
    setGiven(text)
  }

  function goOn() {
    if (results.length === turns.length) playRoundDone()
    setGiven(null)
    setTyped('')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (typed.trim()) answer(typed)
  }

  useEffect(() => {
    if (mode !== 'choose' || given !== null || !blank) return
    const { options } = blank
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const option = options[Number(event.key) - 1]
      if (option) answer(option)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  if (!turn || !blank) {
    const wrong = turns.flatMap(({ blank, secondTry }, position) =>
      secondTry ? [{ ...blank, fixed: results[position] !== 'wrong' }] : [],
    )
    const levelDone = level !== undefined && start + blanks.length >= total
    const canGoOn = missedOnly ? missedBlanks().length > 0 : !levelDone
    const next = missedOnly ? 'Practice missed words again' : level ? `Next ${level} sentences` : 'Ten more sentences'
    return (
      <main className="review">
        <header><StopLink to={back} /></header>
        <div className="review-message">
          <h1>{blanks.length - wrong.length} of {blanks.length} right the first time</h1>
          {level && (
            <p className="muted">
              {levelDone
                ? `That was the last ${level} sentence in this deck.`
                : `${(start + blanks.length).toLocaleString()} of ${total.toLocaleString()} ${level} sentences done`}
            </p>
          )}
          {wrong.length > 0 && (
            <>
              <p className="muted">Saved to your missed words:</p>
              <ul className="blanks-missed">
                {wrong.map(({ cardId, answer, hint, language, fixed }) => (
                  <li key={cardId}>
                    <strong lang={language.toLowerCase()}>{answer}</strong> <span className="muted">{hint}</span>
                    {fixed && <small className="muted">Right on the second try</small>}
                  </li>
                ))}
              </ul>
            </>
          )}
          {canGoOn && <button type="button" className="primary" autoFocus onClick={onAgain}>{next}</button>}
          <Link to={back} className={canGoOn ? 'button' : 'button primary'}>
            {levelDone ? 'Choose another level' : 'Done'}
          </Link>
        </div>
      </main>
    )
  }

  const language = blank.language.toLowerCase()
  return (
    <main className="review">
      <header>
        <StopLink to={back} />
        <progress aria-label="Progress through the round" value={results.length} max={turns.length} />
        <span>{turn.secondTry ? 'Second try' : `${index + 1} of ${blanks.length}`}</span>
      </header>
      <article className="flashcard">
        <p className="blank-sentence" lang={language}>
          {blank.before}
          <span className="blank" data-result={result}>
            {result ? blank.answer : <span className="visually-hidden">blank</span>}
          </span>
          {blank.after}
        </p>
        <p className="answer" lang={language === 'en' ? undefined : 'en'}>{blank.hint}</p>
        <div className="blank-result" role="status">
          {result && <strong data-result={result}>{given ? RESULT_TEXT[result] : 'Here’s the answer'}</strong>}
          {result === 'wrong' && !turn.secondTry && (
            <span className="muted">You’ll get one more try at the end of this round.</span>
          )}
          {result && result !== 'right' && given && (
            <span className="muted">You answered <span lang={language}>{given}</span></span>
          )}
        </div>
        {result && blank.audioId && <AudioButton key={blank.audioId} audioId={blank.audioId} />}
      </article>
      {result ? (
        <button key={index} type="button" className="reveal" autoFocus onClick={goOn}>
          {results.length === turns.length ? 'See results' : 'Next sentence'}
        </button>
      ) : mode === 'choose' ? (
        <div className="blank-options">
          {blank.options.map((option, position) => (
            <button key={option} type="button" className="rating" lang={language} onClick={() => answer(option)}>
              <span>{option} <kbd aria-hidden>{position + 1}</kbd></span>
            </button>
          ))}
        </div>
      ) : (
        <form className="blank-form" onSubmit={submit}>
          <input
            key={blank.cardId}
            aria-label="Missing word"
            placeholder="Type the missing word"
            lang={language}
            autoFocus
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
          <button type="button" className="rating" onClick={() => answer('')}>Show answer</button>
          <button type="submit" className="reveal" disabled={!typed.trim()}>Check</button>
        </form>
      )}
    </main>
  )
}
