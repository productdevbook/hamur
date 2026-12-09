import { Menu } from '@hamur/ui-react/menu'
import { Menubar } from '@hamur/ui-react/menubar'
import { play } from '../play'

const menus = [
  { label: 'File', items: ['New file', 'Open...', 'Save'] },
  { label: 'Edit', items: ['Undo', 'Redo', 'Cut', 'Copy', 'Paste'] },
  { label: 'View', items: ['Zoom in', 'Zoom out', 'Full screen'] },
]

export default function MenubarExample() {
  return (
    <Menubar style={{ display: 'flex', gap: 4 }} {...play('Menubar')}>
      {menus.map((menu) => (
        <Menu.Root key={menu.label}>
          <Menu.Trigger className="button">{menu.label}</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6}>
              <Menu.Popup className="menu">
                {menu.items.map((item) => (
                  <Menu.Item key={item} className="menu-item">
                    {item}
                  </Menu.Item>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ))}
    </Menubar>
  )
}
