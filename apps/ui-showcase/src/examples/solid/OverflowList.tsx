import { createSignal, For } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'
import { OverflowList } from '@hamur/ui-solid/overflow-list'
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
  const [hidden, setHidden] = createSignal<string[]>([])

  function changed(items: OverflowList.Root.HiddenItem[]) {
    setHidden(items.map((item) => item.value ?? ''))
  }

  return (
    <div class="stack">
      <div class="overflow-list-frame">
        <OverflowList.Root
          class="overflow-list"
          labels={{ indicator: '{count} more items' }}
          {...play('Root', { onHiddenItemsChange: changed })}
        >
          <For each={teams}>
            {(team) => (
              <OverflowList.Item value={team} class="overflow-list-chip" {...play('Item')}>
                {team}
              </OverflowList.Item>
            )}
          </For>
          <OverflowList.Indicator class="overflow-list-indicator" {...play('Indicator')}>
            {(state) => (
              <Menu.Root>
                <Menu.Trigger class="button" aria-label={state.label}>
                  {state.hiddenCount} more
                </Menu.Trigger>
                <Menu.Portal>
                  <Menu.Positioner sideOffset={6}>
                    <Menu.Popup class="menu">
                      <OverflowList.HiddenItems {...play('HiddenItems')}>
                        {(entry) => <Menu.Item class="menu-item">{entry.value}</Menu.Item>}
                      </OverflowList.HiddenItems>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.Root>
            )}
          </OverflowList.Indicator>
        </OverflowList.Root>
      </div>
      <p class="muted">{hidden().length ? `Hidden: ${hidden().join(', ')}` : 'Nothing hidden'}</p>
    </div>
  )
}
