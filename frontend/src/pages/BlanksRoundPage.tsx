import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import {
  check,
  ITEM_NAMES,
  levelRound,
  loadRandomRound,
  missedBlanks,
  practicePath,
  PRACTICES,
  recordResult,
  ROUND_SIZE,
  savedMode,
  savedPlace,
  savePlace,
  shuffled,
  type Blank,
  type Practice,
  type Result,
} from '../blanks'
import { AudioButton } from '../components/AudioButton'
import { ErrorMessage } from '../components/ErrorMessage'
import { SENTENCE_LEVELS, type SentenceLevel } from '../levels'
import { audioQuery, blankLevelsQuery, useDecks } from '../queries'
import { playCorrect, playRoundDone, useSounds } from '../sounds'

/** Lets the sound for a correct answer finish before the recording starts, in milliseconds. */
const CORRECT_SOUND_LENGTH = 600

const RESULT_TEXT: Record<Result, string> = {
  right: 'Correct',
  accent: 'Correct, but check the accents',
  wrong: 'Not quite',
}

interface RoundData {
  blanks: Blank[]
  /** Only when going through a level: how many were done before this round, and how many there are. */
  start?: number
  total?: number
}

/** Missed words, a random mix from a deck, or the next part of one level. */
export function BlanksRoundPage() {
  const params = useParams()
  const deckId = params.deckId === undefined ? undefined : Number(params.deckId)
  const practice = PRACTICES.find((name) => name === (params.spelling ?? 'blank'))
  const level = SENTENCE_LEVELS.find((name) => name.toLowerCase() === params.order)
  const queryClient = useQueryClient()
  const [round, setRound] = useState(0)
  const decks = useDecks()
  const deck = decks.data?.find(({ id }) => id === deckId)

  async function load(): Promise<RoundData> {
    if (!deck) return { blanks: shuffled(missedBlanks()).slice(0, ROUND_SIZE) }
    if (!practice) return { blanks: [] }
    if (!level) return { blanks: await loadRandomRound(deck, practice) }
    const levels = (await queryClient.fetchQuery(blankLevelsQuery(deck)))[practice]
    const total = levels[level].length
    const place = savedPlace(deck.id, practice, level)
    const start = place < total ? place : 0
    return { blanks: levelRound(levels, level, start), start, total }
  }

  const loaded = useQuery({
    queryKey: ['blanks-round', deckId ?? 'missed', practice, level ?? 'random', round],
    queryFn: load,
    enabled: deckId === undefined || deck !== undefined,
    // Keeps the same sentences for the whole round, even if the app refreshes its data.
    staleTime: 'static',
    gcTime: 0,
  })
  if (!practice) return <Navigate to="/blanks" replace />
  const back = deckId === undefined ? '/blanks' : `${practicePath(practice)}/${deckId}`
  const { many } = ITEM_NAMES[practice]

  if (params.order !== undefined && !level && params.order !== 'random') return <Navigate to={back} replace />

  if (loaded.data?.blanks.length) {
    return (
      <Round
        key={round}
        {...loaded.data}
        back={back}
        deckId={deckId}
        practice={practice}
        level={level}
        onAgain={() => setRound(round + 1)}
      />
    )
  }

  const error = loaded.error ?? (deckId === undefined ? null : decks.error)
  const nothing = loaded.data || (deckId !== undefined && decks.data && !deck)
  return (
    <main className="review">
      <header><StopLink to={back} /></header>
      {error ? (
        <div className="review-message">
          <ErrorMessage error={error} onRetry={() => (loaded.error ? loaded.refetch() : decks.refetch())} />
        </div>
      ) : nothing ? (
        <div className="review-message">
          <h1>{deckId === undefined ? 'No missed words' : `No ${many} here`}</h1>
          <p className="muted">
            {deckId === undefined
              ? 'You have answered all of them correctly.'
              : `Choose another level, or a deck that has ${many} on its cards.`}
          </p>
          <Link to={practicePath(practice)} className="button primary">Choose a deck</Link>
        </div>
      ) : (
        <p className="review-loading">Loading {deckId === undefined ? 'missed words' : many}…</p>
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
  practice: Practice
  level?: SentenceLevel
  onAgain: () => void
}

function Round({ blanks, start = 0, total = 0, back, deckId, practice, level, onAgain }: RoundProps) {
  const missedOnly = deckId === undefined
  const [mode] = useState(savedMode)
  const sounds = useSounds()
  const [turns, setTurns] = useState<Turn[]>(() => blanks.map((blank) => ({ blank, secondTry: false })))
  const [results, setResults] = useState<Result[]>([])
  const [given, setGiven] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [showMeaning, setShowMeaning] = useState(false)
  const { one, many } = ITEM_NAMES[practice]
  // The current sentence already has a result while its answer is showing.
  const index = given === null ? results.length : results.length - 1
  const turn = turns[index] as Turn | undefined
  const blank = turn?.blank
  const result = given === null ? undefined : results[index]

  // Loads this recording and the next one early, so each plays right away.
  const audioIds = new Set(turns.slice(index, index + 2).flatMap(({ blank }) => blank.audioId ?? []))
  useQueries({ queries: [...audioIds].map(audioQuery) })

  function answer(text: string) {
    if (!turn || given !== null) return
    const next = check(text, turn.blank)
    if (next !== 'wrong') playCorrect()
    if (!turn.secondTry) {
      recordResult(turn.blank, next)
      if (level && deckId !== undefined) savePlace(deckId, practice, level, start + results.length + 1)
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
    setShowMeaning(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (typed.trim()) answer(typed)
  }

  useEffect(() => {
    if (mode !== 'choose' || given !== null || !blank || blank.spelling) return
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
    const next = missedOnly ? 'Practice missed words again' : level ? `Next ${level} ${many}` : `Ten more ${many}`
    return (
      <main className="review">
        <header><StopLink to={back} /></header>
        <div className="review-message">
          <h1>{blanks.length - wrong.length} of {blanks.length} right the first time</h1>
          {level && (
            <p className="muted">
              {levelDone
                ? `That was the last ${level} ${one} in this deck.`
                : `${(start + blanks.length).toLocaleString()} of ${total.toLocaleString()} ${level} ${many} done`}
            </p>
          )}
          {wrong.length > 0 && (
            <>
              <p className="muted">Saved to your missed words:</p>
              <ul className="blanks-missed">
                {wrong.map(({ cardId, answer, hint, language, spelling, fixed }) => (
                  <li key={`${cardId}${spelling}`}>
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

  const { spelling } = blank
  const language = blank.language.toLowerCase()
  const field = {
    lang: language,
    autoFocus: true,
    autoCapitalize: 'none',
    autoComplete: 'off',
    autoCorrect: 'off',
    spellCheck: false,
    value: typed,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setTyped(event.target.value),
  }
  return (
    <main className="review">
      <header>
        <StopLink to={back} />
        <progress aria-label="Progress through the round" value={results.length} max={turns.length} />
        <span>{turn.secondTry ? 'Second try' : `${index + 1} of ${blanks.length}`}</span>
      </header>
      <article className="flashcard">
        {spelling && blank.audioId && <AudioButton key={index} audioId={blank.audioId} large playAfter={0} />}
        {spelling && !result ? (
          <p>Listen and write the {spelling === 'word' ? 'word' : 'whole phrase'}.</p>
        ) : (
          <p className="blank-sentence" lang={language}>
            {blank.before}
            <span className="blank" data-result={result}>
              {result ? blank.answer : <span className="visually-hidden">blank</span>}
            </span>
            {blank.after}
          </p>
        )}
        {spelling && !result && !showMeaning ? (
          <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => setShowMeaning(true)}>
            Show meaning
          </button>
        ) : (
          <p className="answer" lang={language === 'en' ? undefined : 'en'}>{blank.hint}</p>
        )}
        <div className="blank-result" role="status">
          {result && <strong data-result={result}>{given ? RESULT_TEXT[result] : 'Here’s the answer'}</strong>}
          {result === 'wrong' && !turn.secondTry && (
            <span className="muted">You’ll get one more try at the end of this round.</span>
          )}
          {result && result !== 'right' && given && (
            <span className="muted">You answered <span lang={language}>{given}</span></span>
          )}
        </div>
        {!spelling && result && blank.audioId && (
          <AudioButton
            key={blank.audioId}
            audioId={blank.audioId}
            playAfter={sounds && result !== 'wrong' ? CORRECT_SOUND_LENGTH : 0}
          />
        )}
      </article>
      {result ? (
        <button key={index} type="button" className="reveal" autoFocus onClick={goOn}>
          {results.length === turns.length ? 'See results' : `Next ${missedOnly && spelling ? spelling : one}`}
        </button>
      ) : mode === 'choose' && !spelling ? (
        <div className="blank-options">
          {blank.options.map((option, position) => (
            <button key={option} type="button" className="rating" lang={language} onClick={() => answer(option)}>
              <span>{option} <kbd aria-hidden>{position + 1}</kbd></span>
            </button>
          ))}
        </div>
      ) : (
        <form className="blank-form" onSubmit={submit}>
          {spelling === 'phrase' ? (
            <textarea
              key={index}
              {...field}
              aria-label="What you hear"
              placeholder="Type the whole phrase"
              rows={2}
              enterKeyHint="done"
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }}
            />
          ) : (
            <input
              key={index}
              {...field}
              aria-label={spelling ? 'What you hear' : 'Missing word'}
              placeholder={spelling ? 'Type the word you hear' : 'Type the missing word'}
            />
          )}
          <button type="button" className="rating" onClick={() => answer('')}>Show answer</button>
          <button type="submit" className="reveal" disabled={!typed.trim()}>Check</button>
        </form>
      )}
    </main>
  )
}
