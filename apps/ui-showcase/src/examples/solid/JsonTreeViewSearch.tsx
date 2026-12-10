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

export default function JsonTreeViewSearchExample() {
  const [query, setQuery] = createSignal('')
  const [count, setCount] = createSignal(0)

  return (
    <div class="stack">
      <div class="row">
        <input
          class="input"
          type="search"
          aria-label="Search the order"
          placeholder="Search keys and values"
          value={query()}
          onInput={(event) => setQuery(event.currentTarget.value)}
        />
      </div>
      <p class="json-tree-readout">
        {query() ? `${count()} ${count() === 1 ? 'match' : 'matches'}` : 'Type to search'}
      </p>
      <JsonTreeView.Root
        class="json-tree"
        aria-label="Order"
        value={order}
        query={query()}
        onMatchCountChange={(next: number) => setCount(next)}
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
