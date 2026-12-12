import { useSyncExternalStore } from 'react'
import { getSession, subscribe as subscribeToSession } from '../session'
import type { Deck, OfflineCard, OfflineCheckout, OfflineReview, Progress, User, UserLanguage } from '../types'
import { read, write } from './database'
import type { CardState } from './schedule'

export interface Snapshot {
  savedAt: number
  day: string
  decks: Deck[]
  languages: UserLanguage[]
  progress: Progress
  user: User
}

export interface PendingReview extends OfflineReview {
  id: number
  deckId: number
  before: CardState | null
  after: CardState
}

export interface LocalCheckout extends OfflineCheckout {
  usedOffline: boolean
}

export type FinishResult = { outcome: 'synced'; saved: number } | { outcome: 'discarded'; lost: number }

interface OfflineState {
  enabled: boolean
  savedAt: number | null
  deckIds: number[]
  checkout: LocalCheckout | null
  pendingCount: number
  result: FinishResult | null
}

const EMPTY: OfflineState = {
  enabled: false,
  savedAt: null,
  deckIds: [],
  checkout: null,
  pendingCount: 0,
  result: null,
}

const listeners = new Set<() => void>()
const deckCache = new Map<string, OfflineCard[]>()
let state = EMPTY
let loadedUser: number | null = null
let loading: Promise<void> = Promise.resolve()

const userId = () => getSession()?.user.id ?? null
export const currentUser = userId
const prefix = () => `${userId()}/`

export const localDay = (time = Date.now()) => new Date(time).toLocaleDateString('en-CA')

export function locked<T>(work: () => Promise<T>): Promise<T> {
  return navigator.locks ? (navigator.locks.request('soltura-offline', work) as Promise<T>) : work()
}

function publish(next: OfflineState) {
  state = next
  listeners.forEach((listener) => listener())
}

async function load() {
  const user = userId()
  if (user === null) return publish(EMPTY)
  const [snapshot, checkout, pending] = await Promise.all([loadSnapshot(), loadCheckout(), loadPending()])
  if (user !== userId()) return
  publish({
    enabled: Boolean(snapshot),
    savedAt: snapshot?.savedAt ?? null,
    deckIds: snapshot?.decks.map((deck) => deck.id) ?? [],
    checkout: checkout ?? null,
    pendingCount: pending.length,
    result: state.result,
  })
}

export function showResult(result: FinishResult | null) {
  publish({ ...state, result })
}

export function reload() {
  loadedUser = userId()
  loading = load().catch(() => publish(EMPTY))
  return loading
}

export function ready() {
  if (loadedUser !== userId()) void reload()
  return loading
}

export const getOffline = () => state

export const loadSnapshot = () => read<Snapshot>(`${prefix()}snapshot`)
export const loadCheckout = () => read<LocalCheckout>(`${prefix()}checkout`)
export const loadPending = async () => (await read<PendingReview[]>(`${prefix()}reviews`)) ?? []

export async function loadCards(deckId: number) {
  const key = `${prefix()}deck/${deckId}`
  const cached = deckCache.get(key)
  if (cached) return cached
  const cards = await read<OfflineCard[]>(key)
  if (cards) deckCache.set(key, cards)
  return cards
}

export async function saveSnapshot(snapshot: Snapshot, cards: Map<number, OfflineCard[]>, checkout?: LocalCheckout) {
  const base = prefix()
  await write(base, (store, keys) => {
    for (const key of keys) if (key.startsWith(`${base}deck/`)) store.delete(key)
    store.put(snapshot, `${base}snapshot`)
    for (const [deckId, deckCards] of cards) store.put(deckCards, `${base}deck/${deckId}`)
    if (checkout) {
      store.put(checkout, `${base}checkout`)
      store.delete(`${base}reviews`)
    }
  })
  deckCache.clear()
  await reload()
}

export async function savePending(pending: PendingReview[], checkout: LocalCheckout) {
  const base = prefix()
  await write(base, (store) => {
    store.put(pending, `${base}reviews`)
    store.put(checkout, `${base}checkout`)
  })
  publish({ ...state, checkout, pendingCount: pending.length })
}

export async function clearCheckout() {
  const base = prefix()
  await write(base, (store) => {
    store.delete(`${base}checkout`)
    store.delete(`${base}reviews`)
  })
  await reload()
}

export async function clearAll() {
  await write(prefix(), (store, keys) => keys.forEach((key) => store.delete(key)))
  deckCache.clear()
  await reload()
}

subscribeToSession(() => {
  deckCache.clear()
  void ready()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useOffline() {
  return useSyncExternalStore(subscribe, getOffline)
}
