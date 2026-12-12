import { useQueryClient } from '@tanstack/react-query'
import { FileUp } from 'lucide-react'
import { useMemo, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import {
  defaultSelection,
  findColumns,
  prepareCards,
  readCardFile,
  rowsOfType,
  type CardFile,
  type PreparedCards,
  type Selection,
} from '../cardFile'
import { LANGUAGE_NAMES, type Language } from '../types'
import { ErrorMessage } from './ErrorMessage'

const BATCH_SIZE = 1000
const PREVIEW_SIZE = 5

interface Target {
  language: Language
  openDeck: () => Promise<number>
  blocked?: boolean
}

interface Props extends Target {
  children?: ReactNode
  onFile?: (name: string) => void
}

export function CardImporter({ children, onFile, ...target }: Props) {
  const [file, setFile] = useState<{ name: string; content: CardFile } | null>(null)
  const [error, setError] = useState<Error | null>(null)

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0]
    event.target.value = ''
    if (!chosen) return
    setFile(null)
    setError(null)
    const text = await chosen.text()
    if (text.startsWith('PK')) {
      setError(new Error('That’s an Anki package. In Anki, export again as “Notes in Plain Text (.txt)”.'))
      return
    }
    const content = readCardFile(text)
    if (content.rows.length === 0) {
      setError(new Error('There are no cards in that file.'))
      return
    }
    onFile?.(chosen.name)
    setFile({ name: chosen.name, content })
  }

  return (
    <>
      <section className="panel">
        <h2>{file ? file.name : 'Choose a file'}</h2>
        <p className="muted">
          {file
            ? `${file.content.rows.length.toLocaleString()} rows found.`
            : 'In Anki, use File, Export, then “Notes in Plain Text (.txt)”. Tab or comma separated lists work too.'}
        </p>
        <label className={`button file-button ${file ? '' : 'primary'}`}>
          <FileUp aria-hidden size={18} />
          {file ? 'Choose another file' : 'Choose file'}
          <input type="file" accept=".txt,.csv,.tsv,text/plain" onChange={chooseFile} />
        </label>
        <ErrorMessage error={error} />
      </section>
      {file && children}
      {file && <ImportOptions file={file.content} {...target} />}
    </>
  )
}

interface OptionsProps extends Target {
  file: CardFile
}

function ImportOptions({ file, ...target }: OptionsProps) {
  const [type, setType] = useState(file.types[0]?.name ?? null)
  const rows = useMemo(() => rowsOfType(file, type), [file, type])
  const columns = useMemo(() => findColumns(file, rows), [file, rows])
  const [choice, setChoice] = useState<Selection | null>(null)
  const selection = useMemo(() => choice ?? defaultSelection(columns), [choice, columns])
  const prepared = useMemo(
    () => (selection ? prepareCards(file, rows, selection) : null),
    [file, rows, selection],
  )
  const numeric = columns.filter((column) => column.numeric)

  const update = (change: Partial<Selection>) => {
    if (selection) setChoice({ ...selection, ...change })
  }

  return (
    <>
      <section className="panel">
        <h2>Match the columns</h2>
        <div className="import-options">
          {file.types.length > 1 && (
            <label className="wide">
              Card type
              <select
                value={type ?? ''}
                onChange={(event) => {
                  setType(event.target.value)
                  setChoice(null)
                }}
              >
                {file.types.map(({ name, count }) => (
                  <option key={name} value={name}>{name} ({count.toLocaleString()})</option>
                ))}
              </select>
            </label>
          )}
          {selection ? (
            <>
              {(['front', 'back'] as const).map((side) => (
                <label key={side}>
                  {side === 'front' ? 'Front' : 'Back'}
                  <select value={selection[side]} onChange={(event) => update({ [side]: Number(event.target.value) })}>
                    {columns.map(({ index, label }) => <option key={index} value={index}>{label}</option>)}
                  </select>
                </label>
              ))}
              {numeric.length > 0 && (
                <label className="wide">
                  Study order
                  <select
                    value={selection.order ?? ''}
                    onChange={(event) => update({ order: event.target.value === '' ? null : Number(event.target.value) })}
                  >
                    {numeric.map(({ index, label }) => (
                      <option key={index} value={index}>By number, lowest first ({label})</option>
                    ))}
                    <option value="">Same order as the file</option>
                  </select>
                </label>
              )}
            </>
          ) : (
            <p className="error">These rows need at least two columns: one for the front and one for the back.</p>
          )}
        </div>
      </section>
      {prepared && (
        <ImportPreview
          key={`${type}-${selection?.front}-${selection?.back}-${selection?.order}`}
          prepared={prepared}
          {...target}
        />
      )}
    </>
  )
}

