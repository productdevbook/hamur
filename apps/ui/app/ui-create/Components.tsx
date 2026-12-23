/** The cards of the previews, and every styled component in the theme, found by name. */
import { useMemo, useState, type RefObject } from 'react'
import { Button } from '@hamur/ui/react/button'
import { frameworks } from '../../../ui-showcase/src/shared'
import { UiMount } from '../components/UiExample'
import { hasUiExample } from '../lib/ui-examples'
import { CARDS } from './cards'

const REACT = frameworks.find(({ id }) => id === 'react')!

/** Cards in columns; a card of components copies their command. */
export function CardWall({
  cards,
  onCopy,
}: {
  cards: typeof CARDS
  onCopy: (names: string[]) => void
}) {
  return (
    <div className="uc-wall">
      {cards.map(({ names, label, Card }) => (
        <section key={label ?? names.join()} className="uc-card">
          {label ? (
            <p className="uc-card-name">{label}</p>
          ) : (
            <button
              type="button"
              className="uc-card-name"
              title="Copy the add command"
              onClick={() => onCopy(names)}
            >
              {names.join(' · ')}
              <span>Copy command</span>
            </button>
          )}
          <Card />
        </section>
      ))}
    </div>
  )
}

/** A component's own preview, in React, then the cards that have it. */
export function Components({
  items,
  finder,
  onCopy,
}: {
  items: { name: string; title: string }[]
  finder: RefObject<HTMLInputElement | null>
  onCopy: (names: string[]) => void
}) {
  const [text, setText] = useState('')
  const [picked, setPicked] = useState('card')
  const shown = useMemo(() => items.filter(({ name }) => hasUiExample('react', name)), [items])
  const find = (query: string) => {
    const q = query.trim().toLowerCase()
    return q ? shown.filter(({ title }) => title.toLowerCase().includes(q)) : shown
  }
  const found = find(text)
  const item = shown.find(({ name }) => name === picked) ?? shown[0]
  const used = CARDS.filter((card) => card.names.includes(item.name))
  return (
    <div className="uc-finder">
      <div className="uc-list">
        <input
          ref={finder}
          type="search"
          className="uc-input"
          value={text}
          aria-label="Find a component"
          placeholder="Find a component"
          autoComplete="off"
          onChange={(event) => {
            const query = event.currentTarget.value
            setText(query)
            const first = query.trim() && find(query)[0]
            if (first) setPicked(first.name)
          }}
        />
        <p role="status" className="sr">
          {found.length ? `${found.length} found` : 'None by that name.'}
        </p>
        <ul>
          {found.map(({ name, title }) => (
            <li key={name}>
              <button
                type="button"
                aria-pressed={name === item.name}
                onClick={() => setPicked(name)}
              >
                {title}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="uc-found" data-ui-create-component={item.name}>
        <div className="uc-component">
          <UiMount key={item.name} fw={REACT} id={item.name} />
        </div>
        <Button variant="outline" onClick={() => onCopy([item.name])}>
          Copy the {item.title} command
        </Button>
        {used.length > 0 && <CardWall cards={used} onCopy={onCopy} />}
      </div>
    </div>
  )
}
