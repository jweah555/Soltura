/**
 * Checks the colors that match each story with its translation. Run it after changing a story or a colors file, from the
 * frontend folder:
 *
 *   node --experimental-strip-types scripts/check-colors.ts
 */
import { readdirSync, readFileSync } from 'node:fs'
import { matchColors } from '../src/reader/colors.ts'
import { splitLines } from '../src/reader/lines.ts'

const STORIES = new URL('../src/reader/stories/', import.meta.url).pathname
const read = (path: string) => readFileSync(STORIES + path, 'utf8').trim().split('\n\n')

const letters = (text: string) => text.replace(/[^\p{L}\p{M}\d]/gu, '').length

/** All the words of a paragraph have to be listed, also the ones without a color. */
const listed = (paragraph: string, side: 0 | 1) =>
  letters(paragraph.split('\n').flatMap((line) => line.split(' / ').map((pair) => pair.split('=')[side] ?? '')).join(' '))

let problems = 0
const report = (where: string, problem: string) => {
  problems++
  console.log(`${where}: ${problem}`)
}
for (const id of readdirSync(STORIES, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name).sort()) {
  for (const [from, to] of [['en', 'es'], ['fr', 'en']]) {
    const plain = (language: string) =>
      read(`${id}/${language}.txt`).slice(1).map((paragraph) => splitLines(paragraph).map(({ text }) => text).join(' '))
    const [left, right] = [plain(from), plain(to)]
    const matches = read(`${id}/colors-${from}-${to}.txt`)
    if (matches.length !== left.length) report(`${id} ${from}-${to}`, `${matches.length} paragraphs, the story has ${left.length}`)
    for (const [index, paragraph] of matches.entries()) {
      const where = `${id} ${from}-${to}, paragraph ${index + 1}`
      const found = matchColors(paragraph, left[index] ?? '', right[index] ?? '')
      for (const part of found.missing) report(where, `can’t find “${part}”`)
      for (const [side, text] of [left[index], right[index]].entries()) {
        const difference = letters(text ?? '') - listed(paragraph, side as 0 | 1)
        if (difference !== 0) report(where, `${side === 0 ? from : to}: ${Math.abs(difference)} letters too ${difference > 0 ? 'few' : 'many'}`)
      }
    }
  }
}
console.log(problems === 0 ? 'Every word was found on both sides.' : `${problems} to look at.`)
process.exitCode = problems === 0 ? 0 : 1
