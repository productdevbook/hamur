import { useState } from 'react'
import type { MouseEvent } from 'react'
import { LinkCard } from '@hamur/ui-react/link-card'
import { play } from './_play'

const CARDS = [
  {
    id: 'tides',
    title: 'Reading a tide table',
    text: 'Heights are measured from chart datum, so a low figure can still leave water over the bar.',
    author: 'Nermin Aydın',
    reads: [3, 5, 4, 7, 9],
  },
  {
    id: 'sourdough',
    title: 'A starter that survives a holiday',
    text: 'Feed it, chill it and leave it alone: ten days in the fridge do it no harm.',
    author: 'Jonas Weber',
    reads: [2, 2, 4, 5, 6],
  },
]

const stay = (event: MouseEvent) => event.preventDefault()

export default function LinkCardExample() {
  const [saved, setSaved] = useState<string[]>([])
  return (
    <ul className="link-card-list">
      {CARDS.map((card) => (
        <LinkCard.Root key={card.id} className="link-card" render={<li />} {...play('Root')}>
          <span className="link-card-media" aria-hidden="true" />
          <h3 className="link-card-title">
            <LinkCard.Link className="link-card-link" href={`#${card.id}`} {...play('Link')}>
              {card.title}
            </LinkCard.Link>
          </h3>
          <p className="link-card-text">{card.text}</p>
          <div
            className="link-card-chart"
            role="img"
            aria-label="Reads this week, rising"
            onClick={stay}
            onAuxClick={stay}
          >
            {card.reads.map((value, day) => (
              <span key={day} style={{ height: `${value * 10}%` }} />
            ))}
          </div>
          <div className="link-card-actions">
            <a className="link-card-author" href={`#${card.id}-author`}>
              {card.author}
            </a>
            <button
              type="button"
              className="button"
              aria-pressed={saved.includes(card.id)}
              onClick={() =>
                setSaved((ids) =>
                  ids.includes(card.id) ? ids.filter((id) => id !== card.id) : [...ids, card.id],
                )
              }
            >
              Save
            </button>
          </div>
        </LinkCard.Root>
      ))}
    </ul>
  )
}
