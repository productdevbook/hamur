import {
  JsonTreeView,
  JsonTreeViewCount,
  JsonTreeViewGroup,
  JsonTreeViewItem,
  JsonTreeViewItemContent,
  JsonTreeViewItemToggle,
  JsonTreeViewKey,
  JsonTreeViewValue,
} from '@hamur/ui/react/json-tree-view'

const profile = {
  id: 4821,
  name: 'Ada Lovelace',
  active: true,
  roles: ['admin', 'editor'],
  address: { city: 'London', country: 'GB', geo: { lat: 51.5072, lng: -0.1276 } },
  manager: null,
}

// No shadcn JSON Tree View; the content follows the headless one's demo.
export default function JsonTreeViewDemo() {
  return (
    <JsonTreeView
      aria-label="Profile"
      value={profile}
      defaultExpandedDepth={2}
      className="max-w-md"
    >
      {(node) => (
        <JsonTreeViewItem node={node}>
          <JsonTreeViewItemContent>
            <JsonTreeViewItemToggle keepMounted />
            <JsonTreeViewKey />
            {node.key !== null ? ': ' : null}
            <JsonTreeViewValue />
            <JsonTreeViewCount />
          </JsonTreeViewItemContent>
          <JsonTreeViewGroup />
        </JsonTreeViewItem>
      )}
    </JsonTreeView>
  )
}
