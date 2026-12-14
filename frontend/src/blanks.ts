import { api } from './api'
import { difficulty, levelOf, loadRanks, SENTENCE_LEVELS, type Ranks, type SentenceLevel } from './levels'
import { getSession } from './session'
import { LANGUAGES, type Card, type Deck, type Language } from './types'

export const ROUND_SIZE = 10
const SAMPLE_SIZE = 50
const MAX_SAMPLES = 4
const PAGE_SIZE = 200
const PAGES_AT_ONCE = 4
const MAX_MISSED = 200
const CHOICES = 4

export type Mode = 'choose' | 'type'
export type Result = 'right' | 'accent' | 'wrong'

/** Hear a word or a whole phrase and write it. */
export type Spelling = 'word' | 'phrase'
export type Practice = 'blank' | Spelling
export const PRACTICES: Practice[] = ['blank', 'word', 'phrase']

/** What one round is made of. */
export const ITEM_NAMES: Record<Practice, { one: string; many: string }> = {
  blank: { one: 'sentence', many: 'sentences' },
  word: { one: 'word', many: 'words' },
  phrase: { one: 'phrase', many: 'phrases' },
}

export const practicePath = (practice: Practice) => (practice === 'blank' ? '/blanks' : `/blanks/spelling/${practice}`)

export interface Blank {
  cardId: number
  language: Language
  before: string
  answer: string
  after: string
  hint: string
  options: string[]
  audioId?: number | null
  /** Only for spelling: the answer is everything the recording says, with nothing before or after it. */
  spelling?: Spelling
  /** Only for spelling: every text that counts as right, ending with the barest one. */
  accepted?: string[]
}

type Sentence = Omit<Blank, 'options'>

/** Very common words: poor blanks, and a way to tell which side of a card is in the deck's language. */
const COMMON: Record<Language, Set<string>> = {
  EN: words('a an the and or but of to in on at for with from by is are was were be been am i you he she it we they my your his her its our their this that these those do does did not have has had will would can could so if as me him them us what who how there'),
  ES: words('un una unos unas el la los las y o pero de del a al en con por para sin es son era fue ser está están yo tú él ella usted nosotros ellos ellas mi tu su sus se me te le lo les nos que qué no sí muy más como cómo este esta eso esto hay he ha si'),
  FR: words('un une des le la les et ou mais de du à au aux en dans avec pour par sans est sont était être suis es je tu il elle on nous vous ils elles mon ma mes ton ta tes son sa ses ce cette ces se me te lui leur que qui quoi ne pas plus très a ai as ont y si'),
}

function words(list: string) {
  return new Set(list.split(' '))
}

