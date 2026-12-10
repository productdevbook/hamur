import { For } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'
import { Menubar } from '@hamur/ui-solid/menubar'
import { play } from '../play'

const menus = [
  { label: 'File', items: ['New file', 'Open...', 'Save'] },
  { label: 'Edit', items: ['Undo', 'Redo', 'Cut', 'Copy', 'Paste'] },
  { label: 'View', items: ['Zoom in', 'Zoom out', 'Full screen'] },
]

export default function MenubarExample() {
  return (
    <Menubar style={{ display: 'flex', gap: '4px' }} {...play('Menubar')}>
      <For each={menus}>
        {(menu) => (
          <Menu.Root>
            <Menu.Trigger class="button">{menu.label}</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner sideOffset={6}>
                <Menu.Popup class="menu">
                  <For each={menu.items}>
                    {(item) => <Menu.Item class="menu-item">{item}</Menu.Item>}
                  </For>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        )}
      </For>
    </Menubar>
  )
}
