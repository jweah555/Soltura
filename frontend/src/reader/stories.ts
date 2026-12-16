import type { SentenceLevel } from '../levels'
import type { Language, ReaderWord, ReaderWordInput } from '../types'
import { cutByColor, matchColors, type ColorRange } from './colors'
import { splitLines, type Timings } from './lines'

const TEXTS = import.meta.glob<string>('./stories/*/*.txt', { query: '?raw', import: 'default' })
const SOUNDS = import.meta.glob<string>('./stories/*/*.mp3', { query: '?url', import: 'default' })
const TIMINGS = import.meta.glob<Timings>('./stories/*/*.json', { import: 'default' })
const COLORS = import.meta.glob<string>('./stories/*/colors-*.txt', { query: '?raw', import: 'default' })
const MEANINGS = import.meta.glob<string>('./stories/meanings-*.txt', { query: '?raw', import: 'default' })

/** The language the meanings and translations are in. */
export const translationOf = (language: Language): Language => (language === 'EN' ? 'ES' : 'EN')

/** A piece of a text. The same color in the translation has the same meaning. */
export interface ColoredText {
  text: string
  color?: number
}

/** A piece of a paragraph: words to tap, or the text between them. */
export interface Piece extends ColoredText {
  /** Missing on names, spaces and punctuation. */
  word?: ReaderWordInput
  /** Only on an expression that has more than one color. */
  parts?: ColoredText[]
}

export interface StoryLine {
  phrases: Piece[][]
  /** When each phrase starts in the recording, and then when the last one ends. Missing if it isn't recorded. */
  times?: number[]
}

export interface Paragraph {
  lines: StoryLine[]
  translation: ColoredText[]
}

export interface Story {
  id: string
  level: SentenceLevel
  title: string
  paragraphs: Paragraph[]
  /** Where to load the recording of the whole story. */
  sound?: () => Promise<string>
  /** Every different word in the story, once. */
  words: Map<string, ReaderWordInput>
}

type Meanings = Map<string, string>

interface Glossary {
  names: Set<string>
  sections: Map<string, Meanings>
}

