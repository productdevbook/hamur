import type * as React from 'react'
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemText,
  TreeItemToggle,
} from '@/components/ui/tree'

interface Node {
  value: string
  label: string
  children?: Node[]
}

const files: Node[] = [
  {
    value: 'src',
    label: 'src',
    children: [
      {
        value: 'components',
        label: 'components',
        children: [
          { value: 'button', label: 'button.tsx' },
          { value: 'dialog', label: 'dialog.tsx' },
        ],
      },
      { value: 'index', label: 'index.ts' },
    ],
  },
  { value: 'public', label: 'public', children: [{ value: 'favicon', label: 'favicon.svg' }] },
  { value: 'package', label: 'package.json' },
  { value: 'readme', label: 'README.md' },
]

function renderNodes(nodes: Node[]): React.ReactNode {
  return nodes.map((node) => (
    <TreeItem key={node.value} value={node.value}>
      <TreeItemContent>
        <TreeItemToggle keepMounted />
        <TreeItemText>{node.label}</TreeItemText>
      </TreeItemContent>
      {node.children ? <TreeGroup>{renderNodes(node.children)}</TreeGroup> : null}
    </TreeItem>
  ))
}

// shadcn has no Tree; the content follows the headless Tree's demo.
export default function TreeDemo() {
  return (
    <Tree
      aria-label="Files"
      defaultExpanded={['src', 'components']}
      defaultValue="index"
      className="w-64"
    >
      {renderNodes(files)}
    </Tree>
  )
}
