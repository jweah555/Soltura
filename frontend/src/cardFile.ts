import type { CardInput } from './types'

const MAX_LENGTH = 2000
const NAMED_SEPARATORS: Record<string, string> = {
  tab: '\t',
  comma: ',',
  semicolon: ';',
  space: ' ',
  pipe: '|',
  colon: ':',
}
const NUMBER = /^\d+([.,]\d+)?\.?$/
const MARKUP = /<\/?[a-z][^>]*>|&(#\d+|#x[\da-f]+|[a-z]+);/i
const CLOZE = /\{\{c\d+::/

export interface CardFile {
  rows: string[][]
  html: boolean
  names: string[]
  typeColumn: number | null
  types: { name: string; count: number }[]
  hiddenColumns: number[]
}

export interface Column {
  index: number
  label: string
  numeric: boolean
}

export interface Selection {
  front: number
  back: number
  order: number | null
}

export interface PreparedCards {
  cards: CardInput[]
  incomplete: number
  tooLong: number
  cloze: number
  repeated: number
}

export function readCardFile(source: string): CardFile {
  let text = source.replace(/^﻿/, '')
  const headers = new Map<string, string>()
  let match: RegExpMatchArray | null
  while ((match = text.match(/^#([a-z ]+):([^\r\n]*)(\r?\n|$)/i))) {
    headers.set(match[1].toLowerCase(), match[2])
    text = text.slice(match[0].length)
  }

  const separator = findSeparator(headers.get('separator'), text)
  const rows = parseRows(text, separator).filter((row) => row.some((cell) => cell.trim()))
  const column = (header: string) => {
    const value = Number(headers.get(header))
    return value > 0 ? value - 1 : null
  }
  const typeColumn = column('notetype column')
  const counts = new Map<string, number>()
  if (typeColumn !== null) {
    for (const row of rows) counts.set(row[typeColumn], (counts.get(row[typeColumn]) ?? 0) + 1)
  }

  return {
    rows,
    html: headers.get('html')?.trim() !== 'false',
    names: headers.get('columns')?.split(separator) ?? [],
    typeColumn,
    types: [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    hiddenColumns: [column('guid column'), typeColumn, column('deck column'), column('tags column')].filter(
      (index) => index !== null,
    ),
  }
}

function findSeparator(header: string | undefined, text: string) {
  if (header) return NAMED_SEPARATORS[header.trim().toLowerCase()] ?? header
  const firstLine = text.split('\n', 1)[0]
  return ['\t', ';', ','].find((separator) => firstLine.includes(separator)) ?? '\t'
}

export function parseRows(text: string, separator: string) {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let cellStart = true

  for (let index = 0; index < text.length; index++) {
    const character = text[index]
    if (quoted) {
      if (character !== '"') cell += character
      else if (text[index + 1] === '"') {
        cell += '"'
        index++
      } else quoted = false
    } else if (character === '"' && cellStart) {
      quoted = true
      cellStart = false
    } else if (character === separator) {
      row.push(cell)
      cell = ''
      cellStart = true
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      cellStart = true
    } else {
      cell += character
      cellStart = false
    }
  }
  if (cell || row.length > 0) rows.push([...row, cell])
  return rows
}

export function rowsOfType(file: CardFile, type: string | null) {
  const { typeColumn } = file
  return type === null || typeColumn === null ? file.rows : file.rows.filter((row) => row[typeColumn] === type)
}

export function findColumns(file: CardFile, rows: string[][]): Column[] {
  const width = rows.reduce((widest, row) => Math.max(widest, row.length), 0)
  const columns: Column[] = []
  for (let index = 0; index < width; index++) {
    if (file.hiddenColumns.includes(index)) continue
    const values = rows.map((row) => row[index]?.trim()).filter(Boolean)
    if (values.length === 0) continue
    const samples = values.slice(0, 3).map((value) => shorten(cleanText(value, file.html)))
    columns.push({
      index,
      label: file.names[index] || samples.join(' / '),
      numeric: values.length > rows.length / 2 && values.every((value) => NUMBER.test(value)),
    })
  }
  return columns
}

function shorten(value: string) {
  return value.length > 24 ? `${value.slice(0, 23)}…` : value
}

export function defaultSelection(columns: Column[]): Selection | null {
  const text = columns.filter((column) => !column.numeric)
  if (text.length < 2) return null
  return {
    front: text[0].index,
    back: text[1].index,
    order: columns.find((column) => column.numeric)?.index ?? null,
  }
}

export function prepareCards(file: CardFile, rows: string[][], { front, back, order }: Selection): PreparedCards {
  const result: PreparedCards = { cards: [], incomplete: 0, tooLong: 0, cloze: 0, repeated: 0 }
  const seen = new Set<string>()
  const ordered = order === null ? rows : rows.toSorted((a, b) => rank(a[order]) - rank(b[order]))

  for (const row of ordered) {
    const card = { front: cleanText(row[front] ?? '', file.html), back: cleanText(row[back] ?? '', file.html) }
    const key = `${card.front}\n${card.back}`
    if (!card.front || !card.back) result.incomplete++
    else if (CLOZE.test(key)) result.cloze++
    else if (card.front.length > MAX_LENGTH || card.back.length > MAX_LENGTH) result.tooLong++
    else if (seen.has(key)) result.repeated++
    else {
      seen.add(key)
      result.cards.push(card)
    }
  }
  return result
}

function rank(value: string | undefined) {
  const trimmed = value?.trim()
  return trimmed ? parseFloat(trimmed.replace(',', '.')) : Number.MAX_VALUE
}

export function cleanText(value: string, html: boolean) {
  let text = value.replace(/\[sound:[^\]]*\]/g, ' ')
  if (html && MARKUP.test(text)) {
    const spaced = text.replace(/<(br|\/?div|\/?p|\/?li)\b[^>]*>/gi, ' ')
    text = new DOMParser().parseFromString(spaced, 'text/html').body.textContent ?? ''
  }
  return text
    .replaceAll('\0', '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[•·]\s+/, '')
}
