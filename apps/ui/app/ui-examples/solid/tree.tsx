import type { JSX } from '@solidjs/web'
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemText,
  TreeItemToggle,
} from '@/components/ui/tree'
import { For, Show } from 'solid-js'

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

function Nodes(props: { nodes: Node[] }): JSX.Element {
  return (
    <For each={props.nodes}>
      {(node) => (
        <TreeItem value={node.value}>
          <TreeItemContent>
            <TreeItemToggle keepMounted />
            <TreeItemText>{node.label}</TreeItemText>
          </TreeItemContent>
          <Show when={node.children}>
            {(list) => (
              <TreeGroup>
                <Nodes nodes={list()} />
              </TreeGroup>
            )}
          </Show>
        </TreeItem>
      )}
    </For>
  )
}

// shadcn has no Tree; the content follows the headless Tree's demo.
export default function TreeDemo() {
  return (
    <Tree
      aria-label="Files"
      defaultExpanded={['src', 'components']}
      defaultValue="index"
      class="w-64"
    >
      <Nodes nodes={files} />
    </Tree>
  )
}
