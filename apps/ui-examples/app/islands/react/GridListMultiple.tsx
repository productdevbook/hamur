import * as React from 'react'
import { GridList } from '@hamur/ui-react/grid-list'
import { play } from './_play'

const people = [
  { value: 'ada', name: 'Ada Lovelace', email: 'ada@example.com' },
  { value: 'grace', name: 'Grace Hopper', email: 'grace@example.com' },
  { value: 'alan', name: 'Alan Turing', email: 'alan@example.com', away: true },
  { value: 'katherine', name: 'Katherine Johnson', email: 'katherine@example.com' },
  { value: 'edsger', name: 'Edsger Dijkstra', email: 'edsger@example.com' },
]

export default function GridListMultipleExample() {
  const [value, setValue] = React.useState<string[]>(['ada'])
  return (
    <div className="stack">
      <GridList.Root
        className="grid-list"
        aria-label="Recipients"
        selectable
        multiple
        value={value}
        {...play('Root', { onValueChange: setValue })}
      >
        {people.map((person) => (
          <GridList.Item
            key={person.value}
            value={person.value}
            disabled={person.away}
            className="grid-list-item"
            {...play('Item')}
          >
            <GridList.ItemContent className="grid-list-cell" {...play('ItemContent')}>
              <GridList.ItemIndicator
                keepMounted
                className="grid-list-check"
                {...play('ItemIndicator')}
              >
                <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                  <path d="M3 8.5l3.5 3.5 6.5-8" />
                </svg>
              </GridList.ItemIndicator>
              <span className="grid-list-body">
                <GridList.ItemText className="grid-list-text" {...play('ItemText')}>
                  {person.name}
                </GridList.ItemText>
                <GridList.ItemDescription
                  className="grid-list-description"
                  {...play('ItemDescription')}
                >
                  {person.away ? 'Away until Monday' : person.email}
                </GridList.ItemDescription>
              </span>
            </GridList.ItemContent>
          </GridList.Item>
        ))}
      </GridList.Root>
      <p className="muted">Selected: {value.join(', ') || 'none'}</p>
    </div>
  )
}
