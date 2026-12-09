import { createSignal, For } from 'solid-js'
import { Listbox } from '@hamur/ui-solid/listbox'
import { play } from '../play'

const toppings = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'mushrooms', label: 'Mushrooms' },
  { value: 'olives', label: 'Olives' },
  { value: 'onions', label: 'Onions' },
  { value: 'peppers', label: 'Peppers' },
  { value: 'tomatoes', label: 'Tomatoes' },
]

export default function ListboxMultipleExample() {
  const [value, setValue] = createSignal<string[]>(['cheese', 'olives'])
  return (
    <div class="field">
      <div id="listbox-toppings-label" class="listbox-label">
        Toppings
      </div>
      <Listbox.Root
        class="listbox"
        multiple
        value={value()}
        aria-labelledby="listbox-toppings-label"
        {...play('Root', { onValueChange: (next: string[]) => setValue(next) })}
      >
        <For each={toppings}>
          {(topping) => (
            <Listbox.Item value={topping.value} class="listbox-item" {...play('Item')}>
              <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>
                ✓
              </Listbox.ItemIndicator>
              <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                {topping.label}
              </Listbox.ItemText>
            </Listbox.Item>
          )}
        </For>
      </Listbox.Root>
      <p class="muted">Selected: {value().join(', ') || 'none'}</p>
    </div>
  )
}
