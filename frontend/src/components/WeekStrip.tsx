import { Flame } from 'lucide-react'
import type { Progress } from '../types'

export function WeekStrip({ progress }: { progress: Progress }) {
  const { streakDays, week } = progress
  const today = week.at(-1)
  return (
    <section className="week">
      <h2>
        <Flame aria-hidden size={22} />
        {streakDays === 0 ? 'Start a streak today' : `${streakDays}-day streak`}
      </h2>
      <p>{today?.reviews ? `${today.reviews} reviewed today` : 'Nothing reviewed yet today'}</p>
      <ol>
        {week.map((day) => (
          <li
            key={day.date}
            data-active={day.reviews > 0}
            aria-current={day === today ? 'date' : undefined}
            aria-label={`${dayName(day.date, 'long')}: ${day.reviews} reviewed`}
          >
            <strong>{day.reviews}</strong>
            <span>{dayName(day.date, 'short')}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function dayName(date: string, weekday: 'long' | 'short') {
  return new Date(`${date}T00:00`).toLocaleDateString([], { weekday })
}