/** A word without the punctuation around it. Splits l’homme into l and homme, but keeps week-end together. */
const WORD = /[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu
const APOSTROPHE = /['’]/
const DICTIONARY_ENTRY = /[[\]/;]/
const SENTENCE_END = /[.!?…]["”»)\s]*$/

const lower = (text: string) => text.normalize('NFC').toLocaleLowerCase()
const withoutAccents = (text: string) => lower(text).normalize('NFD').replace(/\p{M}/gu, '')

const sameWord = (a: string, b: string) => withoutAccents(a) === withoutAccents(b)

const tokens = (text: string) =>
  [...text.matchAll(WORD)].map((match) => ({ word: match[0], start: match.index, end: match.index + match[0].length }))

function commonWords(text: string, language: Language) {
  return tokens(text).filter(({ word }) => COMMON[language].has(lower(word))).length
}

function looksForeign(text: string, language: Language) {
  const score = commonWords(text, language)
  return LANGUAGES.some((other) => commonWords(text, other) > score)
}

/** Makes a blank from a card, or returns null if the card has no sentence to use. */
function toSentence(card: Card, language: Language): Sentence | null {
  const sentence = card.back.includes(' · ') ? fromExample(card, language) : fromWholeSentence(card, language)
  // Words spelled the same in both languages would be given away by the hint.
  return sentence && tokens(sentence.hint).some(({ word }) => sameWord(word, sentence.answer)) ? null : sentence
}

/** "arrive" with "llegar · They arrived at school." */
function fromExample(card: Card, language: Language): Sentence | null {
  const parts = card.back.split(' · ')
  if (parts.length !== 2) return null
  const [meaning, sentence] = parts.map((part) => part.trim())
  if (!SENTENCE_END.test(sentence)) return null
  const front = card.front.replace(/\([^)]*\)/g, ' ').trim()
  const found = [...sentence.matchAll(formsOf(front, language))]
  // A second copy would give the answer away.
  if (found.length !== 1) return null
  const audioId = card.sentenceAudioId ?? card.audioId
  return cut({ ...card, audioId }, language, sentence, found[0].index, found[0].index + found[0][0].length, meaning)
}

function formsOf(front: string, language: Language) {
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const forms = [escape(front)]
  if (language === 'EN' && /^[a-z]{3,}$/i.test(front)) {
    forms.push(`${front}(?:s|es|ed|ing|er|est|ly)`)
    if (front.endsWith('e')) forms.push(`${front.slice(0, -1)}(?:ed|ing|er|est)`)
    if (front.endsWith('y')) forms.push(`${front.slice(0, -1)}(?:ies|ied|ier|iest|ily)`)
    if (/[aeiou][bdglmnprt]$/.test(front)) forms.push(`${front}${front.at(-1)}(?:ed|ing|er|est)`)
  }
  return new RegExp(`(?<![\\p{L}\\p{M}])(?:${forms.join('|')})(?![\\p{L}\\p{M}])`, 'giu')
}

/** "Je veux être avec vous." with "I want to be with you." */
function fromWholeSentence(card: Card, language: Language): Sentence | null {
  // Some decks have the language being learned on the back.
  const swap =
    looksForeign(card.front, language) && commonWords(card.back, language) > commonWords(card.front, language)
  const clean = (text: string) => text.replace(/^[\s•]+/, '').trim()
  const sentence = clean(swap ? card.back : card.front)
  const hint = clean(swap ? card.front : card.back)
  const all = tokens(sentence)
  const complete = SENTENCE_END.test(sentence)
  if (all.length < (complete ? 3 : 5) || (!complete && DICTIONARY_ENTRY.test(sentence))) return null
  if (looksForeign(sentence, language)) return null

  const usable = all.filter(
    ({ word, start, end }, index) =>
      word.length > 1 &&
      !APOSTROPHE.test(sentence[end] ?? '') &&
      // Capitals in the middle of a sentence are mostly names.
      (startsSentence(sentence, start) || word === lower(word)) &&
      !all.some((other, position) => position !== index && lower(other.word) === lower(word)),
  )
  const best = [
    usable.filter(({ word, start }) => word.length > 2 && !COMMON[language].has(lower(word)) && !startsSentence(sentence, start)),
    usable.filter(({ word }) => word.length > 2 && !COMMON[language].has(lower(word))),
    usable,
  ].find((candidates) => candidates.length > 0)
  if (!best) return null
  const { start, end } = best[Math.floor(Math.random() * best.length)]
  return cut(swap ? { ...card, audioId: null } : card, language, sentence, start, end, hint)
}

function startsSentence(sentence: string, start: number) {
  return /(^|[.!?…])[^\p{L}]*$/u.test(sentence.slice(0, start))
}

function cut(card: Card, language: Language, sentence: string, start: number, end: number, hint: string): Sentence {
  return {
    cardId: card.id,
    language,
    before: sentence.slice(0, start),
    answer: sentence.slice(start, end),
    after: sentence.slice(end),
    hint,
    audioId: card.audioId,
  }
}

const MAX_PHRASE_WORDS = 12

/** Said with a word, but not part of it: "un parti" and "se fâcher" are still one word to learn. */
const LEADING: Record<Language, RegExp> = {
  EN: /^(?:an?|the|to)\s+/i,
  ES: /^(?:una?|unos|unas|el|la|los|las)\s+/i,
  FR: /^(?:(?:une?|des|le|la|les|se)\s+|[ls]['’]\s*)/i,
}

/** Numbers and dictionary notation, which can be read aloud in more than one way. */
const UNCLEAR = /[\d/+:;=<>&@#*_%$€|~[\]()]/
/** Dictionary entries that repeat a word, such as "sin embargo embargo". The recording says it only once. */
const REPEATED = /(?<![\p{L}\p{M}])([\p{L}\p{M}]+)\s+\1$|^en torno a torno$/iu

/** Makes a spelling exercise from the front of a card, which is the side that has a recording. */
function toSpelling(card: Card, language: Language): Sentence | null {
  if (!card.audioId || looksForeign(card.front, language)) return null
  // The recording leaves out notes such as "(adj)" too.
  const front = card.front.replace(/\([^)]*\)|\[[^\]]*\]|^[\s•]+/g, ' ').replace(/\s+/g, ' ').trim()
  const either = /^un\/une (.+)$/.exec(front)?.[1]
  const text = either ?? front
  const count = tokens(text).length
  if (count === 0 || count > MAX_PHRASE_WORDS || UNCLEAR.test(text)) return null
  const complete = SENTENCE_END.test(text)
  if (!complete && REPEATED.test(text)) return null
  // Lists of forms or sounds rather than a phrase: "este, esta".
  const commas = text.split(',').length - 1
  if (commas > 0 && (!complete || commas >= count / 2)) return null

  const bare = complete ? text : text.replace(LEADING[language], '')
  // Words such as aujourd’hui have an apostrophe in the middle.
  const spelling = tokens(bare).length === 1 || !/\s/.test(bare) ? 'word' : 'phrase'
  const accepted = either
    ? [`un ${either}, une ${either}`, `un ${either}`, `une ${either}`, either]
    : spelling === 'word' && bare !== text ? [text, bare] : [text]
  return {
    cardId: card.id,
    language,
    before: '',
    answer: front,
    after: '',
    // What follows can be an example sentence with the answer in it.
    hint: card.back.split(' · ')[0].replace(/^[\s•]+/, '').trim(),
    audioId: card.audioId,
    spelling,
    accepted,
  }
}

export function shuffled<T>(items: T[]) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const pick = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[pick]] = [result[pick], result[i]]
  }
  return result
}

