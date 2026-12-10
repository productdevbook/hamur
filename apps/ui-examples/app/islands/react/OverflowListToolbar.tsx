import * as React from 'react'
import { Menu } from '@hamur/ui-react/menu'
import { OverflowList } from '@hamur/ui-react/overflow-list'
import { Toolbar } from '@hamur/ui-react/toolbar'
import { play } from './_play'

const actions = ['Bold', 'Italic', 'Underline', 'Strike', 'Code', 'Link', 'Quote']

export default function OverflowListToolbarExample() {
  const [last, setLast] = React.useState('nothing yet')

  return (
    <div className="stack">
      <div className="overflow-list-frame">
        <Toolbar.Root
          className="toolbar overflow-list-toolbar"
          aria-label="Formatting"
          render={
            <OverflowList.Root labels={{ indicator: '{count} more items' }} {...play('Root')} />
          }
        >
          {actions.map((action) => (
            <OverflowList.Item
              key={action}
              value={action}
              className="toolbar-button"
              render={<Toolbar.Button onClick={() => setLast(action)} />}
              {...play('Item')}
            >
              {action}
            </OverflowList.Item>
          ))}
          <OverflowList.Indicator className="overflow-list-indicator" {...play('Indicator')}>
            {(state) => (
              <Menu.Root>
                <Toolbar.Button
                  className="toolbar-button"
                  aria-label={state.label}
                  render={<Menu.Trigger />}
                >
                  {state.hiddenCount} more
                </Toolbar.Button>
                <Menu.Portal>
                  <Menu.Positioner sideOffset={6}>
                    <Menu.Popup className="menu">
                      <OverflowList.HiddenItems>
                        {(entry) => (
                          <Menu.Item
                            key={entry.index}
                            className="menu-item"
                            onClick={() => setLast(entry.value ?? '')}
                          >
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
        </Toolbar.Root>
      </div>
      <p className="muted">Last pressed: {last}</p>
    </div>
  )
}
