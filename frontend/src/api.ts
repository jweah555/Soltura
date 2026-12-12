import { getSession, setSession } from './session'
import type {
  AuthResponse,
  Card,
  CardInput,
  CardPage,
  Deck,
  ImportResult,
  Language,
  Level,
  Progress,
  QueuedCard,
  Rating,
  ReviewQueue,
  ReviewResult,
  SuggestedDeck,
  User,
  UserLanguage,
} from './types'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = path.startsWith('/api/auth/') ? undefined : getSession()?.token
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(API_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.")
  }

  if (!response.ok) {
    if (response.status === 401 && token && getSession()?.token === token) setSession(null)
    throw new ApiError(response.status, await errorMessage(response))
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

async function errorMessage(response: Response) {
  const problem = await response.json().catch(() => null)
  if (problem?.errors) {
    return Object.entries(problem.errors)
      .map(([field, message]) => `${field} ${message}`)
      .join('. ')
  }
  return problem?.detail ?? 'Something went wrong. Please try again.'
}

const timeZone = () => encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)

export const api = {
  health: () => request<void>('GET', '/api/health'),

  register: (input: { email: string; password: string; displayName: string }) =>
    request<AuthResponse>('POST', '/api/auth/register', input),
  login: (input: { email: string; password: string }) =>
    request<AuthResponse>('POST', '/api/auth/login', input),

  me: () => request<User>('GET', '/api/users/me'),
  setNewCardsPerDay: (newCardsPerDay: number) => request<User>('PUT', '/api/users/me', { newCardsPerDay }),

  progress: () => request<Progress>('GET', `/api/progress?zone=${timeZone()}`),

  languages: () => request<UserLanguage[]>('GET', '/api/languages'),
  addLanguage: (language: Language, level: Level) =>
    request<UserLanguage>('POST', '/api/languages', { language, level }),
  updateLanguage: (language: Language, level: Level) =>
    request<UserLanguage>('PUT', `/api/languages/${language}`, { level }),
  removeLanguage: (language: Language) => request<void>('DELETE', `/api/languages/${language}`),

  decks: () => request<Deck[]>('GET', '/api/decks'),
  createDeck: (input: { name: string; language: Language }) =>
    request<Deck>('POST', '/api/decks', input),
  renameDeck: (deckId: number, name: string) =>
    request<Deck>('PUT', `/api/decks/${deckId}`, { name }),
  deleteDeck: (deckId: number) => request<void>('DELETE', `/api/decks/${deckId}`),

  suggestedDecks: () => request<SuggestedDeck[]>('GET', '/api/suggested-decks'),
  addSuggestedDeck: (suggestedDeckId: number) =>
    request<{ deckId: number }>('POST', `/api/suggested-decks/${suggestedDeckId}/add`),

  cards: (deckId: number, page: number, search: string) =>
    request<CardPage>('GET', `/api/decks/${deckId}/cards?page=${page}&search=${encodeURIComponent(search)}`),
  cardsInOrder: (deckId: number, page: number, size: number) =>
    request<CardPage>('GET', `/api/decks/${deckId}/cards?oldestFirst=true&page=${page}&size=${size}`),
  createCard: (deckId: number, input: CardInput) =>
    request<Card>('POST', `/api/decks/${deckId}/cards`, input),
  importCards: (deckId: number, cards: CardInput[]) =>
    request<ImportResult>('POST', `/api/decks/${deckId}/cards/import`, { cards }),
  updateCard: (cardId: number, input: CardInput) =>
    request<Card>('PUT', `/api/cards/${cardId}`, input),
  deleteCard: (cardId: number) => request<void>('DELETE', `/api/cards/${cardId}`),

  reviewQueue: (deckId: number, limit: number) =>
    request<ReviewQueue>('GET', `/api/decks/${deckId}/review-queue?limit=${limit}&zone=${timeZone()}`),
  review: (card: QueuedCard, rating: Rating, durationMs: number) =>
    request<ReviewResult>('POST', `/api/cards/${card.id}/reviews`, { rating, reps: card.reps, durationMs }),
  undoReview: (reviewId: number) => request<void>('DELETE', `/api/reviews/${reviewId}`),
}