/** The answer and three other words, as close in length as possible so the length doesn't give it away. */
function optionsFor(sentence: Sentence, others: string[]) {
  const answer = lower(sentence.answer)
  const different = [...new Set(others.map(lower))].filter((word) => !sameWord(word, answer))
  const distance = (word: string) => Math.max(0, Math.abs(word.length - answer.length) - 1)
  const wrong = shuffled(different).sort((a, b) => distance(a) - distance(b)).slice(0, CHOICES - 1)
  return shuffled([answer, ...wrong])
}

const toSentences = (cards: Card[], language: Language) =>
  cards.map((card) => toSentence(card, language)).filter((sentence) => sentence !== null)

const toSpellings = (cards: Card[], language: Language, spelling: Spelling) =>
  cards.map((card) => toSpelling(card, language)).filter((item) => item !== null && item.spelling === spelling) as Sentence[]

const toItems = (cards: Card[], language: Language, practice: Practice) =>
  practice === 'blank' ? toSentences(cards, language) : toSpellings(cards, language, practice)

function makeRound(cards: Card[], language: Language, practice: Practice): Blank[] {
  return practice === 'blank'
    ? makeBlanks(cards, language)
    : toSpellings(cards, language, practice).map((item) => ({ ...item, options: [] }))
}

function makeBlanks(cards: Card[], language: Language): Blank[] {
  const sentences = toSentences(cards, language)
  const answers = sentences.map(({ answer }) => answer)
  return sentences
    .map((sentence) => ({ ...sentence, options: optionsFor(sentence, answers) }))
    .filter(({ options }) => options.length === CHOICES)
}

/** What a deck has enough of to practice with, judging by some of its cards. */
export async function practicesIn(deck: Deck): Promise<Practice[]> {
  const cards = await api.cardSample(deck.id, SAMPLE_SIZE)
  return PRACTICES.filter(
    (practice) => makeRound(cards, deck.language, practice).length >= (practice === 'blank' ? CHOICES : 1),
  )
}

/** Random sentences, words or phrases from a deck. Asks again if many of the cards had none. */
export async function loadRandomRound(deck: Deck, practice: Practice): Promise<Blank[]> {
  const cards = new Map<number, Card>()
  let blanks: Blank[] = []
  for (let sample = 0; sample < MAX_SAMPLES && blanks.length < ROUND_SIZE; sample++) {
    const before = cards.size
    for (const card of await api.cardSample(deck.id, SAMPLE_SIZE)) cards.set(card.id, card)
    if (cards.size === before) break
    blanks = makeRound([...cards.values()], deck.language, practice)
  }
  return shuffled(blanks).slice(0, ROUND_SIZE)
}

export type DeckLevels = Record<SentenceLevel, Sentence[]>

async function loadAllCards(deckId: number) {
  const first = await api.cardsInOrder(deckId, 0, PAGE_SIZE)
  const cards = [...first.content]
  for (let page = 1; page < first.page.totalPages; page += PAGES_AT_ONCE) {
    const count = Math.min(PAGES_AT_ONCE, first.page.totalPages - page)
    const pages = await Promise.all(
      Array.from({ length: count }, (_, offset) => api.cardsInOrder(deckId, page + offset, PAGE_SIZE)),
    )
    cards.push(...pages.flatMap(({ content }) => content))
  }
  return cards
}

