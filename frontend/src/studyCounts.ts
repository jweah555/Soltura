import type { Progress } from './types'

export function studyCounts(progress: Progress, deckId?: number) {
  const decks = deckId === undefined ? progress.decks : progress.decks.filter((deck) => deck.deckId === deckId)
  const due = decks.reduce((sum, deck) => sum + deck.dueCount, 0)
  const unseen = decks.reduce((sum, deck) => sum + deck.newCount, 0)
  const fresh = decks.reduce((sum, deck) => sum + Math.min(deck.newCount, deck.newCardsLeftToday), 0)
  return { due, fresh, ready: due + fresh, limitReached: unseen > 0 && fresh === 0 }
}
