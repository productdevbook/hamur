import * as React from 'react'
import { Menu } from '@hamur/ui-react/menu'
import { OverflowList } from '@hamur/ui-react/overflow-list'
import { play } from './_play'

const folders = [
  { name: 'Inbox', priority: 3 },
  { name: 'Starred', priority: 2 },
  { name: 'Sent', priority: 1 },
  { name: 'Drafts', priority: 1 },
  { name: 'Archive', priority: 0 },
  { name: 'Spam', priority: 0 },
  { name: 'Trash', priority: 0 },
]

export default function OverflowListPriorityExample() {
  const [hidden, setHidden] = React.useState<string[]>([])

  function changed(items: OverflowList.Root.HiddenItem[]) {
    setHidden(items.map((item) => item.value ?? ''))
  }

  return (
    <div className="stack">
      <div className="overflow-list-frame">
        <OverflowList.Root
          className="overflow-list"
          labels={{ indicator: '{count} more items' }}
          {...play('Root', { onHiddenItemsChange: changed })}
        >
          {folders.map((folder) => (
            <OverflowList.Item
              key={folder.name}
              value={folder.name}
              priority={folder.priority}
              className="overflow-list-chip"
              {...play('Item')}
            >
              {folder.name}
            </OverflowList.Item>
          ))}
          <OverflowList.Indicator className="overflow-list-indicator" {...play('Indicator')}>
            {(state) => (
              <Menu.Root>
                <Menu.Trigger className="button" aria-label={state.label}>
                  {state.hiddenCount} more
                </Menu.Trigger>
                <Menu.Portal>
                  <Menu.Positioner sideOffset={6}>
                    <Menu.Popup className="menu">
                      <OverflowList.HiddenItems>
                        {(entry) => (
                          <Menu.Item key={entry.index} className="menu-item">
                            {entry.value}
                          </Menu.Item>
                        )}
                      </OverflowList.HiddenItems>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.Root>
            )}
          </OverflowList.Indicator>
        </OverflowList.Root>
      </div>
      <p className="muted">
        {hidden.length ? `Hidden: ${hidden.join(', ')}` : 'Nothing hidden'}. Lower priorities hide
        first.
      </p>
    </div>
  )
}
