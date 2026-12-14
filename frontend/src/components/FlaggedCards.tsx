import { useDecks, useFlaggedCards } from '../queries'
import { AudioButton } from './AudioButton'
import { FlagButton } from './FlagButton'

export function FlaggedCards() {
  const flags = useFlaggedCards()
  const decks = useDecks()
  if (!flags.data?.length) return null
  return (
    <section className="panel">
      <h2>Flagged cards</h2>
      <p className="muted">Cards you marked as having a problem. Press the flag to take one off the list.</p>
      <ul className="rows">
        {flags.data.map((card) => {
          const deck = decks.data?.find(({ id }) => id === card.deckId)
          return (
            <li key={card.id} className="card-row">
              <span className="card-front" lang={deck?.language.toLowerCase()}>{card.front}</span>
              <span className="card-back">{card.back}</span>
              <span className="actions">
                {card.audioId && <AudioButton key={card.audioId} audioId={card.audioId} inList />}
                <FlagButton card={card} />
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
