import { Menu } from '@hamur/ui-react/menu'
import { play } from './_play'

export default function MenuExample() {
  return (
    <Menu.Root {...play('Root')}>
      <Menu.Trigger className="button" {...play('Trigger')}>
        Open menu
      </Menu.Trigger>
      <Menu.Portal {...play('Portal')}>
        <Menu.Positioner sideOffset={6} {...play('Positioner')}>
          <Menu.Popup className="menu" {...play('Popup')}>
            <Menu.Item className="menu-item" {...play('Item')}>
              Rename
            </Menu.Item>
            <Menu.Item className="menu-item" {...play('Item')}>
              Duplicate
            </Menu.Item>
            <Menu.CheckboxItem className="menu-item" defaultChecked {...play('CheckboxItem')}>
              Show grid
            </Menu.CheckboxItem>
            <Menu.SubmenuRoot {...play('SubmenuRoot')}>
              <Menu.SubmenuTrigger className="menu-item" {...play('SubmenuTrigger')}>
                Share
              </Menu.SubmenuTrigger>
              <Menu.Portal {...play('Portal')}>
                <Menu.Positioner {...play('Positioner')}>
                  <Menu.Popup className="menu" {...play('Popup')}>
                    <Menu.Item className="menu-item" {...play('Item')}>
                      Copy link
                    </Menu.Item>
                    <Menu.Item className="menu-item" {...play('Item')}>
                      Email
                    </Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
