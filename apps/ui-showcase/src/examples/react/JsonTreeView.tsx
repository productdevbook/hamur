import { JsonTreeView } from '@hamur/ui-react/json-tree-view'
import { play } from '../play'

const profile = {
  id: 4821,
  name: 'Ada Lovelace',
  active: true,
  roles: ['admin', 'editor'],
  address: { city: 'London', country: 'GB', geo: { lat: 51.5072, lng: -0.1276 } },
  manager: null,
}

export default function JsonTreeViewExample() {
  return (
    <JsonTreeView.Root
      className="json-tree"
      aria-label="Profile"
      value={profile}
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
