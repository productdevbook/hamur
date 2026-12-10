import * as React from 'react'
import { Tree } from '@hamur/ui-react/tree'
import { play } from './_play'

const folders = [
  { value: 'reports', label: 'Reports' },
  { value: 'invoices', label: 'Invoices' },
  { value: 'drafts', label: 'Drafts' },
]

// What the server holds: Drafts is empty, so it turns into a leaf once loaded.
const server: Record<string, { value: string; label: string }[]> = {
  reports: [
    { value: 'q1', label: 'Q1 2026.pdf' },
    { value: 'q2', label: 'Q2 2026.pdf' },
  ],
  invoices: [{ value: 'inv-104', label: 'Invoice 104.pdf' }],
  drafts: [],
}

function fetchChildren(value: string, signal: AbortSignal) {
  return new Promise<{ value: string; label: string }[]>((resolve, reject) => {
    const timer = setTimeout(() => resolve(server[value]), 600)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    })
  })
}

export default function TreeLazyExample() {
  const [loaded, setLoaded] = React.useState<Record<string, { value: string; label: string }[]>>({})
  return (
    <Tree.Root
      className="tree"
      aria-label="Documents"
      loadChildren={async (value: string, { signal }) => {
        const children = await fetchChildren(value, signal)
        setLoaded((previous) => ({ ...previous, [value]: children }))
        return children.map((child) => child.value)
      }}
      {...play('Root')}
    >
      {folders.map((folder) => (
        <Tree.Item
          key={folder.value}
          value={folder.value}
          expandable
          className="tree-item"
          {...play('Item')}
        >
          <Tree.ItemContent className="tree-row" {...play('ItemContent')}>
            <Tree.ItemToggle keepMounted className="tree-toggle" {...play('ItemToggle')}>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <path d="M6 4l4 4-4 4" />
              </svg>
            </Tree.ItemToggle>
            <Tree.ItemText className="tree-text" {...play('ItemText')}>
              {folder.label}
            </Tree.ItemText>
          </Tree.ItemContent>
          {loaded[folder.value]?.length ? (
            <Tree.Group className="tree-group" {...play('Group')}>
              {loaded[folder.value].map((file) => (
                <Tree.Item
                  key={file.value}
                  value={file.value}
                  className="tree-item"
                  {...play('Item')}
                >
                  <Tree.ItemContent className="tree-row" {...play('ItemContent')}>
                    <Tree.ItemToggle keepMounted className="tree-toggle" {...play('ItemToggle')} />
                    <Tree.ItemText className="tree-text" {...play('ItemText')}>
                      {file.label}
                    </Tree.ItemText>
                  </Tree.ItemContent>
                </Tree.Item>
              ))}
            </Tree.Group>
          ) : null}
        </Tree.Item>
      ))}
    </Tree.Root>
  )
}
