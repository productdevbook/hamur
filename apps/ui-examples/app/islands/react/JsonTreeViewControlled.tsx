import * as React from 'react'
import { JsonTreeView } from '@hamur/ui-react/json-tree-view'
import { play } from './_play'

const order = {
  id: 'A-1042',
  customer: { name: 'Ada Lovelace', email: 'ada@example.com' },
  address: { city: 'London', geo: { lat: 51.5072, lng: -0.1276 } },
  items: [
    { sku: 'KB-100', name: 'Keyboard', qty: 1, price: 89.5 },
    { sku: 'MS-200', name: 'Mouse', qty: 2, price: 24 },
    { sku: 'CB-300', name: 'Cable', qty: 3, price: 6.25 },
  ],
  paid: true,
  note: null,
}

const initial = ['/customer']

export default function JsonTreeViewControlledExample() {
  const [expanded, setExpanded] = React.useState<string[]>(initial)

  return (
    <div className="stack">
      <div className="json-tree-toolbar">
        <button
          type="button"
          className="button"
          onClick={() => setExpanded(['/address', '/address/geo'])}
        >
          Show the address
        </button>
        <button type="button" className="button" onClick={() => setExpanded([])}>
          Collapse all
        </button>
        <button type="button" className="button" onClick={() => setExpanded(initial)}>
          Reset
        </button>
      </div>
      <p className="json-tree-readout">
        Open: <code>{expanded.length ? expanded.join(', ') : 'nothing'}</code>
      </p>
      <JsonTreeView.Root
        className="json-tree"
        aria-label="Order"
        value={order}
        expanded={expanded}
        onExpandedChange={setExpanded}
        {...play('Root')}
      >
        {(node) => (
          <JsonTreeView.Item node={node} className="json-tree-item" {...play('Item')}>
            <JsonTreeView.ItemContent className="json-tree-row" {...play('ItemContent')}>
              <JsonTreeView.ItemToggle
                keepMounted
                className="json-tree-toggle"
                {...play('ItemToggle')}
              >
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" />
                </svg>
              </JsonTreeView.ItemToggle>
              <JsonTreeView.Key className="json-tree-key" {...play('Key')} />
              {node.key !== null ? ': ' : null}
              <JsonTreeView.Value className="json-tree-value" {...play('Value')} />
              <JsonTreeView.Count className="json-tree-count" {...play('Count')} />
            </JsonTreeView.ItemContent>
            <JsonTreeView.Group {...play('Group')} />
          </JsonTreeView.Item>
        )}
      </JsonTreeView.Root>
    </div>
  )
}
