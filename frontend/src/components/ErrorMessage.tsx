export function ErrorMessage({ error, onRetry }: { error: Error | null; onRetry?: () => void }) {
  if (!error) return null
  return (
    <p className="error" role="alert">
      {error.message}
      {onRetry && <button type="button" className="quiet" onClick={onRetry}>Try again</button>}
    </p>
  )
}
