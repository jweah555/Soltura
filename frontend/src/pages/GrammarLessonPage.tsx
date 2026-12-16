import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { GRAMMAR_LESSONS } from '../grammar'
import { QUIZ_SIZE, QUIZZES } from '../grammarQuiz'

export function GrammarLessonPage() {
  const { lessonId } = useParams()
  const [failed, setFailed] = useState(false)
  const lesson = GRAMMAR_LESSONS.find(({ id }) => id === lessonId)
  if (!lesson) return <Navigate to="/grammar" replace />

  const quiz = QUIZZES[lesson.id]

  return (
    <>
      <Link to="/grammar" className="back">
        <ArrowLeft aria-hidden size={18} />
        Grammar study
      </Link>
      <header>
        <h1>{lesson.title}</h1>
        <p className="muted">{lesson.summary}</p>
      </header>
      {failed ? (
        <p className="panel" role="alert">The video couldn’t load. Check your internet connection and open the lesson again.</p>
      ) : (
        <video
          className="lesson-video"
          src={lesson.video}
          poster={lesson.poster}
          aria-label={`${lesson.title} video`}
          controls
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
        />
      )}
      {quiz && (
        <section className="panel" lang="es">
          <h2>Quiz</h2>
          <p>{QUIZ_SIZE} preguntas al azar, de {quiz.length}. Cada quiz es diferente.</p>
          <Link to={`/grammar/${lesson.id}/quiz`} className="button primary lesson-quiz">Empezar el quiz</Link>
        </section>
      )}
      {lesson.points.map((point) => (
        <section key={point.title} className="panel">
          <h2>{point.title}</h2>
          <p>{point.rule}</p>
          <ul className="lesson-examples">
            {point.examples.map((example) => (
              <li key={example.text}>
                <strong lang={lesson.language.toLowerCase()}>{example.text}</strong>
                <span className="muted">{example.meaning}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
