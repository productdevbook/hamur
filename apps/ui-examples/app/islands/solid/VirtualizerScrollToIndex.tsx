import { createSignal, For } from 'solid-js'
import { Virtualizer, type VirtualizerActions } from '@hamur/ui-solid/virtualizer'

type Align = 'auto' | 'start' | 'center' | 'end'

const aligns: Align[] = ['auto', 'start', 'center', 'end']
const COUNT = 10000
const rows = Array.from({ length: COUNT }, (_, index) => index)
const notes = ['', 'A second line of detail for this row.', '']

export default function VirtualizerScrollToIndexExample() {
  const actionsRef: { current: VirtualizerActions | null } = { current: null }
  const [index, setIndex] = createSignal(5000)
  const [align, setAlign] = createSignal<Align>('start')
  const [range, setRange] = createSignal({ start: 0, end: 15 })
  return (
    <div class="stack">
      <div class="virtualizer-controls">
        <label class="field">
          Row
          <input
            class="input"
            type="number"
            min={0}
            max={COUNT - 1}
            value={index()}
            onInput={(event) =>
              setIndex(Math.min(COUNT - 1, Math.max(0, Number(event.currentTarget.value) || 0)))
            }
          />
        </label>
        <label class="field">
          Align
          <select class="input" onChange={(event) => setAlign(event.currentTarget.value as Align)}>
            <For each={aligns}>
              {(value) => (
                <option value={value} selected={value === align()}>
                  {value}
                </option>
              )}
            </For>
          </select>
        </label>
        <button
          class="button"
          type="button"
          onClick={() => actionsRef.current?.scrollToIndex(index(), { align: align() })}
        >
          Scroll
        </button>
      </div>
      <Virtualizer
        class="virtualizer-list"
        style={{ height: '280px' }}
        role="list"
        aria-label="Rows"
        tabindex={0}
        items={rows}
        estimatedItemHeight={40}
        actionsRef={actionsRef}
        onRangeChange={setRange}
      >
        {(row: number, _index: number, props) => (
          <div {...props} role="listitem" class="virtualizer-row" data-row={row}>
            <span>Row {row}</span>
            {notes[row % notes.length] ? (
              <span class="virtualizer-row-meta">{notes[row % notes.length]}</span>
            ) : null}
          </div>
        )}
      </Virtualizer>
      <p class="muted">
        Rendered rows {range().start} to {range().end - 1}
      </p>
    </div>
  )
}
