import { For, Show } from 'solid-js'
import { Select } from '@hamur/ui-solid/select'
import { play } from '../play'

const groupedProduce = [
  {
    value: 'Fruits',
    items: [
      { value: 'apple', label: 'Apple' },
      { value: 'banana', label: 'Banana' },
      { value: 'mango', label: 'Mango' },
      { value: 'kiwi', label: 'Kiwi' },
      { value: 'grape', label: 'Grape' },
      { value: 'orange', label: 'Orange' },
      { value: 'strawberry', label: 'Strawberry' },
      { value: 'watermelon', label: 'Watermelon' },
    ],
  },
  {
    value: 'Vegetables',
    items: [
      { value: 'broccoli', label: 'Broccoli' },
      { value: 'carrot', label: 'Carrot' },
      { value: 'cauliflower', label: 'Cauliflower' },
      { value: 'cucumber', label: 'Cucumber' },
      { value: 'kale', label: 'Kale' },
      { value: 'pepper', label: 'Bell pepper' },
      { value: 'spinach', label: 'Spinach' },
      { value: 'zucchini', label: 'Zucchini' },
    ],
  },
]

export default function SelectGroupedExample() {
  return (
    <Select.Root items={groupedProduce} {...play('Root')}>
      <div class="field">
        <Select.Label class="select-label" {...play('Label')}>
          Produce
        </Select.Label>
        <Select.Trigger class="select" {...play('Trigger')}>
          <Select.Value class="select-value" placeholder="Select produce" {...play('Value')} />
          <Select.Icon class="select-icon" {...play('Icon')} />
        </Select.Trigger>
      </div>
      <Select.Portal {...play('Portal')}>
        <Select.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Select.Popup class="select-popup" {...play('Popup')}>
            <Select.ScrollUpArrow class="select-scroll-arrow" {...play('ScrollUpArrow')} />
            <Select.List class="select-list" {...play('List')}>
              <For each={groupedProduce}>
                {(group, index) => (
                  <>
                    <Select.Group class="select-group" {...play('Group')}>
                      <Select.GroupLabel class="select-group-label" {...play('GroupLabel')}>
                        {group.value}
                      </Select.GroupLabel>
                      <For each={group.items}>
                        {(item) => (
                          <Select.Item value={item.value} class="select-item" {...play('Item')}>
                            <Select.ItemIndicator
                              class="select-item-indicator"
                              {...play('ItemIndicator')}
                            >
                              ✓
                            </Select.ItemIndicator>
                            <Select.ItemText class="select-item-text" {...play('ItemText')}>
                              {item.label}
                            </Select.ItemText>
                          </Select.Item>
                        )}
                      </For>
                    </Select.Group>
                    <Show when={index() < groupedProduce.length - 1}>
                      <Select.Separator class="select-separator" {...play('Separator')} />
                    </Show>
                  </>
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
