import type { Rating } from '../types'

export interface CardState {
  state: 'LEARNING' | 'REVIEW' | 'RELEARNING'
  step: number | null
  stability: number
  difficulty: number
  dueAt: string
  lastReviewedAt: string
  reps: number
}

const W = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483,
  0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
]
const DECAY = -W[20]
const FACTOR = 0.9 ** (1 / DECAY) - 1
const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const MAX_INTERVAL_DAYS = 36500
const LEARNING_STEPS = [MINUTE, 10 * MINUTE]
const RELEARNING_STEPS = [10 * MINUTE]
const GRADES: Record<Rating, number> = { AGAIN: 1, HARD: 2, GOOD: 3, EASY: 4 }

const clampStability = (value: number) => Math.max(value, 0.001)
const clampDifficulty = (value: number) => Math.min(Math.max(value, 1), 10)
const initialDifficulty = (grade: number) => clampDifficulty(W[4] - Math.exp(W[5] * (grade - 1)) + 1)

function shortTermStability(stability: number, grade: number) {
  const increase = Math.exp(W[17] * (grade - 3 + W[18])) * stability ** -W[19]
  return clampStability(stability * (grade >= 3 ? Math.max(increase, 1) : increase))
}

function longTermStability({ stability, difficulty }: CardState, elapsedDays: number, grade: number) {
  const recall = (1 + (FACTOR * Math.max(elapsedDays, 0)) / stability) ** DECAY
  if (grade === 1) {
    const longTerm = W[11] * difficulty ** -W[12] * ((stability + 1) ** W[13] - 1) * Math.exp((1 - recall) * W[14])
    return clampStability(Math.min(longTerm, stability / Math.exp(W[17] * W[18])))
  }
  const growth =
    Math.exp(W[8]) *
    (11 - difficulty) *
    stability ** -W[9] *
    (Math.exp((1 - recall) * W[10]) - 1) *
    (grade === 2 ? W[15] : 1) *
    (grade === 4 ? W[16] : 1)
  return clampStability(stability * (1 + growth))
}

function nextDifficulty(difficulty: number, grade: number) {
  const damped = difficulty + ((10 - difficulty) * -(W[6] * (grade - 3))) / 9
  return clampDifficulty(W[7] * initialDifficulty(4) + (1 - W[7]) * damped)
}

function hardDelay(steps: number[], step: number) {
  if (step > 0) return steps[step]
  return steps.length === 1 ? steps[0] * 1.5 : (steps[0] + steps[1]) / 2
}

export function schedule(current: CardState | null, rating: Rating, now: number): CardState {
  const grade = GRADES[rating]
  const before = current?.state ?? 'LEARNING'
  const elapsedDays = current ? Math.trunc((now - Date.parse(current.lastReviewedAt)) / DAY) : 0
  let stability = clampStability(W[grade - 1])
  let difficulty = initialDifficulty(grade)
  if (current) {
    stability =
      elapsedDays < 1 ? shortTermStability(current.stability, grade) : longTermStability(current, elapsedDays, grade)
    difficulty = nextDifficulty(current.difficulty, grade)
  }

  let state = before
  let step = current ? current.step : 0
  let delay: number | null = null
  if (before === 'REVIEW') {
    if (rating === 'AGAIN') {
      state = 'RELEARNING'
      step = 0
      delay = RELEARNING_STEPS[0]
    }
  } else {
    const steps = before === 'LEARNING' ? LEARNING_STEPS : RELEARNING_STEPS
    const position = step ?? 0
    if (rating === 'AGAIN') {
      step = 0
      delay = steps[0]
    } else if (rating === 'HARD' && position < steps.length) {
      delay = hardDelay(steps, position)
    } else if (rating === 'GOOD' && position + 1 < steps.length) {
      step = position + 1
      delay = steps[step]
    }
  }
  if (delay === null) {
    state = 'REVIEW'
    step = null
    delay = Math.min(Math.max(Math.round(stability), 1), MAX_INTERVAL_DAYS) * DAY
  }

  return {
    state,
    step,
    stability,
    difficulty,
    dueAt: new Date(now + delay).toISOString(),
    lastReviewedAt: new Date(now).toISOString(),
    reps: (current?.reps ?? 0) + 1,
  }
}
