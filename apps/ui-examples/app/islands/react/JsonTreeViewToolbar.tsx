import * as React from 'react'
import { Clipboard } from '@hamur/ui-react/clipboard'
import {
  JsonTreeView,
  formatJsonTreeViewPath,
  getJsonTreeViewContainerIds,
  getJsonTreeViewCopyText,
} from '@hamur/ui-react/json-tree-view'
import type { JsonTreeViewNode } from '@hamur/ui-react/json-tree-view'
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

export default function JsonTreeViewToolbarExample() {
  const [expanded, setExpanded] = React.useState<string[]>(() =>
    getJsonTreeViewContainerIds(order, { depth: 1 }),
  )
  const [focused, setFocused] = React.useState<JsonTreeViewNode | null>(null)

  return (
    <div className="stack">
      <div className="json-tree-toolbar">
        <button
          type="button"
          className="button"
          onClick={() => setExpanded(getJsonTreeViewContainerIds(order))}
        >
          Expand all
        </button>
        <button type="button" className="button" onClick={() => setExpanded([])}>
          Collapse all
        </button>
        <Clipboard.Root
          disabled={!focused}
          value={() => (focused ? getJsonTreeViewCopyText(focused) : '')}
        >
          <Clipboard.Trigger className="button">Copy value</Clipboard.Trigger>
        </Clipboard.Root>
        <Clipboard.Root
          disabled={!focused}
          value={() => (focused ? formatJsonTreeViewPath(focused.path) : '')}
        >
          <Clipboard.Trigger className="button">Copy path</Clipboard.Trigger>
        </Clipboard.Root>
      </div>
      <p className="json-tree-readout">
        Path: <code>{focused ? formatJsonTreeViewPath(focused.path) : 'focus a row'}</code>
      </p>
      <JsonTreeView.Root
        className="json-tree"
        aria-label="Order"
        value={order}
        expanded={expanded}
        onExpandedChange={setExpanded}
        onHighlightChange={setFocused}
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
