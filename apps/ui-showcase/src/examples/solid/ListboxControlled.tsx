import { createSignal, For } from 'solid-js'
import { Listbox } from '@hamur/ui-solid/listbox'
import { play } from '../play'

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'mango', label: 'Mango' },
]

export default function ListboxControlledExample() {
  const [value, setValue] = createSignal('banana')
  const [reason, setReason] = createSignal('none')
  return (
    <div class="field">
      <div id="listbox-controlled-label" class="listbox-label">
        Fruit
      </div>
      <Listbox.Root
        class="listbox"
        value={value()}
        aria-labelledby="listbox-controlled-label"
        {...play('Root', {
          onValueChange: (next: string, details: { reason: string }) => {
            setValue(next)
            setReason(details.reason)
          },
        })}
      >
        <For each={fruits}>
          {(fruit) => (
            <Listbox.Item value={fruit.value} class="listbox-item" {...play('Item')}>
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
      <button class="button" type="button" onClick={() => setValue('mango')}>
        Pick Mango
      </button>
      <p class="muted">
        Value: {value()}. Last reason: {reason()}
      </p>
    </div>
  )
}
