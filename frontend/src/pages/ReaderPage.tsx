import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorMessage } from '../components/ErrorMessage'
import { FeatureArt } from '../components/FeatureArt'
import { SaveOnTapSwitch } from '../components/SaveOnTapSwitch'
import { READER } from '../features'
import { useLanguages, useReaderWords, useStories } from '../queries'
import { savedLanguage, saveLanguage } from '../reader/settings'
import { wordKey, type Story } from '../reader/stories'
import { LANGUAGE_NAMES, LANGUAGES, type Language, type ReaderWord } from '../types'

export function ReaderPage() {
  const languages = useLanguages()
  const [chosen, setChosen] = useState(savedLanguage)
  const language = chosen ?? languages.data?.[0]?.language ?? (languages.isPending ? undefined : 'EN')

  return (
    <>
      <header className="hero reader">
        <div>
          <h1>{READER.name}</h1>
          <p>{READER.tagline}</p>
        </div>
        <FeatureArt feature="reader" />
      </header>
      <fieldset className="language-picker">
        <legend>Which language do you want to read?</legend>
        {LANGUAGES.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name="reader-language"
              checked={language === option}
              onChange={() => {
                setChosen(option)
                saveLanguage(option)
              }}
            />
            <span>{LANGUAGE_NAMES[option]}</span>
          </label>
        ))}
      </fieldset>
      {language && <Library key={language} language={language} />}
      <section className="panel">
        <h2>Options</h2>
        <SaveOnTapSwitch />
      </section>
    </>
  )
}

function Library({ language }: { language: Language }) {
  const stories = useStories(language)
  const saved = useReaderWords(language)
  const learning = saved.data?.words.filter(({ status }) => status === 'LEARNING').length ?? 0

  return (
    <>
      <section>
        <h2>Stories</h2>
        <p className="muted">From easiest to hardest. Tap a word you don’t know to see what it means there.</p>
        <ErrorMessage error={stories.error} onRetry={() => stories.refetch()} />
        <ul className="tiles">
          {stories.data?.map((story) => (
            <li key={story.id}>
              <Link to={`/reader/stories/${language.toLowerCase()}/${story.id}`} className="tile">
                <span className="level-badge" data-level={story.level}>{story.level}</span>
                <span className="tile-text">
                  <strong lang={language.toLowerCase()}>{story.title}</strong>
                  <span className="muted">{saved.data ? describe(story, saved.data.words) : `${story.words.size} words`}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel flip-choice">
        <h2>My words</h2>
        <p className="muted">
          {learning === 0
            ? 'Words you save while reading are kept here, with the sentence you found them in.'
            : `You’re learning ${learning === 1 ? '1 word' : `${learning.toLocaleString()} words`} in ${LANGUAGE_NAMES[language]}.`}
        </p>
        <ErrorMessage error={saved.error} onRetry={() => saved.refetch()} />
        <Link to={`/reader/words/${language.toLowerCase()}`} className="button primary">See my words</Link>
      </section>
    </>
  )
}

function describe(story: Story, saved: ReaderWord[]) {
  const known = saved.filter((word) => word.status === 'KNOWN' && story.words.has(wordKey(word))).length
  const total = `${story.words.size} different words`
  return known === 0 ? total : `${total}, you know ${Math.floor((known / story.words.size) * 100)}%`
}
