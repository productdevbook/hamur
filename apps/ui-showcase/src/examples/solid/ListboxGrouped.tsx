import { For, Show } from 'solid-js'
import { Listbox } from '@hamur/ui-solid/listbox'
import { play } from '../play'

const produce = [
  {
    value: 'Fruits',
    items: [
      { value: 'apple', label: 'Apple' },
      { value: 'banana', label: 'Banana' },
      { value: 'orange', label: 'Orange' },
    ],
  },
  {
    value: 'Vegetables',
    items: [
      { value: 'broccoli', label: 'Broccoli' },
      { value: 'carrot', label: 'Carrot' },
      { value: 'spinach', label: 'Spinach' },
    ],
  },
]

export default function ListboxGroupedExample() {
  return (
    <div class="field">
      <div id="listbox-produce-label" class="listbox-label">
        Produce
      </div>
      <Listbox.Root class="listbox" aria-labelledby="listbox-produce-label" {...play('Root')}>
        <For each={produce}>
          {(group, index) => (
            <>
              <Listbox.Group class="listbox-group" {...play('Group')}>
                <Listbox.GroupLabel class="listbox-group-label" {...play('GroupLabel')}>
                  {group.value}
                </Listbox.GroupLabel>
                <For each={group.items}>
                  {(item) => (
                    <Listbox.Item value={item.value} class="listbox-item" {...play('Item')}>
                      <Listbox.ItemIndicator
                        class="listbox-item-indicator"
                        {...play('ItemIndicator')}
                      >
                        ✓
                      </Listbox.ItemIndicator>
                      <Listbox.ItemText class="listbox-item-text" {...play('ItemText')}>
                        {item.label}
                      </Listbox.ItemText>
                    </Listbox.Item>
                  )}
                </For>
              </Listbox.Group>
              <Show when={index() < produce.length - 1}>
                <Listbox.Separator class="listbox-separator" {...play('Separator')} />
              </Show>
            </>
          )}
        </For>
      </Listbox.Root>
    </div>
  )
}
