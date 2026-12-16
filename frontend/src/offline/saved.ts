import type { Card, CardPage, OfflineCard, Progress, QueuedCard, Rating, ReviewQueue, ReviewResult } from '../types'
import { schedule, type CardState } from './schedule'
import {
  loadCards,
  loadCheckout,
  loadPending,
  loadSnapshot,
  localDay,
  locked,
  savePending,
  type PendingReview,
  type Snapshot,
} from './store'

const LEARN_AHEAD_MS = 20 * 60 * 1000
const PAGE_SIZE = 50
const WEEK_DAYS = 7
const RATINGS: Rating[] = ['AGAIN', 'HARD', 'GOOD', 'EASY']

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const toCard = ({ id, front, back }: OfflineCard, deckId: number): Card => ({ id, deckId, front, back })

function dayBefore(day: string, days: number) {
  const date = new Date(`${day}T12:00:00`)
  date.setDate(date.getDate() - days)
  return localDay(date.getTime())
}

function isDue(state: CardState, now: number) {
  return Date.parse(state.dueAt) <= (state.state === 'REVIEW' ? now : now + LEARN_AHEAD_MS)
}

async function currentStates(deckId: number, pending: PendingReview[]) {
  const cards = (await loadCards(deckId)) ?? []
  const changed = new Map(pending.map((review) => [review.cardId, review.after]))
  return cards.map((card) => ({ card, state: changed.get(card.id) ?? card.progress }))
}

function newCardsLeft(snapshot: Snapshot, pending: PendingReview[], deckId: number) {
  const today = localDay()
  const started = pending.filter(
    (review) => review.deckId === deckId && !review.before && localDay(Date.parse(review.reviewedAt)) === today,
  )
  const saved = snapshot.progress.decks.find((deck) => deck.deckId === deckId)
  // Snapshots saved before the limit was per deck have no count for the deck.
  const allowed = (snapshot.day === today ? saved?.newCardsLeftToday : undefined) ?? snapshot.user.newCardsPerDay
  return Math.max(0, allowed - started.length)
}

export const savedDecks = async () => (await loadSnapshot())?.decks
export const savedLanguages = async () => (await loadSnapshot())?.languages
export const savedUser = async () => (await loadSnapshot())?.user

export async function savedCards(deckId: number, page: number, search: string): Promise<CardPage | undefined> {
  const cards = await loadCards(deckId)
  if (!cards) return undefined
  const wanted = plain(search.trim())
  const found = cards.filter(({ front, back }) => !wanted || plain(front).includes(wanted) || plain(back).includes(wanted))
  return toPage(found.toReversed(), deckId, page, PAGE_SIZE)
}

export async function savedCardsInOrder(deckId: number, page: number, size: number) {
  const cards = await loadCards(deckId)
  return cards && toPage(cards, deckId, page, size)
}

export async function savedCardSample(deckId: number, size: number): Promise<Card[] | undefined> {
  const cards = await loadCards(deckId)
  if (!cards) return undefined
  const pool = [...cards]
  const count = Math.min(size, pool.length)
  for (let i = 0; i < count; i++) {
    const pick = i + Math.floor(Math.random() * (pool.length - i))
    ;[pool[i], pool[pick]] = [pool[pick], pool[i]]
  }
  return pool.slice(0, count).map((card) => toCard(card, deckId))
}

function toPage(cards: OfflineCard[], deckId: number, number: number, size: number): CardPage {
  return {
    content: cards.slice(number * size, (number + 1) * size).map((card) => toCard(card, deckId)),
    page: { number, totalElements: cards.length, totalPages: Math.ceil(cards.length / size) },
  }
}

