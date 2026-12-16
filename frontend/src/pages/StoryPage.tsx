import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Square, Volume2, X } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { api } from '../api'
import { playPart, stop } from '../audio'
import { ErrorMessage } from '../components/ErrorMessage'
import type { SentenceLevel } from '../levels'
import { useReaderWords, useStories } from '../queries'
import { setColors, useColors, useSaveOnTap } from '../reader/settings'
import { translationOf, wordKey, type Piece, type Story, type StoryLine } from '../reader/stories'
import { LANGUAGE_NAMES, LANGUAGES, type Language, type ReaderWord, type ReaderWordInput } from '../types'

export function StoryPage() {
  const params = useParams()
  const language = LANGUAGES.find((code) => code.toLowerCase() === params.language)
  return language ? <StoryLoader language={language} id={params.story} /> : <Navigate to="/reader" replace />
}

function StoryLoader({ language, id }: { language: Language; id?: string }) {
  const stories = useStories(language)
  const story = stories.data?.find((candidate) => candidate.id === id)
  if (stories.data && !story) return <Navigate to="/reader" replace />
  return (
    <>
      <Link to="/reader" className="back"><ArrowLeft aria-hidden size={18} />Reader</Link>
      {stories.isPending && <p className="muted" role="status">Loading the story…</p>}
      <ErrorMessage error={stories.error} onRetry={() => stories.refetch()} />
      {story && <StoryText key={`${language}-${story.id}`} story={story} language={language} />}
    </>
  )
}

/** The spaces where a line can end. French has spaces inside « » and before ! ? ; : where it can't. */
const LINE_BREAK = /((?<!«)\s+(?![!?;:»]))/

/** The voices speak quickly, so the easier stories are played slower. */
const SPEEDS: Partial<Record<SentenceLevel, number>> = { A1: 0.75, A2: 0.8, B1: 0.9 }

interface SpokenPhrase {
  id: string
  start: number
  /** When its sentence ends. */
  end: number
}

const spokenPhrases = ({ phrases, times }: StoryLine, lineId: string): SpokenPhrase[] =>
  times
    ? phrases.map((_, phrase) => ({
        id: `${lineId}-${phrase}`,
        start: times[phrase],
        end: times[times.length - 1],
      }))
    : []

/** Neighboring pieces with the same color, so that the color also covers the spaces between them. */
function colorRuns(pieces: Piece[]) {
  const runs: { color?: number; first: number; pieces: Piece[] }[] = []
  for (const [index, piece] of pieces.entries()) {
    const run = runs.at(-1)
    if (run && !piece.parts && !run.pieces[0].parts && run.color === piece.color) run.pieces.push(piece)
    else runs.push({ color: piece.color, first: index, pieces: [piece] })
  }
  return runs
}

const firstColor = (piece?: Piece) => (piece?.parts?.[0] ?? piece)?.color
const lastColor = (piece?: Piece) => (piece?.parts?.at(-1) ?? piece)?.color

interface MatchProps {
  color?: number
  /** The colors on both sides. The corners are only round where the color changes. */
  before?: number
  after?: number
  children: ReactNode
}

function Match({ color, before, after, children }: MatchProps) {
  if (color === undefined) return children
  return (
    <span
      className="match"
      data-color={color}
      data-from-previous={color === before || undefined}
      data-to-next={color === after || undefined}
    >
      {children}
    </span>
  )
}

/** Plays one sentence or paragraph at a time, and says which phrase is being read. */
function useStorySound(story: Story, language: Language) {
  const [reading, setReading] = useState<{ part: string; phrase: string } | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const latest = useRef<string | null>(null)
  // Loaded early, so that it plays as soon as a button is tapped.
  const sound = useQuery({
    queryKey: ['story-sound', language, story.id],
    queryFn: async () => {
      const response = await fetch(await story.sound!())
      if (!response.ok) throw new Error('Couldn’t load the audio.')
      return response.blob()
    },
    enabled: story.sound !== undefined,
    staleTime: Infinity,
  })

  useEffect(() => stop, [])

  async function listen(part: string, phrases: SpokenPhrase[]) {
    setFailed(null)
    if (latest.current === part) {
      latest.current = null
      setReading(null)
      stop()
      return
    }
    latest.current = part
    setReading({ part, phrase: phrases[0].id })
    const finish = () => {
      if (latest.current !== part) return
      latest.current = null
      setReading(null)
    }
    try {
      const blob = sound.data ?? (await sound.refetch({ throwOnError: true })).data
      // Another part can have been tapped while this one was loading.
      if (!blob || latest.current !== part) return
      const onTime = (time: number) => {
        const phrase = (phrases.findLast(({ start }) => start <= time) ?? phrases[0]).id
        setReading((now) => (now?.part === part && now.phrase === phrase ? now : { part, phrase }))
      }
      const range: [number, number] = [phrases[0].start, phrases[phrases.length - 1].end]
      await playPart(blob, range, SPEEDS[story.level] ?? 1, onTime, finish)
    } catch (cause) {
      const interrupted = cause instanceof DOMException && cause.name === 'AbortError'
      if (!interrupted && latest.current === part) setFailed(part)
      finish()
    }
  }

  return { reading, failed, listen }
}

