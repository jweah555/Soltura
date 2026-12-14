import { Volume2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { missedBlanks, practicePath, savedMode, saveMode, type Mode } from '../blanks'
import { FeatureArt } from '../components/FeatureArt'
import { PracticeDecks } from '../components/PracticeDecks'
import { BLANKS } from '../features'

const MODES: { mode: Mode; label: string; description: string }[] = [
  { mode: 'choose', label: 'Multiple choice', description: 'Pick from four words' },
  { mode: 'type', label: 'Type it', description: 'Write the word yourself' },
]

export function BlanksPage() {
  const [mode, setMode] = useState(savedMode)
  const [missed] = useState(() => missedBlanks().length)

  return (
    <>
      <header className="hero blanks">
        <div>
          <h1>{BLANKS.name}</h1>
          <p>{BLANKS.tagline}</p>
        </div>
        <FeatureArt feature="blanks" />
      </header>
      {missed > 0 && (
        <section className="panel flip-choice">
          <h2>Missed words</h2>
          <p className="muted">
            {missed === 1 ? '1 word' : `${missed} words`} you got wrong. Answer one correctly and it leaves the list.
            The list is saved on this device.
          </p>
          <Link to="/blanks/missed" className="button primary">Practice missed words</Link>
        </section>
      )}
      <section>
        <h2>Spelling</h2>
        <p className="muted">Listen, then write everything you hear.</p>
        <ul className="tiles">
          <li>
            <Link to={practicePath('word')} className="tile">
              <span className="level-badge" aria-hidden><Volume2 size={22} /></span>
              <span className="tile-text">
                <strong>One word</strong>
                <span className="muted">Hear a word and spell it</span>
              </span>
            </Link>
          </li>
          <li>
            <Link to={practicePath('phrase')} className="tile">
              <span className="level-badge" data-level="B1" aria-hidden><Volume2 size={22} /></span>
              <span className="tile-text">
                <strong>Phrase</strong>
                <span className="muted">Hear a phrase and write all of it</span>
              </span>
            </Link>
          </li>
        </ul>
      </section>
      <section>
        <h2>Missing word</h2>
        <p className="muted">Find the word that is missing from a sentence.</p>
        <fieldset className="language-picker blanks-modes">
          <legend>How do you want to answer?</legend>
          {MODES.map((option) => (
            <label key={option.mode}>
              <input
                type="radio"
                name="blanks-mode"
                checked={mode === option.mode}
                onChange={() => {
                  setMode(option.mode)
                  saveMode(option.mode)
                }}
              />
              <span>
                {option.label}
                <small className="muted">{option.description}</small>
              </span>
            </label>
          ))}
        </fieldset>
      </section>
      <PracticeDecks practice="blank" />
    </>
  )
}
