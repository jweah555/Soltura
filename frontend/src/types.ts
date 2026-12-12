export type Language = 'EN' | 'ES' | 'FR'
export type Rating = 'AGAIN' | 'HARD' | 'GOOD' | 'EASY'

export interface User {
  id: number
  email: string
  displayName: string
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

export interface Card {
  id: number
  deckId: number
  front: string
  back: string
}

export interface CardInput {
  front: string
  back: string
}

export interface CardPage {
  content: Card[]
  page: { number: number; totalElements: number; totalPages: number }
}

export interface ReviewQueue {
  dueCount: number
  newCount: number
  cards: Card[]
}

export interface ReviewResult {
  cardId: number
  dueAt: string
}

export const LANGUAGE_NAMES: Record<Language, string> = {
  EN: 'English',
  ES: 'Spanish',
  FR: 'French',
}
