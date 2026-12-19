import * as React from 'react'
import { Menu } from '@hamur/ui-react/menu'
import { Toolbar } from '@hamur/ui-react/toolbar'
import { play } from './_play'

const INSERT = ['Table', 'Image', 'Divider']

export default function ToolbarMenuExample() {
  const [last, setLast] = React.useState('nothing yet')
  return (
    <div className="stack">
      <Toolbar.Root className="toolbar" aria-label="Formatting" {...play('Root')}>
        <Toolbar.Button
          className="toolbar-button"
          onClick={() => setLast('Bold')}
          {...play('Button')}
        >
          Bold
        </Toolbar.Button>
        <Toolbar.Button
          className="toolbar-button"
          onClick={() => setLast('Italic')}
          {...play('Button')}
        >
          Italic
        </Toolbar.Button>
        <Toolbar.Separator className="toolbar-separator" {...play('Separator')} />
        <Menu.Root>
          <Toolbar.Button className="toolbar-button" render={<Menu.Trigger />} {...play('Button')}>
            Insert
          </Toolbar.Button>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6} align="start">
              <Menu.Popup className="menu">
                {INSERT.map((name) => (
                  <Menu.Item
                    key={name}
                    className="menu-item"
                    onClick={() => setLast('Insert ' + name)}
                  >
                    {name}
                  </Menu.Item>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Toolbar.Root>
      <p className="muted">Last pressed: {last}</p>
    </div>
  )
}
