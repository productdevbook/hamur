import * as React from 'react'
import { Composite } from '@hamur/ui-react/composite'

const rows = [
  ['Top left', 'Top', 'Top right'],
  ['Left', 'Center', 'Right'],
  ['Bottom left', 'Bottom', 'Bottom right'],
]
const cells = rows.flat()

export default function CompositeGridExample() {
  const [align, setAlign] = React.useState(4)
  return (
    <div className="stack">
      <Composite.Root
        className="composite-grid"
        role="grid"
        aria-label="Alignment"
        cols={3}
        loopFocus={false}
        enableHomeAndEndKeys
        defaultHighlightedIndex={4}
        onHighlightedIndexChange={(index) => setAlign(index)}
      >
        {rows.map((row, r) => (
          <div key={r} className="composite-row" role="row">
            {row.map((cell, c) => (
              <Composite.Item
                key={cell}
                className="composite-cell"
                role="gridcell"
                aria-label={cell}
                aria-selected={align === r * 3 + c}
              />
            ))}
          </div>
        ))}
      </Composite.Root>
      <p className="muted">Alignment: {cells[align]}</p>
    </div>
  )
}
