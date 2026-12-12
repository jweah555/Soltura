import { api, ApiError } from '../api'
import type { OfflineCard } from '../types'
import { installApp, removeApp } from './app'
import {
  clearAll,
  clearCheckout,
  currentUser,
  loadCheckout,
  loadPending,
  localDay,
  locked,
  saveSnapshot,
  showResult,
  type FinishResult,
  type LocalCheckout,
} from './store'

async function download(checkout?: LocalCheckout) {
  const owner = currentUser()
  const [decks, languages, user, progress] = await Promise.all([
    api.fresh.decks(),
    api.fresh.languages(),
    api.fresh.me(),
    api.fresh.progress(),
  ])
  const cards = new Map<number, OfflineCard[]>()
  for (const deck of decks) cards.set(deck.id, await api.offlineCards(deck.id))
  if (owner === null || owner !== currentUser()) throw new Error('You were logged out before your decks were saved.')
  await saveSnapshot({ savedAt: Date.now(), day: localDay(), decks, languages, user, progress }, cards, checkout)
}

export async function enableOffline() {
  await installApp()
  await navigator.storage?.persist?.()
  await locked(() => download())
}

export function refreshSaved() {
  return locked(async () => {
    if (!(await loadCheckout())) await download()
  })
}

export function disableOffline() {
  return locked(async () => {
    if (await loadCheckout()) throw new Error('Finish studying offline first.')
    await clearAll()
    await removeApp()
  })
}

export function startOfflineStudy() {
  return locked(async () => {
    if (await loadCheckout()) return
    const checkout = await api.startCheckout(crypto.randomUUID(), deviceName())
    try {
      await download({ ...checkout, usedOffline: false })
    } catch (cause) {
      await api.unlockCheckout(checkout.id).catch(() => undefined)
      throw cause
    }
  })
}

export function finishOfflineStudy(): Promise<void> {
  return locked(async () => {
    const [checkout, pending] = await Promise.all([loadCheckout(), loadPending()])
    if (!checkout) return
    const reviews = pending.map(({ cardId, rating, durationMs, reviewedAt }) => ({ cardId, rating, durationMs, reviewedAt }))
    let result: FinishResult
    try {
      const { saved } = await api.finishCheckout(checkout.id, reviews)
      result = { outcome: 'synced', saved }
    } catch (cause) {
      if (!(cause instanceof ApiError && (cause.status === 409 || cause.status === 404))) throw cause
      result = { outcome: 'discarded', lost: pending.length }
    }
    await clearCheckout()
    showResult(result)
    await download().catch(() => undefined)
  })
}

function deviceName() {
  const agent = navigator.userAgent
  if (/android/i.test(agent)) return 'Android phone'
  if (/iphone/i.test(agent)) return 'iPhone'
  if (/ipad/i.test(agent)) return 'iPad'
  if (/mac/i.test(agent)) return 'Mac'
  if (/windows/i.test(agent)) return 'Windows computer'
  return 'other device'
}
