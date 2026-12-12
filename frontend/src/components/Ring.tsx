const RADIUS = 17
const LENGTH = 2 * Math.PI * RADIUS

export function Ring({ value, total }: { value: number; total: number }) {
  const share = total === 0 ? 0 : value / total
  return (
    <svg className="ring" width="42" height="42" viewBox="0 0 42 42" aria-hidden="true">
      <circle cx="21" cy="21" r={RADIUS} />
      {share > 0 && (
        <circle
          className="ring-value"
          cx="21"
          cy="21"
          r={RADIUS}
          strokeDasharray={`${share * LENGTH} ${LENGTH}`}
          transform="rotate(-90 21 21)"
        />
      )}
    </svg>
  )
}
