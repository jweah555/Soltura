/**
 * Records the Reader stories with Speechify, using SPEECHIFY_API_KEY from backend/.env. Each story becomes one MP3 and a
 * file with the time of every phrase. Needs lame. From the frontend folder:
 *
 *   node --experimental-strip-types scripts/record-stories.ts [path to .env]
 *
 * The sound Speechify sends is kept in .story-audio, so running it again only records lines that are new or changed.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { splitLines, type Line, type Timings } from '../src/reader/lines.ts'

const STORIES = new URL('../src/reader/stories/', import.meta.url).pathname
const TAKES = new URL('../.story-audio/', import.meta.url).pathname
const ENV = process.argv[2] ?? new URL('../../backend/.env', import.meta.url).pathname

/** The same voices as the cards. Each story keeps one voice, and the stories take turns. */
const VOICES: Record<string, string[]> = {
  en: ['carly', 'dominic_32'],
  es: ['gabi-agent', 'fidel-agent'],
  fr: ['isabelle-agent', 'romain-agent'],
}
const LOCALES: Record<string, string> = { en: 'en-US', es: 'es-MX', fr: 'fr-FR' }

const RATE = 24_000
/** A fiftieth of a second. */
const WINDOW = RATE / 50
const SPEECH_LEVEL = 0.1
const HIGHEST_PEAK = 0.85
/** The rest is in windows. A silence shorter than this can be part of a word. */
const SHORTEST_PAUSE = 4
const LONGEST_PAUSE = 10
const LONGEST_PAUSE_AT_PUNCTUATION = 30
const BETWEEN_LINES = 30
/** How far Speechify's time for a word can be from the silence before it. */
const NEARBY = 8
/** One request a second on the free plan. */
const REQUEST_GAP_MS = 1050

interface Mark {
  type: string
  start: number
  end: number
  start_time: number
  end_time: number
  chunks?: Mark[]
}

interface Take {
  sound: Int16Array
  words: Mark[]
}

const wordsIn = (marks: Mark | Mark[]): Mark[] =>
  [marks].flat().flatMap((mark) => (mark.chunks ? wordsIn(mark.chunks) : mark.type === 'word' ? [mark] : []))

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

let key = ''
let recorded = 0

async function speak(language: string, voice: string, text: string): Promise<Take> {
  const name = createHash('sha256').update(`${language}\n${voice}\n${text}`).digest('hex').slice(0, 24)
  const file = `${TAKES}${name}.json`
  if (!existsSync(file)) {
    key ||= /^\s*(?:export\s+)?SPEECHIFY_API_KEY=["']?([^"'\s]+)/m.exec(readFileSync(ENV, 'utf8'))?.[1] ?? ''
    if (!key) throw new Error('Add SPEECHIFY_API_KEY to backend/.env first.')
    for (let attempt = 1; ; attempt++) {
      await wait(REQUEST_GAP_MS * 2 ** (attempt - 1))
      const response = await fetch('https://api.speechify.ai/v1/audio/speech', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: text,
          voice_id: voice,
          language: LOCALES[language],
          model: 'simba-3.0',
          output_format: `pcm_${RATE}`,
        }),
      })
      if (response.ok) {
        writeFileSync(file, await response.text())
        recorded++
        break
      }
      const retry = response.status === 429 || response.status >= 500
      if (!retry || attempt === 6) throw new Error(`Speechify: ${response.status} ${await response.text()}`)
    }
  }
  const { audio_data, speech_marks } = JSON.parse(readFileSync(file, 'utf8'))
  const bytes = Uint8Array.from(Buffer.from(audio_data, 'base64'))
  const sound = new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2))
  return { sound, words: wordsIn(speech_marks) }
}

const level = (sound: Int16Array, window: number) => {
  let sum = 0
  for (let i = window * WINDOW; i < (window + 1) * WINDOW; i++) sum += (sound[i] / 32768) ** 2
  return Math.sqrt(sum / WINDOW)
}

/** Makes every line equally loud, and returns which windows have speech in them. */
function evenOut(sound: Int16Array) {
  const levels = Array.from({ length: Math.floor(sound.length / WINDOW) }, (_, window) => level(sound, window))
  const loudest = Math.max(...levels)
  const spoken = levels.filter((value) => value > loudest / 10)
  const average = Math.sqrt(spoken.reduce((sum, value) => sum + value ** 2, 0) / spoken.length)
  const peak = sound.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0) / 32768
  const gain = Math.min(SPEECH_LEVEL / average, HIGHEST_PEAK / peak)
  for (let i = 0; i < sound.length; i++) sound[i] = Math.round(sound[i] * gain)
  return levels.map((value) => value * gain > SPEECH_LEVEL / 20)
}

