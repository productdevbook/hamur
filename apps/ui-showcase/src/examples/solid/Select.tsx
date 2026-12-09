import { For } from 'solid-js'
import { Select } from '@hamur/ui-solid/select'
import { play } from '../play'

const apples = [
  { label: 'Gala', value: 'gala' },
  { label: 'Fuji', value: 'fuji' },
  { label: 'Honeycrisp', value: 'honeycrisp' },
  { label: 'Granny Smith', value: 'granny-smith' },
  { label: 'Pink Lady', value: 'pink-lady' },
]

export default function SelectExample() {
  return (
    <Select.Root items={apples} {...play('Root')}>
      <div class="field">
        <Select.Label class="select-label" {...play('Label')}>
          Apple
        </Select.Label>
        <Select.Trigger class="select" {...play('Trigger')}>
          <Select.Value class="select-value" placeholder="Select apple" {...play('Value')} />
          <Select.Icon class="select-icon" {...play('Icon')} />
        </Select.Trigger>
      </div>
      <Select.Portal {...play('Portal')}>
        <Select.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Select.Popup class="select-popup" {...play('Popup')}>
            <Select.ScrollUpArrow class="select-scroll-arrow" {...play('ScrollUpArrow')} />
            <Select.List class="select-list" {...play('List')}>
              <For each={apples}>
                {(apple) => (
                  <Select.Item value={apple.value} class="select-item" {...play('Item')}>
                    <Select.ItemIndicator class="select-item-indicator" {...play('ItemIndicator')}>
                      ✓
                    </Select.ItemIndicator>
                    <Select.ItemText class="select-item-text" {...play('ItemText')}>
                      {apple.label}
                    </Select.ItemText>
                  </Select.Item>
                )}
              </For>
            </Select.List>
            <Select.ScrollDownArrow class="select-scroll-arrow" {...play('ScrollDownArrow')} />
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
