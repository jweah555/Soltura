// Also used by scripts/check-colors.ts, so it can't import anything that needs the browser.

/** A stretch of a paragraph that has the same color as what it means in the translation. */
export interface ColorRange {
  start: number
  end: number
  color: number
}

/** How many colors there are in index.css. */
export const COLORS = 12

const LETTER = /[\p{L}\p{M}\d]/u
const isLetter = (character?: string) => character !== undefined && LETTER.test(character)
const letters = (text: string) => [...text].filter(isLetter).length

interface Part {
  text: string
  /** A part with ~ at one end is only a piece of a word: tráe~ and ~me. */
  joinsBefore: boolean
  joinsAfter: boolean
  /** Missing on words that mean nothing in the other language. */
  color?: number
}

/** Whole words only, so that “a” isn't found inside another word. */
function fits(text: string, { text: part, joinsBefore, joinsAfter }: Part, at: number) {
  const splitsBefore = isLetter(text[at - 1]) && isLetter(part[0])
  const splitsAfter = isLetter(text[at + part.length]) && isLetter(part[part.length - 1])
  return splitsBefore === joinsBefore && splitsAfter === joinsAfter
}

/** Finds the parts of one sentence, starting with the longest. Parts that are the same are used in the order they are listed. */
function place(parts: Part[], text: string, from: number, to: number, missing: string[]) {
  const taken: { start: number; end: number; color?: number }[] = []
  for (const part of parts.toSorted((a, b) => b.text.length - a.text.length)) {
    let at = text.indexOf(part.text, from)
    const free = () => fits(text, part, at) && !taken.some(({ start, end }) => start < at + part.text.length && end > at)
    while (at !== -1 && !free()) at = text.indexOf(part.text, at + 1)
    if (at === -1 || at + part.text.length > to) missing.push(part.text)
    else taken.push({ start: at, end: at + part.text.length, color: part.color })
  }
  return taken.filter((range): range is ColorRange => range.color !== undefined).sort((a, b) => a.start - b.start)
}

/** A sentence ends when all its letters have been passed. */
function sentenceEnd(text: string, from: number, count: number) {
  let left = count
  let at = from
  while (at < text.length && left > 0) if (isLetter(text[at++])) left--
  return at
}

const toParts = (side: string, color?: number): Part[] =>
  side === ''
    ? []
    : side.split(' + ').map((entry) => ({
        text: entry.replace(/^~|~$/g, ''),
        joinsBefore: entry.startsWith('~'),
        joinsAfter: entry.endsWith('~'),
        color,
      }))

/** Reads one paragraph of a colors file. What can't be found in the texts gets no color, and is returned as missing. */
export function matchColors(matches: string, left: string, right: string) {
  const result = { left: [] as ColorRange[], right: [] as ColorRange[], missing: [] as string[] }
  const done = { left: 0, right: 0 }
  // Goes on from one sentence to the next, so that neighbors look different.
  let color = 0
  for (const line of matches.split('\n').filter(Boolean)) {
    const sides = { left: [] as Part[], right: [] as Part[] }
    for (const entry of line.split(' / ')) {
      const [from, to = ''] = entry.split('=')
      const shared = from && to ? color++ % COLORS : undefined
      sides.left.push(...toParts(from, shared))
      sides.right.push(...toParts(to, shared))
    }
    for (const side of ['left', 'right'] as const) {
      const text = side === 'left' ? left : right
      const end = sentenceEnd(text, done[side], sides[side].reduce((sum, part) => sum + letters(part.text), 0))
      result[side].push(...place(sides[side], text, done[side], end, result.missing))
      done[side] = end
    }
  }
  return result
}

/** Cuts a text wherever its color changes. */
export function cutByColor(text: string, offset: number, ranges: ColorRange[]) {
  const parts: { text: string; color?: number }[] = []
  let done = offset
  const end = offset + text.length
  const add = (to: number, color?: number) => {
    if (to > done) parts.push({ text: text.slice(done - offset, to - offset), color })
    done = Math.max(done, to)
  }
  for (const range of ranges) {
    if (range.end <= offset || range.start >= end) continue
    add(Math.max(range.start, offset))
    add(Math.min(range.end, end), range.color)
  }
  add(end)
  return parts
}