/** Trims a line, shortens its long pauses, and finds when each phrase starts. Times are in windows. */
function prepare({ text, phrases }: Line, { sound, words }: Take) {
  const spoken = evenOut(sound)
  const first = spoken.indexOf(true)
  const last = spoken.lastIndexOf(true)
  const pauses: { from: number; to: number }[] = []
  for (let window = first, from = first; window <= last; window++) {
    if (!spoken[window]) continue
    if (window - from > SHORTEST_PAUSE) pauses.push({ from, to: window })
    from = window + 1
  }
  const toWindow = (ms: number) => (ms / 1000) * (RATE / WINDOW)

  let offset = 0
  const starts = phrases.map((phrase, index) => {
    const at = offset
    offset += phrase.length + 1
    if (index === 0) return first
    const word = words.find(({ end }) => end > at + phrase.search(/[\p{L}\d]/u))
    if (!word) throw new Error(`No time for “${phrase}” in: ${text}`)
    const start = toWindow(word.start_time)
    // The time Speechify gives a word includes the pause before it.
    const pause = pauses.find(({ from, to }) => from - NEARBY <= start && to + NEARBY / 2 >= start)
    return pause ? pause.to - 1 : start
  })

  const cuts = pauses.flatMap(({ from, to }) => {
    const before = words.findLast(({ start_time }) => toWindow(start_time) < from - 1)
    const next = words.find(({ start_time }) => toWindow(start_time) >= from - NEARBY)
    const around = text.slice(before?.start ?? 0, next?.end ?? text.length)
    const longest = /[,;:.!?…—]/.test(around) ? LONGEST_PAUSE_AT_PUNCTUATION : LONGEST_PAUSE
    const extra = to - from - longest
    return extra > 0 ? [{ from: from + Math.ceil(longest / 2), length: extra }] : []
  })
  const parts: Int16Array[] = []
  const begin = Math.max(0, first - 2)
  let done = begin
  for (const { from, length } of cuts) {
    parts.push(sound.subarray(done * WINDOW, from * WINDOW))
    done = from + length
  }
  const end = Math.min(spoken.length, last + 1 + 6)
  parts.push(sound.subarray(done * WINDOW, end * WINDOW))
  const moved = (time: number) =>
    time - begin - cuts.reduce((sum, { from, length }) => sum + Math.min(length, Math.max(0, time - from)), 0)
  return { parts, times: [...starts, end].map(moved) }
}

function toMp3(sound: Int16Array, file: string) {
  execFileSync(
    'lame',
    ['--quiet', '-r', '-s', String(RATE / 1000), '--bitwidth', '16', '--signed', '--little-endian',
      '-m', 'm', '--cbr', '-b', '48', '-', file],
    { input: new Uint8Array(sound.buffer, sound.byteOffset, sound.byteLength) },
  )
}

mkdirSync(TAKES, { recursive: true })
const ids = readdirSync(STORIES, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name).sort()
for (const [number, id] of ids.entries()) {
  for (const [language, voices] of Object.entries(VOICES)) {
    const [, ...paragraphs] = readFileSync(`${STORIES}${id}/${language}.txt`, 'utf8').trim().split('\n\n')
    const timings: Timings = {}
    const parts: Int16Array[] = []
    let length = 0
    const add = (part: Int16Array) => {
      parts.push(part)
      length += part.length
    }
    for (const line of paragraphs.flatMap(splitLines)) {
      const prepared = prepare(line, await speak(language, voices[number % voices.length], line.text))
      timings[line.text] = prepared.times.map((time) => Number((length / RATE + time / (RATE / WINDOW)).toFixed(2)))
      prepared.parts.forEach(add)
      add(new Int16Array(BETWEEN_LINES * WINDOW))
    }
    const sound = new Int16Array(length)
    parts.reduce((at, part) => (sound.set(part, at), at + part.length), 0)
    toMp3(sound, `${STORIES}${id}/${language}.mp3`)
    writeFileSync(`${STORIES}${id}/${language}.json`, `${JSON.stringify(timings, null, 1)}\n`)
    console.log(`${id} ${language}: ${Object.keys(timings).length} lines, ${Math.round(length / RATE)} seconds`)
  }
}
console.log(`Done. Recorded ${recorded} new lines.`)
