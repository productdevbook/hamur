import { createSignal, For } from 'solid-js'
import { Composite } from '@hamur/ui-solid/composite'

const rows = [
  ['Top left', 'Top', 'Top right'],
  ['Left', 'Center', 'Right'],
  ['Bottom left', 'Bottom', 'Bottom right'],
]
const cells = rows.flat()

export default function CompositeGridExample() {
  const [align, setAlign] = createSignal(4)
  return (
    <div class="stack">
      <Composite.Root
        class="composite-grid"
        role="grid"
        aria-label="Alignment"
        cols={3}
        loopFocus={false}
        enableHomeAndEndKeys
        defaultHighlightedIndex={4}
        onHighlightedIndexChange={(index) => setAlign(index)}
      >
        <For each={rows}>
          {(row, r) => (
            <div class="composite-row" role="row">
              <For each={row}>
                {(cell, c) => (
                  <Composite.Item
                    class="composite-cell"
                    role="gridcell"
                    aria-label={cell}
                    aria-selected={align() === r() * 3 + c() ? 'true' : 'false'}
                  />
                )}
              </For>
            </div>
          )}
        </For>
      </Composite.Root>
      <p class="muted">Alignment: {cells[align()]}</p>
    </div>
  )
}
