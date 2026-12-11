import { JsonTreeView } from '@hamur/ui-react/json-tree-view'
import { play } from './_play'

const directory = {
  users: Array.from({ length: 5000 }, (_, index) => ({ id: index + 1, name: `User ${index + 1}` })),
}

export default function JsonTreeViewVirtualizedExample() {
  return (
    <JsonTreeView.Root
      className="json-tree json-tree-scroll json-tree-virtual"
      aria-label="Directory"
      value={directory}
      virtualized
      rangeThreshold={Infinity}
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