function StoryText({ story, language }: { story: Story; language: Language }) {
  const queryClient = useQueryClient()
  const saved = useReaderWords(language)
  const saveOnTap = useSaveOnTap()
  const colors = useColors()
  const { reading, failed, listen } = useStorySound(story, language)
  const [openId, setOpenId] = useState<string | null>(null)
  const [open, setOpen] = useState<ReaderWordInput | null>(null)
  const tapped = useRef<HTMLButtonElement>(null)
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['reader-words', language] })
  const learn = useMutation({ mutationFn: (word: ReaderWordInput) => api.learnReaderWord(language, word), onSettled: refresh })
  const know = useMutation({
    mutationFn: (words: ReaderWordInput[]) => api.addKnownReaderWords(language, words),
    onSettled: refresh,
  })
  const knowSaved = useMutation({ mutationFn: (wordId: number) => api.markReaderWordKnown(wordId), onSettled: refresh })

  const spoken = useMemo(
    () =>
      story.paragraphs.map((paragraph, index) => {
        const lines = paragraph.lines.map((line, number) => ({ ...line, audio: spokenPhrases(line, `${index}-${number}`) }))
        return { ...paragraph, lines, audio: lines.flatMap(({ audio }) => audio) }
      }),
    [story],
  )
  const byKey = new Map(saved.data?.words.map((word) => [wordKey(word), word]))
  const unseen = [...story.words].filter(([key]) => !byKey.has(key)).map(([, word]) => word)
  const code = language.toLowerCase()
  const translation = translationOf(language)

  function tap(word: ReaderWordInput, id: string) {
    learn.reset()
    know.reset()
    knowSaved.reset()
    setOpen(word)
    setOpenId(id)
    // Until the saved words have loaded, this word may already be known.
    if (saveOnTap && saved.data && !byKey.has(wordKey(word))) learn.mutate(word)
  }

  function renderPiece({ text, word, parts }: Piece, id: string, before?: number, after?: number) {
    if (!word) {
      return text.split(LINE_BREAK).map((part, index) =>
        index % 2 === 1 ? <span key={`${id}-${index}`} className="space">{part}</span> : part,
      )
    }
    return (
      <button
        key={id}
        type="button"
        className="word"
        data-status={saved.data && (byKey.get(wordKey(word))?.status ?? 'NEW')}
        aria-pressed={openId === id}
        onClick={(event) => {
          tapped.current = event.currentTarget
          tap(word, id)
        }}
      >
        {parts?.map((part, index) => (
          <Match
            key={index}
            color={part.color}
            before={index === 0 ? before : parts[index - 1].color}
            after={index === parts.length - 1 ? after : parts[index + 1].color}
          >
            {part.text}
          </Match>
        )) ?? text}
      </button>
    )
  }

  function close() {
    setOpen(null)
    setOpenId(null)
    tapped.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <article className="story" data-colors={colors || undefined}>
      <h1 lang={code}>{story.title}</h1>
      <ErrorMessage error={saved.error} onRetry={() => saved.refetch()} />
      {spoken.map(({ lines, translation: translated, audio }, paragraph) => {
        const id = `${paragraph}`
        const playing = reading?.part === id
        return (
          <div key={id} className="story-paragraph">
            <p lang={code}>
              {lines.map(({ phrases, audio: lineAudio }, line) => {
                const lineId = `${paragraph}-${line}`
                const active = reading?.part === lineId
                return (
                  <Fragment key={lineId}>
                    {lineAudio.length > 0 && (
                      <button
                        type="button"
                        className="line-audio"
                        lang="en"
                        aria-label={active ? 'Stop' : `Listen to line ${line + 1} of paragraph ${paragraph + 1}`}
                        onClick={() => void listen(lineId, lineAudio)}
                      >
                        {active ? <Square aria-hidden size={14} fill="currentColor" /> : <Volume2 aria-hidden size={18} />}
                      </button>
                    )}
                    {phrases.map((pieces, phrase) => {
                      const phraseId = `${lineId}-${phrase}`
                      const runs = colorRuns(pieces)
                      // A color can go on from one spoken phrase to the next.
                      const previous = lastColor(phrases[phrase - 1]?.at(-1))
                      const last = lastColor(pieces.at(-1))
                      const next = firstColor(phrases[phrase + 1]?.[0])
                      return (
                        <Fragment key={phraseId}>
                          <span className="phrase" data-reading={reading?.phrase === phraseId || undefined}>
                            {runs.map(({ color, first, pieces: run }, position) => {
                              const before = position === 0 ? previous : lastColor(runs[position - 1].pieces.at(-1))
                              const after = position === runs.length - 1 ? next : firstColor(runs[position + 1].pieces[0])
                              return (
                                <Match key={first} color={color} before={before} after={after}>
                                  {run.map((piece, index) => renderPiece(piece, `${phraseId}-${first + index}`, before, after))}
                                </Match>
                              )
                            })}
                          </span>
                          <Match color={last === next ? last : undefined} before={last} after={next}>{' '}</Match>
                        </Fragment>
                      )
                    })}
                  </Fragment>
                )
              })}
            </p>
            {audio.length > 0 && (
              <button
                type="button"
                className="paragraph-audio"
                aria-label={playing ? 'Stop' : `Listen to all of paragraph ${paragraph + 1}`}
                title={playing ? 'Stop' : 'Listen to the whole paragraph'}
                onClick={() => void listen(id, audio)}
              >
                {playing ? <Square aria-hidden size={18} fill="currentColor" /> : <Volume2 aria-hidden size={24} />}
              </button>
            )}
            {failed?.split('-')[0] === id && <p className="muted" role="status">Couldn’t play the audio. Try again.</p>}
            <details>
              <summary>Show in {LANGUAGE_NAMES[translation]}</summary>
              <div className="translation">
                <label className="switch">
                  Colors
                  <input type="checkbox" role="switch" checked={colors} onChange={(event) => setColors(event.target.checked)} />
                </label>
                <p lang={translation.toLowerCase()}>
                  {translated.map(({ text, color }, index) => (
                    <span key={index} className="match" data-color={color}>{text}</span>
                  ))}
                </p>
              </div>
            </details>
          </div>
        )
      })}
      <section className="panel flip-choice">
        <h2>Finished?</h2>
        {saved.data && unseen.length === 0 ? (
          <p className="muted">You’ve saved or marked every word in this story.</p>
        ) : (
          <p className="muted">If you understood the words you didn’t tap, mark them as known and they lose their underline.</p>
        )}
        {saved.data && unseen.length > 0 && (
          <button type="button" className="primary" disabled={know.isPending} onClick={() => know.mutate(unseen)}>
            Mark the other {unseen.length} {unseen.length === 1 ? 'word' : 'words'} as known
          </button>
        )}
        {!open && <ErrorMessage error={know.error} />}
        <Link to={`/reader/words/${code}`} className="button">See my words</Link>
      </section>
      {open && (
        <WordSheet
          word={open}
          saved={byKey.get(wordKey(open))}
          code={code}
          meaningCode={translation.toLowerCase()}
          pending={learn.isPending || know.isPending || knowSaved.isPending}
          error={learn.error ?? know.error ?? knowSaved.error}
          ready={saved.data !== undefined}
          onLearn={() => learn.mutate(open)}
          onKnow={(wordId) => (wordId === undefined ? know.mutate([open]) : knowSaved.mutate(wordId))}
          onClose={close}
        />
      )}
    </article>
  )
}

