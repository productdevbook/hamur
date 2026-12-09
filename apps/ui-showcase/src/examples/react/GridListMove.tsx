import * as React from 'react'
import { GridList } from '@hamur/ui-react/grid-list'
import { play } from '../play'

const labels: Record<string, string> = {
  intro: 'Intro',
  river: 'River Song',
  night: 'Night Drive',
  morning: 'Morning Light',
  outro: 'Outro',
}

interface Move {
  items: string[]
  target: string
  position: 'before' | 'after'
}

/** The app applies a move to its own data: the moved rows out, then in before or after the target. */
function applyMove(order: string[], { items, target, position }: Move) {
  const rest = order.filter((value) => !items.includes(value))
  const index = rest.indexOf(target) + (position === 'after' ? 1 : 0)
  return [...rest.slice(0, index), ...items, ...rest.slice(index)]
}

export default function GridListMoveExample() {
  const [order, setOrder] = React.useState(Object.keys(labels))
  return (
    <div className="stack">
      <GridList.Root
        className="grid-list"
        aria-label="Playlist"
        allowMove
        {...play('Root', {
          onItemMove: (move: Move) => setOrder((previous) => applyMove(previous, move)),
        })}
      >
        {order.map((value, index) => (
          <GridList.Item key={value} value={value} className="grid-list-item" {...play('Item')}>
            <GridList.ItemContent className="grid-list-cell" {...play('ItemContent')}>
              <GridList.ItemHandle className="grid-list-handle" {...play('ItemHandle')}>
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 3.5h.01M10 3.5h.01M6 8h.01M10 8h.01M6 12.5h.01M10 12.5h.01" />
                </svg>
              </GridList.ItemHandle>
              <span className="grid-list-number">{index + 1}</span>
              <GridList.ItemText className="grid-list-text" {...play('ItemText')}>
                {labels[value]}
              </GridList.ItemText>
            </GridList.ItemContent>
          </GridList.Item>
        ))}
      </GridList.Root>
      <p className="muted">
        Drag a row by its handle, or press Ctrl+X on it, move and press Ctrl+V.
      </p>
    </div>
  )
}