export async function savedProgress(): Promise<Progress | undefined> {
  const [snapshot, pending] = await Promise.all([loadSnapshot(), loadPending()])
  if (!snapshot) return undefined
  const now = Date.now()
  const today = localDay(now)
  const reviews = new Map(snapshot.progress.week.map((day) => [day.date, day.reviews]))
  const lastStreakDay = reviews.get(snapshot.day) ? snapshot.day : dayBefore(snapshot.day, 1)
  const firstStreakDay = dayBefore(lastStreakDay, snapshot.progress.streakDays - 1)
  for (const { reviewedAt } of pending) {
    const day = localDay(Date.parse(reviewedAt))
    reviews.set(day, (reviews.get(day) ?? 0) + 1)
  }
  const studied = (day: string) =>
    Boolean(reviews.get(day)) ||
    (snapshot.progress.streakDays > 0 && day >= firstStreakDay && day <= lastStreakDay)
  let streakDays = 0
  for (let day = studied(today) ? today : dayBefore(today, 1); studied(day); day = dayBefore(day, 1)) streakDays++

  const decks = await Promise.all(
    snapshot.decks.map(async ({ id }) => {
      const states = await currentStates(id, pending)
      return {
        deckId: id,
        cardCount: states.length,
        newCount: states.filter(({ state }) => !state).length,
        dueCount: states.filter(({ state }) => state && isDue(state, now)).length,
        newCardsLeftToday: newCardsLeft(snapshot, pending, id),
      }
    }),
  )
  return {
    streakDays,
    week: Array.from({ length: WEEK_DAYS }, (_, index) => {
      const date = dayBefore(today, WEEK_DAYS - 1 - index)
      return { date, reviews: reviews.get(date) ?? 0 }
    }),
    decks: decks.filter(({ cardCount }) => cardCount > 0),
  }
}

export async function offlineQueue(deckId: number, limit: number): Promise<ReviewQueue> {
  const [snapshot, pending] = await Promise.all([loadSnapshot(), loadPending()])
  if (!snapshot) throw new Error('This deck isn’t saved on this device.')
  const now = Date.now()
  const states = await currentStates(deckId, pending)
  const dueTime = (state: CardState | null) => Date.parse(state?.dueAt ?? '')
  const started = states.filter(({ state }) => state).sort((a, b) => dueTime(a.state) - dueTime(b.state))
  const due = started
    .filter(({ state }) => dueTime(state) <= now)
    .sort((a, b) => Number(a.state?.state === 'REVIEW') - Number(b.state?.state === 'REVIEW'))
    .slice(0, limit)
  const unseen = states.filter(({ state }) => !state)
  const newLeft = newCardsLeft(snapshot, pending, deckId)
  let cards = [...due, ...unseen.slice(0, Math.min(limit - due.length, newLeft))]
  if (cards.length === 0) cards = started.filter(({ state }) => state && isDue(state, now)).slice(0, limit)
  return {
    dueCount: started.filter(({ state }) => state && isDue(state, now)).length,
    newCount: Math.min(unseen.length, newLeft),
    cards: cards.map(({ card, state }) => ({
      ...toCard(card, deckId),
      reps: state?.reps ?? 0,
      intervalSeconds: Object.fromEntries(
        RATINGS.map((rating) => [rating, (Date.parse(schedule(state, rating, now).dueAt) - now) / 1000]),
      ) as QueuedCard['intervalSeconds'],
    })),
  }
}

export function rateOffline(card: QueuedCard, rating: Rating, durationMs: number): Promise<ReviewResult> {
  return locked(async () => {
    const [checkout, pending, states] = await Promise.all([loadCheckout(), loadPending(), loadCards(card.deckId)])
    if (!checkout) throw new Error('Offline study has ended on this device.')
    const before =
      pending.findLast((review) => review.cardId === card.id)?.after ??
      states?.find((candidate) => candidate.id === card.id)?.progress ??
      null
    const now = Math.max(Date.now(), Date.parse(pending.at(-1)?.reviewedAt ?? checkout.startedAt))
    const after = schedule(before, rating, now)
    const review: PendingReview = {
      id: (pending.at(-1)?.id ?? 0) + 1,
      cardId: card.id,
      deckId: card.deckId,
      rating,
      durationMs: Math.round(durationMs),
      reviewedAt: after.lastReviewedAt,
      before,
      after,
    }
    await savePending([...pending, review], { ...checkout, usedOffline: checkout.usedOffline || !navigator.onLine })
    return { reviewId: review.id, cardId: card.id, state: after.state, dueAt: after.dueAt }
  })
}

export function undoOffline(reviewId: number): Promise<void> {
  return locked(async () => {
    const [checkout, pending] = await Promise.all([loadCheckout(), loadPending()])
    if (!checkout || pending.at(-1)?.id !== reviewId) throw new Error('This review can’t be undone anymore.')
    await savePending(pending.slice(0, -1), checkout)
  })
}
