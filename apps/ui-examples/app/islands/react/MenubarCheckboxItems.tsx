import { useState } from 'react'
import { Menu } from '@hamur/ui-react/menu'
import { Menubar } from '@hamur/ui-react/menubar'
import { play } from './_play'

const VIEW = ['Status bar', 'Line numbers', 'Word wrap']

export default function MenubarCheckboxItemsExample() {
  const [shown, setShown] = useState<Record<string, boolean>>({
    'Status bar': true,
    'Line numbers': true,
    'Word wrap': false,
  })
  const names = VIEW.filter((name) => shown[name])

  return (
    <div className="stack">
      <Menubar style={{ display: 'flex', gap: 4 }} {...play('Menubar')}>
        <Menu.Root>
          <Menu.Trigger className="button">File</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6}>
              <Menu.Popup className="menu">
                <Menu.Item className="menu-item">New file</Menu.Item>
                <Menu.Item className="menu-item">Save</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <Menu.Root>
          <Menu.Trigger className="button">View</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6}>
              <Menu.Popup className="menu">
                {VIEW.map((name) => (
                  <Menu.CheckboxItem
                    key={name}
                    className="menu-choice"
                    checked={shown[name]}
                    onCheckedChange={(checked) => setShown({ ...shown, [name]: checked })}
                  >
                    <Menu.CheckboxItemIndicator className="menu-choice-indicator">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                      >
                        <path d="m2.5 8.5 4 4 7-9" />
                      </svg>
                    </Menu.CheckboxItemIndicator>
                    <span className="menu-choice-text">{name}</span>
                  </Menu.CheckboxItem>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menubar>
      <p className="muted">Shown: {names.length ? names.join(', ') : 'nothing'}</p>
    </div>
  )
}
