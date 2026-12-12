import type { Progress } from './types'

export function studyCounts(progress: Progress, deckId?: number) {
  const decks = deckId === undefined ? progress.decks : progress.decks.filter((deck) => deck.deckId === deckId)
  const due = decks.reduce((sum, deck) => sum + deck.dueCount, 0)
  const unseen = decks.reduce((sum, deck) => sum + deck.newCount, 0)
  const fresh = Math.min(unseen, progress.newCardsLeftToday)
  return { due, fresh, ready: due + fresh, limitReached: unseen > 0 && progress.newCardsLeftToday === 0 }
}
