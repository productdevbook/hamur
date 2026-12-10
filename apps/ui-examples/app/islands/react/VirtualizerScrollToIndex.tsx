import * as React from 'react'
import { Virtualizer, type VirtualizerActions } from '@hamur/ui-react/virtualizer'

type Align = 'auto' | 'start' | 'center' | 'end'

const COUNT = 10000
const rows = Array.from({ length: COUNT }, (_, index) => index)
const notes = ['', 'A second line of detail for this row.', '']

export default function VirtualizerScrollToIndexExample() {
  const actionsRef = React.useRef<VirtualizerActions | null>(null)
  const [index, setIndex] = React.useState(5000)
  const [align, setAlign] = React.useState<Align>('start')
  const [range, setRange] = React.useState({ start: 0, end: 15 })
  return (
    <div className="stack">
      <div className="virtualizer-controls">
        <label className="field">
          Row
          <input
            className="input"
            type="number"
            min={0}
            max={COUNT - 1}
            value={index}
            onChange={(event) =>
              setIndex(Math.min(COUNT - 1, Math.max(0, Number(event.target.value) || 0)))
            }
          />
        </label>
        <label className="field">
          Align
          <select
            className="input"
            value={align}
            onChange={(event) => setAlign(event.target.value as Align)}
          >
            <option value="auto">auto</option>
            <option value="start">start</option>
            <option value="center">center</option>
            <option value="end">end</option>
          </select>
        </label>
        <button
          className="button"
          type="button"
          onClick={() => actionsRef.current?.scrollToIndex(index, { align })}
        >
          Scroll
        </button>
      </div>
      <Virtualizer
        className="virtualizer-list"
        style={{ height: 280 }}
        role="list"
        aria-label="Rows"
        tabIndex={0}
        items={rows}
        estimatedItemHeight={40}
        actionsRef={actionsRef}
        onRangeChange={setRange}
      >
        {(row: number, _index: number, props) => (
          <div {...props} role="listitem" className="virtualizer-row" data-row={row}>
            <span>Row {row}</span>
            {notes[row % notes.length] ? (
              <span className="virtualizer-row-meta">{notes[row % notes.length]}</span>
            ) : null}
          </div>
        )}
      </Virtualizer>
      <p className="muted">
        Rendered rows {range.start} to {range.end - 1}
      </p>
    </div>
  )
}
