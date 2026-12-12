import { useState } from 'react'

interface Props {
  label: string
  question: string
  pending: boolean
  onConfirm: () => void
}

export function ConfirmButton({ label, question, pending, onConfirm }: Props) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return <button type="button" className="quiet" onClick={() => setAsking(true)}>{label}</button>
  }
  return (
    <span className="confirm" role="group" aria-label={question}>
      <span>{question}</span>
      <button type="button" className="danger" disabled={pending} onClick={onConfirm}>{label}</button>
      <button type="button" className="quiet" autoFocus onClick={() => setAsking(false)}>Keep</button>
    </span>
  )
}
