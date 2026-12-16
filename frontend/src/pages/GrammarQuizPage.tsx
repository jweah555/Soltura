import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { shuffled } from '../blanks'
import { GRAMMAR_LESSONS } from '../grammar'
import { markSeen, pickQuiz, QUIZZES } from '../grammarQuiz'
import { playCorrect, playRoundDone } from '../sounds'

export function GrammarQuizPage() {
  const { lessonId = '' } = useParams()
  const [round, setRound] = useState(0)
  const lesson = GRAMMAR_LESSONS.find(({ id }) => id === lessonId)
  if (!lesson) return <Navigate to="/grammar" replace />
  if (!QUIZZES[lessonId]) return <Navigate to={`/grammar/${lessonId}`} replace />
  return <Quiz key={round} lessonId={lessonId} onAgain={() => setRound(round + 1)} />
}

/** In Spanish, because the lesson is for people who speak it. */
function Quiz({ lessonId, onAgain }: { lessonId: string; onAgain: () => void }) {
  const back = `/grammar/${lessonId}`
  const [questions] = useState(() =>
    pickQuiz(lessonId).map((question) => ({ ...question, options: shuffled([question.answer, ...question.wrong]) })),
  )
  const [answers, setAnswers] = useState<string[]>([])
  const [showing, setShowing] = useState(false)
  // The current question already has an answer while its explanation is showing.
  const index = showing ? answers.length - 1 : answers.length
  const question = index < questions.length ? questions[index] : undefined
  const given = showing ? answers[index] : undefined

  function answer(option: string) {
    if (!question || showing) return
    if (option === question.answer) playCorrect()
    markSeen(lessonId, question)
    setAnswers([...answers, option])
    setShowing(true)
  }

  function goOn() {
    if (answers.length === questions.length) playRoundDone()
    setShowing(false)
  }

  useEffect(() => {
    if (!question || showing) return
    const { options } = question
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
      const option = options[Number(event.key) - 1]
      if (option) answer(option)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const stop = (
    <Link to={back} className="round" aria-label="Salir del quiz">
      <X aria-hidden size={22} />
    </Link>
  )

  if (!question) {
    const missed = questions.filter(({ answer }, position) => answers[position] !== answer)
    return (
      <main className="review" lang="es">
        <header>{stop}</header>
        <div className="review-message">
          <h1>{questions.length - missed.length} de {questions.length} correctas</h1>
          {missed.length > 0 ? (
            <>
              <p className="muted">Para repasar:</p>
              <ul className="quiz-missed">
                {missed.map(({ chapter, prompt, answer, why }) => (
                  <li key={prompt}>
                    <small className="muted">Capítulo {chapter}</small>
                    <span>{prompt}</span>
                    <strong>{answer}</strong>
                    <span className="muted">{why}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="muted">¡Perfecto! Ya conoces estas reglas.</p>
          )}
          {/* Focusing it would scroll past the score when there are answers to go over. */}
          <button type="button" className="primary" autoFocus={missed.length === 0} onClick={onAgain}>Otro quiz</button>
          <Link to={back} className="button">Volver a la lección</Link>
        </div>
      </main>
    )
  }

  const right = given === question.answer
  return (
    <main className="review" lang="es">
      <header>
        {stop}
        <progress aria-label="Progreso del quiz" value={answers.length} max={questions.length} />
        <span>{index + 1} de {questions.length}</span>
      </header>
      <article className="flashcard">
        <p className="muted">Capítulo {question.chapter}</p>
        <h1 className="quiz-prompt">{question.prompt}</h1>
        <div className="blank-result" role="status">
          {showing && (
            <>
              <strong data-result={right ? 'right' : 'wrong'}>{right ? '¡Correcto!' : 'Casi'}</strong>
              {!right && <span>La respuesta es: <strong>{question.answer}</strong></span>}
              {!right && <span className="muted">Tu respuesta: {given}</span>}
              <span className="muted">{question.why}</span>
            </>
          )}
        </div>
      </article>
      {showing ? (
        <button key={index} type="button" className="reveal" autoFocus onClick={goOn}>
          {answers.length === questions.length ? 'Ver resultado' : 'Siguiente'}
        </button>
      ) : (
        <div className="blank-options quiz-options">
          {question.options.map((option, position) => (
            <button key={option} type="button" className="rating" onClick={() => answer(option)}>
              <span>{option} <kbd aria-hidden>{position + 1}</kbd></span>
            </button>
          ))}
        </div>
      )}
    </main>
  )
}
