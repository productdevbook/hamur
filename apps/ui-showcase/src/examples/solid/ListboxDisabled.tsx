import { For } from 'solid-js'
import { Listbox } from '@hamur/ui-solid/listbox'
import { play } from '../play'

const shipping = [
  { value: 'standard', label: 'Standard' },
  { value: 'express', label: 'Express' },
  { value: 'overnight', label: 'Overnight' },
]
const days = [
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'saturday', label: 'Saturday', disabled: true },
  { value: 'sunday', label: 'Sunday', disabled: true },
]

export default function ListboxDisabledExample() {
  return (
    <div class="stack">
      <div class="field">
        <div id="listbox-shipping-label" class="listbox-label">
          Shipping (disabled)
        </div>
        <Listbox.Root
          class="listbox"
          disabled
          defaultValue="standard"
          aria-labelledby="listbox-shipping-label"
          {...play('Root')}
        >
          <For each={shipping}>
            {(item) => (
              <Listbox.Item value={item.value} class="listbox-item" {...play('Item')}>
                <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>
                  ✓
                </Listbox.ItemIndicator>
                <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                  {item.label}
                </Listbox.ItemText>
              </Listbox.Item>
            )}
          </For>
        </Listbox.Root>
      </div>
      <div class="field">
        <div id="listbox-day-label" class="listbox-label">
          Delivery day
        </div>
        <Listbox.Root class="listbox" aria-labelledby="listbox-day-label" {...play('Root')}>
          <For each={days}>
            {(item) => (
              <Listbox.Item
                value={item.value}
                disabled={item.disabled}
                class="listbox-item"
                {...play('Item')}
              >
                <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>
                  ✓
                </Listbox.ItemIndicator>
                <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                  {item.label}
                </Listbox.ItemText>
              </Listbox.Item>
            )}
          </For>
        </Listbox.Root>
      </div>
    </div>
  )
}
