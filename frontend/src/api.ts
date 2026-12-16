import { getConnection, setConnection } from './connection'
import {
  offlineQueue,
  rateOffline,
  savedCards,
  savedCardSample,
  savedCardsInOrder,
  savedDecks,
  savedLanguages,
  savedProgress,
  savedUser,
  undoOffline,
} from './offline/saved'
import { getOffline, ready } from './offline/store'
import { getSession, setSession } from './session'
import type {
  AuthOptions,
  AuthResponse,
  Card,
  CardInput,
  CardPage,
  Deck,
  ImportResult,
  Language,
  Level,
  OfflineCard,
  OfflineCheckout,
  OfflineReview,
  Progress,
  QueuedCard,
  Rating,
  ReaderWord,
  ReaderWordInput,
  ReaderWords,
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

async function send(method: string, path: string, body?: unknown): Promise<Response> {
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
    setConnection(navigator.onLine ? 'connecting' : 'offline')
    throw new ApiError(
      0,
      navigator.onLine
        ? "Can't reach the server. Check your connection and try again."
        : 'You’re offline. This needs an internet connection.',
    )
  }
  if (response.status < 500) setConnection('online')

  if (!response.ok) {
    if (response.status === 401 && token && getSession()?.token === token) setSession(null)
    throw new ApiError(response.status, await errorMessage(response))
  }
  return response
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await send(method, path, body)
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

const SLOW_SERVER_MS = 4000

async function withSavedCopy<T>(fresh: () => Promise<T>, saved: () => Promise<T | undefined>): Promise<T> {
  await ready()
  if (!getOffline().enabled) return fresh()
  if (getConnection() === 'offline') return (await saved()) ?? fresh()
  const answer = fresh()
  if (getConnection() === 'connecting') {
    const slow = new Promise<undefined>((resolve) => setTimeout(resolve, SLOW_SERVER_MS))
    const first = await Promise.race([answer.then((value) => ({ value }), () => undefined), slow])
    if (first) return first.value
    return (await saved()) ?? answer
  }
  try {
    return await answer
  } catch (cause) {
    const copy = cause instanceof ApiError && (cause.status === 0 || cause.status >= 500) ? await saved() : undefined
    if (copy === undefined) throw cause
    return copy
  }
}

async function studyingOffline() {
  await ready()
  return getOffline().checkout !== null
}

const timeZone = () => encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)

const fresh = {
  me: () => request<User>('GET', '/api/users/me'),
  progress: () => request<Progress>('GET', `/api/progress?zone=${timeZone()}`),
  languages: () => request<UserLanguage[]>('GET', '/api/languages'),
  decks: () => request<Deck[]>('GET', '/api/decks'),
}

