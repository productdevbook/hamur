import * as React from 'react'
import { Menu } from '@hamur/ui-react/menu'
import { OverflowList } from '@hamur/ui-react/overflow-list'
import { play } from '../play'

const teams = [
  'Design',
  'Engineering',
  'Marketing',
  'Sales',
  'Support',
  'Legal',
  'Finance',
  'People',
]

export default function OverflowListExample() {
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
          {teams.map((team) => (
            <OverflowList.Item
              key={team}
              value={team}
              className="overflow-list-chip"
              {...play('Item')}
            >
              {team}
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
                      <OverflowList.HiddenItems {...play('HiddenItems')}>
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
      <p className="muted">{hidden.length ? `Hidden: ${hidden.join(', ')}` : 'Nothing hidden'}</p>
    </div>
  )
}
