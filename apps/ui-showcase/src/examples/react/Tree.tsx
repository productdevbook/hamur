import * as React from 'react'
import { Tree } from '@hamur/ui-react/tree'
import { play } from '../play'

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
          { value: 'button', label: 'Button.tsx' },
          { value: 'dialog', label: 'Dialog.tsx' },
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
    <Tree.Item key={node.value} value={node.value} className="tree-item" {...play('Item')}>
      <Tree.ItemContent className="tree-row" {...play('ItemContent')}>
        <Tree.ItemToggle keepMounted className="tree-toggle" {...play('ItemToggle')}>
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M6 4l4 4-4 4" />
          </svg>
        </Tree.ItemToggle>
        <Tree.ItemText className="tree-text" {...play('ItemText')}>
          {node.label}
        </Tree.ItemText>
      </Tree.ItemContent>
      {node.children ? (
        <Tree.Group className="tree-group" {...play('Group')}>
          {renderNodes(node.children)}
        </Tree.Group>
      ) : null}
    </Tree.Item>
  ))
}

export default function TreeExample() {
  return (
    <Tree.Root
      className="tree"
      aria-label="Files"
      defaultExpanded={['src']}
      defaultValue="index"
      {...play('Root')}
    >
      {renderNodes(files)}
    </Tree.Root>
  )
}
