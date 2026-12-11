import { For } from 'solid-js'
import { Listbox } from '@hamur/ui-solid/listbox'
import { play } from './_play'

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'blueberry', label: 'Blueberry' },
  { value: 'grape', label: 'Grape', disabled: true },
  { value: 'mango', label: 'Mango' },
  { value: 'pineapple', label: 'Pineapple' },
]

export default function ListboxExample() {
  return (
    <div class="field">
      <div id="listbox-fruit-label" class="listbox-label">
        Favorite fruit
      </div>
      <Listbox.Root
        class="listbox"
        defaultValue="banana"
        aria-labelledby="listbox-fruit-label"
        {...play('Root')}
      >
        <For each={fruits}>
          {(fruit) => (
            <Listbox.Item
              value={fruit.value}
              disabled={fruit.disabled}
              class="listbox-item"
              {...play('Item')}
            >
              <Listbox.ItemIndicator class="listbox-item-indicator" {...play('ItemIndicator')}>
                ✓
              </Listbox.ItemIndicator>
              <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                {fruit.label}
              </Listbox.ItemText>
            </Listbox.Item>
          )}
        </For>
      </Listbox.Root>
    </div>
  )
}
