const HOUR = 3600
const DAY = 24 * HOUR
const YEAR = 365 * DAY
const MONTH = YEAR / 12

export function formatInterval(seconds: number) {
  if (seconds < HOUR) return `${Math.max(1, Math.round(seconds / 60))} min`
  if (seconds < DAY) return plural(Math.round(seconds / HOUR), 'hour')
  if (seconds < 30 * DAY) return plural(Math.round(seconds / DAY), 'day')
  if (seconds < YEAR) return plural(oneDecimal(seconds / MONTH), 'month')
  return plural(oneDecimal(seconds / YEAR), 'year')
}

function oneDecimal(value: number) {
  return Math.round(value * 10) / 10
}

function plural(count: number, unit: string) {
  return `${count} ${unit}${count === 1 ? '' : 's'}`
}