interface PreviewProps extends Target {
  prepared: PreparedCards
}

function ImportPreview({ prepared, language, openDeck, blocked }: PreviewProps) {
  const { cards } = prepared
  const queryClient = useQueryClient()
  const [deckId, setDeckId] = useState<number | null>(null)
  const [sent, setSent] = useState(0)
  const [added, setAdded] = useState(0)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const finished = cards.length > 0 && sent >= cards.length
  const skipped = skippedReasons(prepared)

  async function start() {
    setImporting(true)
    setError(null)
    try {
      const id = await openDeck()
      setDeckId(id)
      for (let position = sent; position < cards.length; position += BATCH_SIZE) {
        const batch = cards.slice(position, position + BATCH_SIZE)
        const result = await api.importCards(id, batch)
        setAdded((total) => total + result.added)
        setSent(position + batch.length)
      }
    } catch (cause) {
      setError(cause as Error)
    } finally {
      setImporting(false)
      void queryClient.invalidateQueries({ queryKey: ['cards'] })
      void queryClient.invalidateQueries({ queryKey: ['progress'] })
    }
  }

  if (finished) {
    const existing = cards.length - added
    return (
      <section className="panel" role="status">
        <h2>{added.toLocaleString()} {added === 1 ? 'card' : 'cards'} added</h2>
        {existing > 0 && <p className="muted">{existing.toLocaleString()} were already in this deck.</p>}
        <Link to={`/cards/decks/${deckId}`} className="button primary">Go to deck</Link>
      </section>
    )
  }

  return (
    <section className="panel">
      <h2>Check the first few cards</h2>
      <p className="muted">Fronts are in bold. This deck is for {LANGUAGE_NAMES[language]}.</p>
      <ul className="rows">
        {cards.slice(0, PREVIEW_SIZE).map((card) => (
          <li key={`${card.front}\n${card.back}`} className="preview-row">
            <span className="card-front">{card.front}</span>
            <span className="card-back">{card.back}</span>
          </li>
        ))}
      </ul>
      {skipped && <p className="muted skipped">Skipping {skipped}.</p>}
      {(importing || sent > 0) && (
        <progress aria-label="Import progress" value={sent} max={cards.length} />
      )}
      <button type="button" className="primary" disabled={importing || blocked || cards.length === 0} onClick={start}>
        {importing
          ? `Importing ${sent.toLocaleString()} of ${cards.length.toLocaleString()}…`
          : sent > 0
            ? 'Continue importing'
            : `Import ${cards.length.toLocaleString()} cards`}
      </button>
      <ErrorMessage error={error} />
    </section>
  )
}

function skippedReasons({ incomplete, tooLong, cloze, repeated }: PreparedCards) {
  return [
    [incomplete, 'with an empty side'],
    [repeated, 'repeated'],
    [tooLong, 'over 2,000 characters'],
    [cloze, 'fill-in-the-blank'],
  ]
    .filter(([count]) => Number(count) > 0)
    .map(([count, reason]) => `${count.toLocaleString()} ${reason}`)
    .join(', ')
}
