import { JsonTreeView } from '@hamur/ui-react/json-tree-view'
import { play } from '../play'

const sample: Record<string, unknown> = {
  string: 'text',
  number: 42,
  boolean: true,
  null: null,
  undefined: undefined,
  bigint: 12345678901234567890n,
  date: new Date(Date.UTC(2026, 10, 13, 10, 30)),
  array: [1, 'two', false],
  object: { nested: { deep: true } },
  empty: {},
}
sample.self = sample

export default function JsonTreeViewTypesExample() {
  return (
    <JsonTreeView.Root
      className="json-tree"
      aria-label="Sample"
      value={sample}
      defaultExpandedDepth={2}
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
  )
}
