import { Link } from 'react-router'
import { FeatureArt } from '../components/FeatureArt'
import { Flag } from '../components/Flag'
import { GRAMMAR } from '../features'
import { GRAMMAR_LESSONS } from '../grammar'
import { LANGUAGE_NAMES, LANGUAGES } from '../types'

export function GrammarPage() {
  const groups = LANGUAGES.map((language) => ({
    language,
    lessons: GRAMMAR_LESSONS.filter((lesson) => lesson.language === language),
  })).filter((group) => group.lessons.length > 0)

  return (
    <>
      <header className="hero grammar">
        <div>
          <h1>{GRAMMAR.name}</h1>
          <p>{GRAMMAR.tagline}</p>
        </div>
        <FeatureArt feature="grammar" />
      </header>
      {groups.map(({ language, lessons }) => (
        <section key={language}>
          <h2>{LANGUAGE_NAMES[language]}</h2>
          <ul className="tiles">
            {lessons.map((lesson) => (
              <li key={lesson.id}>
                <Link to={`/grammar/${lesson.id}`} className="tile">
                  <Flag language={language} size={40} />
                  <span className="tile-text">
                    <strong>{lesson.title}</strong>
                    <span className="muted">{lesson.summary}</span>
                    <span className="muted">Video, {lesson.length}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="muted">More lessons are on the way.</p>
    </>
  )
}
