import type { CardState } from './offline/schedule'

export type Language = 'EN' | 'ES' | 'FR'
export type Rating = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY'

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type Level = (typeof LEVELS)[number]

export interface UserLanguage {
  language: Language
  level: Level
}

export interface DeckCounts {
  deckId: number
  cardCount: number
  newCount: number
  dueCount: number
  newCardsLeftToday: number
}

export interface DailyReviews {
  date: string
  reviews: number
}

export interface Progress {
  streakDays: number
  week: DailyReviews[]
  decks: DeckCounts[]
}

export interface User {
  id: number
  email: string
  /** Missing on accounts made before first and last names were asked for separately. */
  firstName?: string | null
  displayName: string
  newCardsPerDay: number
  admin: boolean
}

export interface AuthOptions {
  signupsEnabled: boolean
  passwordResetEnabled: boolean
}

export interface AuthResponse {
  token: string
  user: User
}

export interface Deck {
  id: number
  language: Language
  name: string
}

export interface SuggestedDeck {
  id: number
  language: Language
  name: string
  description: string
  cardCount: number
  deckId: number | null
}

export interface Card {
  id: number
  deckId: number
  front: string
  back: string
  /** The recording of the front. Missing on cards without one and on cards saved for offline use. */
  audioId?: number | null
  /** The recording of the example sentence on the back. */
  sentenceAudioId?: number | null
}

/** What gets saved from a story: a word and what it means in this sentence. */
export interface ReaderWordInput {
  word: string
  meaning: string
  sentence: string
  story: string
}

export interface ReaderWord extends ReaderWordInput {
  id: number
  status: 'LEARNING' | 'KNOWN'
  cardId: number | null
  audioId: number | null
}

export interface ReaderWords {
  /** The deck to practice from. Null until the first word is saved. */
  deckId: number | null
  words: ReaderWord[]
}

export interface OfflineCard {
  id: number
  front: string
  back: string
  progress: CardState | null
}

export interface OfflineCheckout {
  id: string
  deviceName: string
  startedAt: string
}

export interface OfflineReview {
  cardId: number
  rating: Rating
  durationMs: number
  reviewedAt: string
}

export interface CardInput {
  front: string
  back: string
}

export interface ImportResult {
  added: number
  skipped: number
}

export interface CardPage {
  content: Card[]
  page: { number: number; totalElements: number; totalPages: number }
}

export interface QueuedCard extends Card {
  reps: number
  intervalSeconds: Record<Rating, number>
}

export interface ReviewQueue {
  dueCount: number
  newCount: number
  cards: QueuedCard[]
}

export interface ReviewResult {
  reviewId: number
  state: 'LEARNING' | 'REVIEW' | 'RELEARNING'
  cardId: number
  dueAt: string
}

export const LANGUAGE_NAMES: Record<Language, string> = {
  EN: 'English',
  ES: 'Spanish',
  FR: 'French',
}

export const LANGUAGES = Object.keys(LANGUAGE_NAMES) as Language[]