// English keeps didn’t in one piece. French splits l’heure, so that heure can be learned by itself.
const WORD: Record<Language, RegExp> = {
  EN: /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu,
  ES: /[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu,
  FR: /[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu,
}
const WITHIN_ENTRY = /^[\s'’]+$/
const LONGEST_ENTRY = 8

const splitWords = (text: string, language: Language) =>
  [...text.matchAll(WORD[language])].map((match) => ({
    key: match[0].toLocaleLowerCase().replace(/’/g, "'"),
    start: match.index,
    end: match.index + match[0].length,
  }))

const entryKey = (text: string, language: Language) => splitWords(text, language).map(({ key }) => key).join(' ')

/** A sentence cut out of a longer quote can have only one of its quote marks. */
function withoutLooseQuotes(sentence: string) {
  let text = sentence
  if (text.split('"').length === 2) text = text.replace('"', '')
  if (text.includes('«') !== text.includes('»')) text = text.replace(/«\s?|\s?»/g, '')
  return text.trim()
}

/** The same word with another meaning counts as another word. */
export const wordKey = ({ word, meaning }: Pick<ReaderWord, 'word' | 'meaning'>) => `${word}\n${meaning}`

function parseMeanings(text: string, language: Language): Glossary {
  const glossary: Glossary = { names: new Set(), sections: new Map() }
  let section = ''
  for (const line of text.split('\n')) {
    const heading = /^\[(.+)\]$/.exec(line)?.[1]
    if (heading) {
      section = heading
      glossary.sections.set(section, new Map())
    } else if (section === 'names') {
      glossary.names.add(line)
    } else if (line) {
      const split = line.indexOf('=')
      glossary.sections.get(section)?.set(entryKey(line.slice(0, split), language), line.slice(split + 1))
    }
  }
  return glossary
}

/** Finds the words to tap. An entry of several words has to be inside one phrase. */
function toPhrases(
  phrases: string[], sentence: string, story: string, language: Language, names: Set<string>, meanings: Meanings,
) {
  return phrases.map((phrase) => {
    const words = splitWords(phrase, language)
    const pieces: Piece[] = []
    let done = 0
    let index = 0
    while (index < words.length) {
      const first = words[index]
      let count = Math.min(LONGEST_ENTRY, words.length - index)
      let meaning: string | undefined
      for (; count > 0; count--) {
        const entry = words.slice(index, index + count)
        const joined = entry.every(
          ({ start }, position) => position === 0 || WITHIN_ENTRY.test(phrase.slice(entry[position - 1].end, start)),
        )
        meaning = joined ? meanings.get(entry.map(({ key }) => key).join(' ')) : undefined
        if (meaning) break
      }
      if (!meaning) {
        index++
        continue
      }
      const { end } = words[index + count - 1]
      const text = phrase.slice(first.start, end)
      if (first.start > done) pieces.push({ text: phrase.slice(done, first.start) })
      const named = words.slice(index, index + count).some(({ key }) => names.has(key))
      pieces.push({
        text,
        word: {
          // Names keep their capital letter.
          word: named ? text : text.toLocaleLowerCase().replace(/’/g, "'"),
          meaning,
          sentence,
          story,
        },
      })
      done = end
      index += count
    }
    if (done < phrase.length) pieces.push({ text: phrase.slice(done) })
    return pieces
  })
}

/** An expression to tap stays in one piece, also when it has more than one color. */
function colorPieces(pieces: Piece[], offset: number, ranges: ColorRange[]): Piece[] {
  let start = offset
  return pieces.flatMap((piece) => {
    const at = start
    start += piece.text.length
    const parts = cutByColor(piece.text, at, ranges)
    if (!piece.word) return parts
    return parts.length === 1 ? { ...piece, color: parts[0].color } : { ...piece, parts }
  })
}

const plainText = (paragraph: string) => splitLines(paragraph).map(({ text }) => text).join(' ')

/** The same file is used from both sides: an English story translated to Spanish, and the other way around. */
async function loadColors(id: string, language: Language) {
  const load = async (from: Language, to: Language) =>
    (await COLORS[`./stories/${id}/colors-${from}-${to}.txt`.toLowerCase()]?.())?.trim().split('\n\n')
  const other = translationOf(language)
  const matches = await load(language, other)
  const reversed = matches ? undefined : await load(other, language)
  return (index: number, text: string, translation: string) => {
    if (reversed) {
      const { left, right } = matchColors(reversed[index] ?? '', translation, text)
      return { text: right, translation: left }
    }
    const { left, right } = matchColors(matches?.[index] ?? '', text, translation)
    return { text: left, translation: right }
  }
}

/** Every story in a language, easiest first. */
export async function loadStories(language: Language): Promise<Story[]> {
  const code = language.toLowerCase()
  const ids = Object.keys(TEXTS)
    .filter((path) => path.endsWith(`/${code}.txt`))
    .map((path) => path.split('/')[2])
    .sort()
  const read = async (id: string, name: string) =>
    (await TEXTS[`./stories/${id}/${name.toLowerCase()}.txt`]()).trim().split('\n\n')
  const glossary = parseMeanings(await MEANINGS[`./stories/meanings-${code}.txt`](), language)

  return Promise.all(
    ids.map(async (id): Promise<Story> => {
      const [[title, ...paragraphs], [, ...translations]] = await Promise.all([
        read(id, language),
        read(id, translationOf(language)),
      ])
      const level = id.split('-')[0]
      const meanings = new Map([...(glossary.sections.get('all') ?? []), ...(glossary.sections.get(level) ?? [])])
      const times = (await TIMINGS[`./stories/${id}/${code}.json`]?.()) ?? {}
      const colorsOf = await loadColors(id, language)
      const parsed = paragraphs.map((paragraph, index) => {
        const translation = plainText(translations[index])
        const colors = colorsOf(index, plainText(paragraph), translation)
        let offset = 0
        const lines = splitLines(paragraph).map(({ text, phrases }) => ({
          phrases: toPhrases(phrases, withoutLooseQuotes(text), id, language, glossary.names, meanings).map(
            (pieces, phrase) => {
              const colored = colorPieces(pieces, offset, colors.text)
              // The space after a phrase isn't part of it.
              offset += phrases[phrase].length + 1
              return colored
            },
          ),
          // After a change to the text, the line has no sound until it is recorded again.
          times: times[text]?.length === phrases.length + 1 ? times[text] : undefined,
        }))
        return { lines, translation: cutByColor(translation, 0, colors.translation) }
      })
      const words = new Map<string, ReaderWordInput>()
      for (const { word } of parsed.flatMap(({ lines }) => lines.flatMap(({ phrases }) => phrases.flat()))) {
        if (word && !words.has(wordKey(word))) words.set(wordKey(word), word)
      }
      return {
        id,
        level: level.toUpperCase() as SentenceLevel,
        title,
        paragraphs: parsed,
        sound: SOUNDS[`./stories/${id}/${code}.mp3`],
        words,
      }
    }),
  )
}
