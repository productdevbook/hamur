import { createSignal, For } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'
import { Menubar } from '@hamur/ui-solid/menubar'
import { play } from './_play'

const VIEW = ['Status bar', 'Line numbers', 'Word wrap']

export default function MenubarCheckboxItemsExample() {
  const [shown, setShown] = createSignal<Record<string, boolean>>({
    'Status bar': true,
    'Line numbers': true,
    'Word wrap': false,
  })
  const names = () => VIEW.filter((name) => shown()[name])

  return (
    <div class="stack">
      <Menubar style={{ display: 'flex', gap: '4px' }} {...play('Menubar')}>
        <Menu.Root>
          <Menu.Trigger class="button">File</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6}>
              <Menu.Popup class="menu">
                <Menu.Item class="menu-item">New file</Menu.Item>
                <Menu.Item class="menu-item">Save</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <Menu.Root>
          <Menu.Trigger class="button">View</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6}>
              <Menu.Popup class="menu">
                <For each={VIEW}>
                  {(name) => (
                    <Menu.CheckboxItem
                      class="menu-choice"
                      checked={shown()[name]}
                      onCheckedChange={(checked: boolean) =>
                        setShown({ ...shown(), [name]: checked })
                      }
                    >
                      <Menu.CheckboxItemIndicator class="menu-choice-indicator">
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
                      <span class="menu-choice-text">{name}</span>
                    </Menu.CheckboxItem>
                  )}
                </For>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menubar>
      <p class="muted">Shown: {names().length ? names().join(', ') : 'nothing'}</p>
    </div>
  )
}
