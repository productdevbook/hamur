import * as React from 'react'
import { Listbox } from '@hamur/ui-react/listbox'
import { play } from './_play'

const results = [
  { value: 'report', label: 'Report.pdf' },
  { value: 'budget', label: 'Budget.xlsx' },
  { value: 'notes', label: 'Notes.txt' },
]

export default function ListboxEmptyExample() {
  const [shown, setShown] = React.useState(false)
  return (
    <div className="field">
      <div id="listbox-results-label" className="listbox-label">
        Results
      </div>
      <Listbox.Root className="listbox" aria-labelledby="listbox-results-label" {...play('Root')}>
        <Listbox.Empty className="listbox-empty" {...play('Empty')}>
          No results
        </Listbox.Empty>
        {shown
          ? results.map((result) => (
              <Listbox.Item
                key={result.value}
                value={result.value}
                className="listbox-item"
                {...play('Item')}
              >
                <Listbox.ItemIndicator
                  className="listbox-item-indicator"
                  {...play('ItemIndicator')}
                >
                  ✓
                </Listbox.ItemIndicator>
                <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
                  {result.label}
                </Listbox.ItemText>
              </Listbox.Item>
            ))
          : null}
      </Listbox.Root>
      <button className="button" type="button" onClick={() => setShown(!shown)}>
        {shown ? 'Remove items' : 'Add items'}
      </button>
    </div>
  )
}
