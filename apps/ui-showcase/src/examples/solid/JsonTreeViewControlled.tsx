import { createSignal } from 'solid-js'
import { JsonTreeView } from '@hamur/ui-solid/json-tree-view'
import { play } from '../play'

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
  const [expanded, setExpanded] = createSignal<string[]>(initial)

  return (
    <div class="stack">
      <div class="json-tree-toolbar">
        <button
          type="button"
          class="button"
          onClick={() => setExpanded(['/address', '/address/geo'])}
        >
          Show the address
        </button>
        <button type="button" class="button" onClick={() => setExpanded([])}>
          Collapse all
        </button>
        <button type="button" class="button" onClick={() => setExpanded(initial)}>
          Reset
        </button>
      </div>
      <p class="json-tree-readout">
        Open: <code>{expanded().length ? expanded().join(', ') : 'nothing'}</code>
      </p>
      <JsonTreeView.Root
        class="json-tree"
        aria-label="Order"
        value={order}
        expanded={expanded()}
        onExpandedChange={(next: string[]) => setExpanded(next)}
        {...play('Root')}
      >
        {(node) => (
          <JsonTreeView.Item node={node} class="json-tree-item" {...play('Item')}>
            <JsonTreeView.ItemContent class="json-tree-row" {...play('ItemContent')}>
              <JsonTreeView.ItemToggle keepMounted class="json-tree-toggle" {...play('ItemToggle')}>
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" />
                </svg>
              </JsonTreeView.ItemToggle>
              <JsonTreeView.Key class="json-tree-key" {...play('Key')} />
              {node.key !== null ? ': ' : null}
              <JsonTreeView.Value class="json-tree-value" {...play('Value')} />
              <JsonTreeView.Count class="json-tree-count" {...play('Count')} />
            </JsonTreeView.ItemContent>
            <JsonTreeView.Group {...play('Group')} />
          </JsonTreeView.Item>
        )}
      </JsonTreeView.Root>
    </div>
  )
}
