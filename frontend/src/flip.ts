export const SAMPLE_SIZES = [10, 20, 30, 40, 50]

const placeKey = (deckId: number) => `soltura.flip.${deckId}`

export const savedPlace = (deckId: number) => Number(localStorage.getItem(placeKey(deckId))) || 0

export const savePlace = (deckId: number, index: number) => localStorage.setItem(placeKey(deckId), String(index))