export const api = {
  fresh,

  health: () => request<void>('GET', '/api/health'),

  register: (input: { email: string; password: string; firstName: string; lastName: string }) =>
    request<AuthResponse>('POST', '/api/auth/register', input),
  login: (input: { email: string; password: string }) =>
    request<AuthResponse>('POST', '/api/auth/login', input),
  authOptions: () => request<AuthOptions>('GET', '/api/auth/options'),
  forgotPassword: (email: string) => request<void>('POST', '/api/auth/forgot-password', { email }),
  resetPassword: (input: { token: string; password: string }) =>
    request<void>('POST', '/api/auth/reset-password', input),

  me: () => withSavedCopy(fresh.me, savedUser),
  setNewCardsPerDay: (newCardsPerDay: number) => request<User>('PUT', '/api/users/me', { newCardsPerDay }),

  setSignupsEnabled: (signupsEnabled: boolean) =>
    request<void>('PUT', '/api/admin/settings', { signupsEnabled }),

  progress: async () => {
    const saved = (await studyingOffline()) ? await savedProgress() : undefined
    return saved ?? withSavedCopy(fresh.progress, savedProgress)
  },

  languages: () => withSavedCopy(fresh.languages, savedLanguages),
  addLanguage: (language: Language, level: Level) =>
    request<UserLanguage>('POST', '/api/languages', { language, level }),
  updateLanguage: (language: Language, level: Level) =>
    request<UserLanguage>('PUT', `/api/languages/${language}`, { level }),
  removeLanguage: (language: Language) => request<void>('DELETE', `/api/languages/${language}`),

  decks: () => withSavedCopy(fresh.decks, savedDecks),
  createDeck: (input: { name: string; language: Language }) =>
    request<Deck>('POST', '/api/decks', input),
  renameDeck: (deckId: number, name: string) =>
    request<Deck>('PUT', `/api/decks/${deckId}`, { name }),
  deleteDeck: (deckId: number) => request<void>('DELETE', `/api/decks/${deckId}`),

  suggestedDecks: () => request<SuggestedDeck[]>('GET', '/api/suggested-decks'),
  addSuggestedDeck: (suggestedDeckId: number) =>
    request<{ deckId: number }>('POST', `/api/suggested-decks/${suggestedDeckId}/add`),

  cards: (deckId: number, page: number, search: string) =>
    withSavedCopy(
      () => request<CardPage>('GET', `/api/decks/${deckId}/cards?page=${page}&search=${encodeURIComponent(search)}`),
      () => savedCards(deckId, page, search),
    ),
  cardsInOrder: (deckId: number, page: number, size: number) =>
    withSavedCopy(
      () => request<CardPage>('GET', `/api/decks/${deckId}/cards?oldestFirst=true&page=${page}&size=${size}`),
      () => savedCardsInOrder(deckId, page, size),
    ),
  cardSample: (deckId: number, size: number) =>
    withSavedCopy(
      () => request<Card[]>('GET', `/api/decks/${deckId}/cards/sample?size=${size}`),
      () => savedCardSample(deckId, size),
    ),
  audio: async (audioId: number) => (await send('GET', `/api/audio/${audioId}`)).blob(),
  createCard: (deckId: number, input: CardInput) =>
    request<Card>('POST', `/api/decks/${deckId}/cards`, input),
  importCards: (deckId: number, cards: CardInput[]) =>
    request<ImportResult>('POST', `/api/decks/${deckId}/cards/import`, { cards }),
  updateCard: (cardId: number, input: CardInput) =>
    request<Card>('PUT', `/api/cards/${cardId}`, input),
  flaggedCards: () => request<Card[]>('GET', '/api/cards/flagged'),
  flagCard: (cardId: number) => request<void>('PUT', `/api/cards/${cardId}/flag`),
  unflagCard: (cardId: number) => request<void>('DELETE', `/api/cards/${cardId}/flag`),
  deleteCard: (cardId: number) => request<void>('DELETE', `/api/cards/${cardId}`),

  reviewQueue: async (deckId: number, limit: number) =>
    (await studyingOffline())
      ? offlineQueue(deckId, limit)
      : request<ReviewQueue>('GET', `/api/decks/${deckId}/review-queue?limit=${limit}&zone=${timeZone()}`),
  review: async (card: QueuedCard, rating: Rating, durationMs: number) =>
    (await studyingOffline())
      ? rateOffline(card, rating, durationMs)
      : request<ReviewResult>('POST', `/api/cards/${card.id}/reviews`, { rating, reps: card.reps, durationMs }),
  undoReview: async (reviewId: number) =>
    (await studyingOffline()) ? undoOffline(reviewId) : request<void>('DELETE', `/api/reviews/${reviewId}`),

  readerWords: (language: Language) => request<ReaderWords>('GET', `/api/reader/${language}/words`),
  learnReaderWord: (language: Language, word: ReaderWordInput) =>
    request<ReaderWord>('POST', `/api/reader/${language}/words`, word),
  addKnownReaderWords: (language: Language, words: ReaderWordInput[]) =>
    request<void>('POST', `/api/reader/${language}/words/known`, { words }),
  markReaderWordKnown: (wordId: number) => request<void>('POST', `/api/reader/words/${wordId}/known`),
  removeReaderWord: (wordId: number) => request<void>('DELETE', `/api/reader/words/${wordId}`),

  offlineCards: (deckId: number) => request<OfflineCard[]>('GET', `/api/offline/decks/${deckId}/cards`),
  currentCheckout: async () => (await request<OfflineCheckout | undefined>('GET', '/api/offline/checkout')) ?? null,
  startCheckout: (id: string, deviceName: string) =>
    request<OfflineCheckout>('POST', '/api/offline/checkout', { id, deviceName }),
  finishCheckout: (id: string, reviews: OfflineReview[]) =>
    request<{ saved: number }>('POST', `/api/offline/checkout/${id}/finish`, { reviews }),
  unlockCheckout: (id: string) => request<void>('DELETE', `/api/offline/checkout/${id}`),
}
