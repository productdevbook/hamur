import { createSignal, For } from 'solid-js'
import { GridList } from '@hamur/ui-solid/grid-list'
import { play } from './_play'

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
  const [order, setOrder] = createSignal(Object.keys(labels))
  return (
    <div class="stack">
      <GridList.Root
        class="grid-list"
        aria-label="Playlist"
        allowMove
        {...play('Root', {
          onItemMove: (move: Move) => setOrder((previous) => applyMove(previous, move)),
        })}
      >
        <For each={order()}>
          {(value, index) => (
            <GridList.Item value={value} class="grid-list-item" {...play('Item')}>
              <GridList.ItemContent class="grid-list-cell" {...play('ItemContent')}>
                <GridList.ItemHandle class="grid-list-handle" {...play('ItemHandle')}>
                  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                    <path d="M6 3.5h.01M10 3.5h.01M6 8h.01M10 8h.01M6 12.5h.01M10 12.5h.01" />
                  </svg>
                </GridList.ItemHandle>
                <span class="grid-list-number">{index() + 1}</span>
                <GridList.ItemText class="grid-list-text" {...play('ItemText')}>
                  {labels[value]}
                </GridList.ItemText>
              </GridList.ItemContent>
            </GridList.Item>
          )}
        </For>
      </GridList.Root>
      <p class="muted">Drag a row by its handle, or press Ctrl+X on it, move and press Ctrl+V.</p>
    </div>
  )
}