/** Everything in a deck by level, easiest first. */
export async function loadLevels(deck: Deck): Promise<Record<Practice, DeckLevels>> {
  const [cards, ranks] = await Promise.all([loadAllCards(deck.id), loadRanks(deck.language)])
  const sorted = (practice: Practice) => sortByLevel(toItems(cards, deck.language, practice), deck.language, ranks)
  return { blank: sorted('blank'), word: sorted('word'), phrase: sorted('phrase') }
}

function sortByLevel(items: Sentence[], language: Language, ranks: Ranks) {
  const levels: DeckLevels = { A1: [], A2: [], B1: [], B2: [], C: [] }
  const seen = new Set<string>()
  const scored = items.flatMap((sentence) => {
    const text = sentence.before + sentence.answer + sentence.after
    if (seen.has(text)) return []
    seen.add(text)
    return [{ sentence, score: difficulty(sentence.accepted?.at(-1) ?? text, language, ranks) }]
  })
  scored.sort((a, b) => a.score - b.score || a.sentence.cardId - b.sentence.cardId)
  for (const { sentence, score } of scored) levels[levelOf(score)].push(sentence)
  return levels
}

/** The next sentences of a level, with wrong answers from the same level when it has enough. */
export function levelRound(levels: DeckLevels, level: SentenceLevel, start: number): Blank[] {
  const sameLevel = levels[level]
  const round = sameLevel.slice(start, start + ROUND_SIZE)
  if (round[0]?.spelling) return round.map((item) => ({ ...item, options: [] }))
  const others = sameLevel.length >= SAMPLE_SIZE ? sameLevel : SENTENCE_LEVELS.flatMap((name) => levels[name])
  const answers = shuffled(others).slice(0, SAMPLE_SIZE).map(({ answer }) => answer)
  return round.map((sentence) => ({ ...sentence, options: optionsFor(sentence, answers) }))
}

// How much of a level is done. Kept on this device, separately for each account.
const placeKey = (deckId: number, practice: Practice, level: SentenceLevel) =>
  `soltura.blanks.place.${getSession()?.user.id}.${deckId}.${practice === 'blank' ? '' : `${practice}.`}${level}`

export const savedPlace = (deckId: number, practice: Practice, level: SentenceLevel) =>
  Number(localStorage.getItem(placeKey(deckId, practice, level))) || 0

export const savePlace = (deckId: number, practice: Practice, level: SentenceLevel, done: number) =>
  localStorage.setItem(placeKey(deckId, practice, level), String(done))

/** Only the letters and the spaces between words: capitals and punctuation can't be heard. */
const spelled = (text: string) =>
  (lower(text).replace(/œ/g, 'oe').replace(/æ/g, 'ae').match(/[\p{L}\p{M}]+/gu) ?? []).join(' ')

export function check(typed: string, { answer, accepted }: Blank): Result {
  if (accepted) {
    const given = spelled(typed)
    const right = accepted.map(spelled)
    if (right.includes(given)) return 'right'
    return given !== '' && right.some((text) => sameWord(text, given)) ? 'accent' : 'wrong'
  }
  const given = lower(typed.trim())
  if (given === lower(answer)) return 'right'
  return given !== '' && sameWord(given, answer) ? 'accent' : 'wrong'
}

const MODE_KEY = 'soltura.blanks.mode'

export const savedMode = (): Mode => (localStorage.getItem(MODE_KEY) === 'type' ? 'type' : 'choose')

export const saveMode = (mode: Mode) => localStorage.setItem(MODE_KEY, mode)

// Kept on this device, separately for each account.
const missedKey = () => `soltura.blanks.missed.${getSession()?.user.id}`

export function missedBlanks(): Blank[] {
  try {
    const saved = JSON.parse(localStorage.getItem(missedKey()) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

/** Adds a missed word to the list, or takes it off once it is answered correctly. */
export function recordResult(blank: Blank, result: Result) {
  const others = missedBlanks().filter(
    ({ cardId, spelling }) => cardId !== blank.cardId || spelling !== blank.spelling,
  )
  const next = result === 'wrong' ? [...others, blank].slice(-MAX_MISSED) : others
  localStorage.setItem(missedKey(), JSON.stringify(next))
}
