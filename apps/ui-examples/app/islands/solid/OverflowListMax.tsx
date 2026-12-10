import { createSignal, For } from 'solid-js'
import { Menu } from '@hamur/ui-solid/menu'
import { OverflowList } from '@hamur/ui-solid/overflow-list'
import { play } from './_play'

const photos = ['Beach', 'Forest', 'Harbor', 'Market', 'Station', 'Summit', 'Bridge']

export default function OverflowListMaxExample() {
  const [max, setMax] = createSignal(3)

  return (
    <div class="stack">
      <div class="overflow-list-frame overflow-list-wide">
        <OverflowList.Root
          class="overflow-list"
          labels={{ indicator: '{count} more items' }}
          maxVisibleItems={max()}
          {...play('Root')}
        >
          <For each={photos}>
            {(photo) => (
              <OverflowList.Item value={photo} class="overflow-list-chip" {...play('Item')}>
                {photo}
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
                      <OverflowList.HiddenItems>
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
      <div class="overflow-list-controls">
        <button
          type="button"
          class="button"
          disabled={max() <= 1}
          onClick={() => setMax((current) => current - 1)}
        >
          Show fewer
        </button>
        <button
          type="button"
          class="button"
          disabled={max() >= photos.length}
          onClick={() => setMax((current) => current + 1)}
        >
          Show more
        </button>
      </div>
      <p class="muted">Showing at most {max()} of 7 photos.</p>
    </div>
  )
}