interface WordSheetProps {
  word: ReaderWordInput
  saved?: ReaderWord
  code: string
  meaningCode: string
  pending: boolean
  ready: boolean
  error: Error | null
  onLearn: () => void
  onKnow: (wordId?: number) => void
  onClose: () => void
}

function WordSheet({ word, saved, code, meaningCode, pending, ready, error, onLearn, onKnow, onClose }: WordSheetProps) {
  const learning = saved?.status === 'LEARNING'
  const known = saved?.status === 'KNOWN'
  return (
    <aside className="word-sheet" aria-label="Meaning">
      <button type="button" className="round" aria-label="Close" onClick={onClose}><X aria-hidden size={20} /></button>
      <div aria-live="polite">
        <strong lang={code}>{word.word}</strong>
        <p lang={meaningCode}>{word.meaning}</p>
        <p className="muted" lang={code}>{saved?.sentence ?? word.sentence}</p>
      </div>
      <div className="word-actions">
        <span className="muted" role="status">
          {pending ? 'Saving…' : learning ? 'Saved to My words' : known ? 'You know this word' : ''}
        </span>
        {!learning && (
          <button type="button" className="primary" disabled={pending || !ready} onClick={onLearn}>
            {known ? 'Learn it again' : 'Save'}
          </button>
        )}
        {!known && <button type="button" disabled={pending || !ready} onClick={() => onKnow(saved?.id)}>I know this</button>}
      </div>
      <ErrorMessage error={error} />
    </aside>
  )
}
