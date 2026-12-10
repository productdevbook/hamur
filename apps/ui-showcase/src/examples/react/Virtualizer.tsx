import * as React from 'react'
import { Virtualizer } from '@hamur/ui-react/virtualizer'
import { play } from '../play'

const levels = ['info', 'warn', 'info', 'error']
const messages = [
  'Build started',
  'Restored 214 files from the cache of the previous run',
  'Tests passed',
  'The bundle grew by 1.2 kB; the largest chunk is still the date picker, which pulls in its calendar grid and the locale tables',
  'Deployed the preview',
  'Retrying the upload after a timeout from the storage service, attempt 2 of 3',
  'Lint found no problems',
]
const entries = Array.from({ length: 10000 }, (_, index) => index + 1)

export default function VirtualizerExample() {
  const [range, setRange] = React.useState({ start: 0, end: 15 })
  return (
    <div className="stack">
      <Virtualizer
        className="virtualizer-list"
        style={{ height: 280 }}
        role="list"
        aria-label="Build log"
        tabIndex={0}
        items={entries}
        estimatedItemHeight={52}
        {...play('Virtualizer', { onRangeChange: setRange })}
      >
        {(entry: number, _index: number, props) => (
          <div {...props} role="listitem" className="virtualizer-row">
            <span className="virtualizer-row-meta">
              #{entry} · {levels[entry % levels.length]}
            </span>
            <span>{messages[entry % messages.length]}</span>
            {entry % 3 === 0 ? (
              <span className="virtualizer-row-meta">Took {(entry % 90) + 10} ms</span>
            ) : null}
          </div>
        )}
      </Virtualizer>
      <p className="muted">
        Rendered rows {range.start + 1} to {range.end} of 10,000
      </p>
    </div>
  )
}
