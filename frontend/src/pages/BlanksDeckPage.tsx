import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { ITEM_NAMES, practicePath, PRACTICES, savedPlace, type Practice } from '../blanks'
import { ErrorMessage } from '../components/ErrorMessage'
import { SENTENCE_LEVELS, type SentenceLevel } from '../levels'
import { blankLevelsQuery, useDecks } from '../queries'
import type { Deck } from '../types'

const DESCRIPTIONS: Record<SentenceLevel, string> = {
  A1: 'First words',
  A2: 'Everyday basics',
  B1: 'Wider vocabulary',
  B2: 'Less common words',
  C: 'Very advanced',
}

const BACK_NAMES: Record<Practice, string> = {
  blank: 'Fill in the blank',
  word: 'Spell one word',
  phrase: 'Write a phrase',
}

export function BlanksDeckPage() {
  const params = useParams()
  const deckId = Number(params.deckId)
  const practice = PRACTICES.find((name) => name === (params.spelling ?? 'blank'))
  const decks = useDecks()
  const deck = decks.data?.find(({ id }) => id === deckId)

  if (!practice) return <Navigate to="/blanks" replace />

  return (
    <>
      <Link to={practicePath(practice)} className="back"><ArrowLeft aria-hidden size={18} />{BACK_NAMES[practice]}</Link>
      <h1>{deck?.name ?? (decks.data ? 'Deck not found' : 'Deck')}</h1>
      <ErrorMessage error={decks.error} onRetry={() => decks.refetch()} />
      {deck && (
        <>
          <Levels deck={deck} practice={practice} />
          <section className="panel flip-choice">
            <h2>Random</h2>
            <p className="muted">Ten {ITEM_NAMES[practice].many} from any level, a new mix each time.</p>
            <Link to={`${practicePath(practice)}/${deck.id}/random`} className="button primary">Start random</Link>
          </section>
        </>
      )}
    </>
  )
}

function Levels({ deck, practice }: { deck: Deck; practice: Practice }) {
  const levels = useQuery(blankLevelsQuery(deck))

  return (
    <section>
      <h2>By level</h2>
      <p className="muted">Goes from easiest to hardest. Your place in each level is saved on this device.</p>
      {levels.isPending && <p className="muted" role="status">Sorting this deck’s {ITEM_NAMES[practice].many} by level…</p>}
      {!levels.data && <ErrorMessage error={levels.error} onRetry={() => levels.refetch()} />}
      {levels.data && (
        <>
          <ul className="tiles">
            {SENTENCE_LEVELS.map((level) => (
              <li key={level}>
                <Level deckId={deck.id} practice={practice} level={level} total={levels.data[practice][level].length} />
              </li>
            ))}
          </ul>
          <p className="hint blanks-without">
            Levels are estimates based on how common the words are, using word lists
            from <a href="https://github.com/hermitdave/FrequencyWords">FrequencyWords</a>{' '}
            (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, shortened).
          </p>
        </>
      )}
    </section>
  )
}

interface LevelProps {
  deckId: number
  practice: Practice
  level: SentenceLevel
  total: number
}

function Level({ deckId, practice, level, total }: LevelProps) {
  const { one, many } = ITEM_NAMES[practice]
  const done = Math.min(savedPlace(deckId, practice, level), total)
  const status =
    total === 0
      ? `No ${many} in this deck`
      : done === total
        ? `All ${total.toLocaleString()} done. Start again`
        : done > 0
          ? `${done.toLocaleString()} of ${total.toLocaleString()} done`
          : total === 1 ? `1 ${one}` : `${total.toLocaleString()} ${many}`
  const content = (
    <>
      <span className="level-badge" data-level={level} aria-hidden>{level}</span>
      <span className="tile-text">
        <strong><span className="visually-hidden">{level}: </span>{DESCRIPTIONS[level]}</strong>
        <span className="muted">{status}</span>
      </span>
    </>
  )
  return total === 0 ? (
    <div className="tile level-empty">{content}</div>
  ) : (
    <Link to={`${practicePath(practice)}/${deckId}/${level.toLowerCase()}`} className="tile">{content}</Link>
  )
}
