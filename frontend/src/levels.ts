import type { Language } from './types'

export const SENTENCE_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C'] as const
export type SentenceLevel = (typeof SENTENCE_LEVELS)[number]

/**
 * The highest difficulty that still belongs to A1, A2, B1 and B2. Chosen by reading real sentences from the suggested
 * decks: these are estimates from how common the words are, not official levels.
 */
const LIMITS = [650, 1700, 4200, 10_000]

/** Words from most to least common in film subtitles. See frequency/README.md. Loaded only when needed. */
const LISTS: Record<Language, () => Promise<{ default: string }>> = {
  EN: () => import('./frequency/en.txt?raw'),
  ES: () => import('./frequency/es.txt?raw'),
  FR: () => import('./frequency/fr.txt?raw'),
}

export interface Ranks {
  words: Map<string, number>
  stems: Map<string, number>
  unknown: number
}

const loaded: Partial<Record<Language, Ranks>> = {}

export async function loadRanks(language: Language): Promise<Ranks> {
  return (loaded[language] ??= toRanks((await LISTS[language]()).default, language))
}

export function toRanks(list: string, language: Language): Ranks {
  const words = new Map<string, number>()
  const stems = new Map<string, number>()
  for (const word of list.trim().split('\n')) {
    const rank = words.size + 1
    words.set(word, rank)
    const stem = stemOf(word, language)
    if (!stems.has(stem)) stems.set(stem, rank)
  }
  return { words, stems, unknown: words.size * 2 }
}

const ENDINGS: Record<Language, RegExp> = {
  EN: /(?:ies|ied|ing|ed|es|s|ly|er|est|e|y)$/,
  ES: /(?:(?:a|ie|e)ndo|(?:a|i)d[oa]s?|(?:a|e|i)r(?:é|ás|á|emos|án|ía|ías|íamos|ían)|(?:a|ie)r(?:a|as|an|on)|(?:a|ie)se[sn]?|aba[sn]?|ía[sn]?|[aei](?:mos|ste|steis)|(?:a|e|i)r(?:se|me|te|lo|la|los|las|le|les|nos)?|[aeoáéíó][sn]?)$/,
  FR: /(?:(?:e|i)?r(?:ai|as|a|ons|ez|ont|ais|ait|ions|iez|aient)|issons|issez|issent|ais|ait|ions|iez|aient|ant|ons|ez|ent|ées|ée|és|é|er|ir|is|it|ies|ie|es|e|s|x)$/,
}

/** Roughly what related forms share: perdonar, perdonaron and perdonado all become perdon. */
function stemOf(word: string, language: Language) {
  const stem = word.replace(ENDINGS[language], '')
  return stem.length >= 3 ? stem : word
}

const WORD = /[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu
const APOSTROPHE = /['’]/

function rankOf(word: string, language: Language, { words, stems, unknown }: Ranks) {
  const exact = words.get(word) ?? unknown
  const family = stems.get(stemOf(word, language)) ?? unknown
  // A rare form of a common word is harder than the word itself, but not as hard as a rare word.
  return Math.sqrt(exact * Math.min(exact, family))
}

/** How hard a sentence is: mostly its rarest word, partly the next one, and a little its length. */
export function difficulty(sentence: string, language: Language, ranks: Ranks) {
  const text = sentence.normalize('NFC').replace(/œ/g, 'oe').replace(/Œ/g, 'Oe')
  const found = [...text.matchAll(WORD)]
  const rarest = found
    .flatMap((match, index) => {
      const [word] = match
      const end = match.index + word.length
      // The l in l’homme or the don in don’t.
      if (APOSTROPHE.test(text[end] ?? '')) return []
      const name = word !== word.toLocaleLowerCase() && !/(^|[.!?…])[^\p{L}]*$/u.test(text.slice(0, match.index))
      if (name) return []
      const key = word.toLocaleLowerCase()
      if (!APOSTROPHE.test(text[match.index - 1] ?? '')) return [rankOf(key, language, ranks)]
      const whole = ranks.words.get(`${found[index - 1]?.[0].toLocaleLowerCase()}'${key}`)
      return whole ? [whole] : word.length > 2 ? [rankOf(key, language, ranks)] : []
    })
    .sort((a, b) => b - a)
  const [first = 1, second = first] = rarest
  return first ** 0.7 * second ** 0.3 * (1 + 0.04 * Math.max(0, found.length - 7))
}

export function levelOf(score: number): SentenceLevel {
  const index = LIMITS.findIndex((limit) => score <= limit)
  return SENTENCE_LEVELS[index === -1 ? LIMITS.length : index]
}
