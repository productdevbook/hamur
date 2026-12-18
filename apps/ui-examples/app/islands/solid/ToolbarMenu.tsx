import { createSignal, For } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'
import { Toolbar } from '@hamur/ui-solid/toolbar'
import { play } from './_play'

const INSERT = ['Table', 'Image', 'Divider']

const trigger = (props: Record<string, unknown>) => <Menu.Trigger {...props} />

export default function ToolbarMenuExample() {
  const [last, setLast] = createSignal('nothing yet')
  return (
    <div class="stack">
      <Toolbar.Root class="toolbar" aria-label="Formatting" {...play('Root')}>
        <Toolbar.Button class="toolbar-button" onClick={() => setLast('Bold')} {...play('Button')}>
          Bold
        </Toolbar.Button>
        <Toolbar.Button
          class="toolbar-button"
          onClick={() => setLast('Italic')}
          {...play('Button')}
        >
          Italic
        </Toolbar.Button>
        <Toolbar.Separator class="toolbar-separator" {...play('Separator')} />
        <Menu.Root>
          <Toolbar.Button class="toolbar-button" render={trigger} {...play('Button')}>
            Insert
          </Toolbar.Button>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6} align="start">
              <Menu.Popup class="menu">
                <For each={INSERT}>
                  {(name) => (
                    <Menu.Item class="menu-item" onClick={() => setLast('Insert ' + name)}>
                      {name}
                    </Menu.Item>
                  )}
                </For>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Toolbar.Root>
      <p class="muted">Last pressed: {last()}</p>
    </div>
  )
}
