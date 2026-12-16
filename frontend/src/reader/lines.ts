// Also used by scripts/record-stories.ts, so it can't import anything that needs the browser.

/** Marks where one phrase ends and the next begins. Not shown to the reader. */
const PHRASE_BREAK = ' | '

/** Where one sentence ends and the next begins, also inside quotes. */
const SENTENCE_BREAK = /(?<=[.!?…](?:["”]|\s?»)?)\s+(?=(?:—\s?)?[\p{Lu}"“«¿¡])/u

/** A sentence with its own recording, divided into the phrases that light up one at a time. */
export interface Line {
  text: string
  phrases: string[]
}

export const splitLines = (paragraph: string): Line[] =>
  paragraph.split(SENTENCE_BREAK).map((line) => {
    const phrases = line.split(PHRASE_BREAK)
    return { text: phrases.join(' '), phrases }
  })

/** For each line, when each phrase starts, and then when the last one ends. In seconds. */
export type Timings = Record<string, number[]>
