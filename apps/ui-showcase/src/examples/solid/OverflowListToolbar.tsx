import { createSignal, For } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'
import { OverflowList } from '@hamur/ui-solid/overflow-list'
import { Toolbar } from '@hamur/ui-solid/toolbar'
import { play } from '../play'

const actions = ['Bold', 'Italic', 'Underline', 'Strike', 'Code', 'Link', 'Quote']

const list = (props: Record<string, unknown>) => (
  <OverflowList.Root labels={{ indicator: '{count} more items' }} {...props} {...play('Root')} />
)
const button = (props: Record<string, unknown>) => <Toolbar.Button {...props} />
const trigger = (props: Record<string, unknown>) => <Menu.Trigger {...props} />

export default function OverflowListToolbarExample() {
  const [last, setLast] = createSignal('nothing yet')

  return (
    <div class="stack">
      <div class="overflow-list-frame">
        <Toolbar.Root class="toolbar overflow-list-toolbar" aria-label="Formatting" render={list}>
          <For each={actions}>
            {(action) => (
              <OverflowList.Item
                value={action}
                class="toolbar-button"
                render={button}
                onClick={() => setLast(action)}
                {...play('Item')}
              >
                {action}
              </OverflowList.Item>
            )}
          </For>
          <OverflowList.Indicator class="overflow-list-indicator" {...play('Indicator')}>
            {(state) => (
              <Menu.Root>
                <Toolbar.Button class="toolbar-button" aria-label={state.label} render={trigger}>
                  {state.hiddenCount} more
                </Toolbar.Button>
                <Menu.Portal>
                  <Menu.Positioner sideOffset={6}>
                    <Menu.Popup class="menu">
                      <OverflowList.HiddenItems>
                        {(entry) => (
                          <Menu.Item class="menu-item" onClick={() => setLast(entry.value ?? '')}>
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
      <p class="muted">Last pressed: {last()}</p>
    </div>
  )
}
