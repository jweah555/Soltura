import { useRef, useState, type FormEvent } from 'react'
import type { CardInput, Language } from '../types'
import { ErrorMessage } from './ErrorMessage'

interface Props {
  language: Language
  initial?: CardInput
  submitLabel: string
  onSubmit: (input: CardInput) => Promise<unknown>
  onCancel?: () => void
}

export function CardForm({ language, initial, submitLabel, onSubmit, onCancel }: Props) {
  const [front, setFront] = useState(initial?.front ?? '')
  const [back, setBack] = useState(initial?.back ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const frontInput = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await onSubmit({ front, back })
      if (!initial) {
        setFront('')
        setBack('')
        frontInput.current?.focus()
      }
    } catch (cause) {
      setError(cause as Error)
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="card-form" onSubmit={submit}>
      <label>
        Front
        <input
          ref={frontInput}
          value={front}
          onChange={(event) => setFront(event.target.value)}
          lang={language.toLowerCase()}
          maxLength={2000}
          autoComplete="off"
          autoFocus={Boolean(initial)}
          required
        />
      </label>
      <label>
        Back
        <input
          value={back}
          onChange={(event) => setBack(event.target.value)}
          maxLength={2000}
          autoComplete="off"
          required
        />
      </label>
      <div className="form-actions">
        <button type="submit" className="primary" disabled={pending}>{submitLabel}</button>
        {onCancel && <button type="button" className="quiet" onClick={onCancel}>Cancel</button>}
      </div>
      <ErrorMessage error={error} />
    </form>
  )
}
