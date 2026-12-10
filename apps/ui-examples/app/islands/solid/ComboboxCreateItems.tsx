import { Combobox } from '@hamur/ui-solid/combobox'
import { play } from './_play'

interface Fruit {
  id: string
  name: string
}

const fruits: Fruit[] = [
  { id: 'apple', name: 'Apple' },
  { id: 'banana', name: 'Banana' },
  { id: 'orange', name: 'Orange' },
  { id: 'pineapple', name: 'Pineapple' },
  { id: 'grape', name: 'Grape' },
  { id: 'mango', name: 'Mango' },
  { id: 'strawberry', name: 'Strawberry' },
  { id: 'blueberry', name: 'Blueberry' },
  { id: 'raspberry', name: 'Raspberry' },
  { id: 'blackberry', name: 'Blackberry' },
  { id: 'cherry', name: 'Cherry' },
  { id: 'peach', name: 'Peach' },
  { id: 'pear', name: 'Pear' },
  { id: 'plum', name: 'Plum' },
  { id: 'kiwi', name: 'Kiwi' },
  { id: 'watermelon', name: 'Watermelon' },
]

// The value is the id, the label the name.
const items = Combobox.createItems(fruits, {
  getValue: (fruit: Fruit) => fruit.id,
  getLabel: (fruit: Fruit) => fruit.name,
})

export default function ComboboxCreateItemsExample() {
  return (
    <Combobox.Root items={items} defaultValue="banana" {...play('Root')}>
      <label class="field">
        <span class="select-label">Choose a fruit</span>
        <Combobox.InputGroup class="combobox" {...play('InputGroup')}>
          <Combobox.Input class="combobox-input" placeholder="e.g. Apple" {...play('Input')} />
          <Combobox.Clear class="combobox-button" aria-label="Clear selection" {...play('Clear')}>
            ×
          </Combobox.Clear>
          <Combobox.Trigger class="combobox-button" aria-label="Open popup" {...play('Trigger')}>
            <Combobox.Icon class="select-icon" {...play('Icon')} />
          </Combobox.Trigger>
        </Combobox.InputGroup>
      </label>
      <Combobox.Portal {...play('Portal')}>
        <Combobox.Positioner class="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Combobox.Popup class="select-popup combobox-popup" {...play('Popup')}>
            <Combobox.Empty class="combobox-empty" {...play('Empty')}>
              No fruits found.
            </Combobox.Empty>
            <Combobox.List class="select-list" {...play('List')}>
              <Combobox.Collection {...play('Collection')}>
                {(item: Fruit) => (
                  <Combobox.Item value={item.id} class="select-item" {...play('Item')}>
                    <Combobox.ItemIndicator
                      class="select-item-indicator"
                      {...play('ItemIndicator')}
                    >
                      ✓
                    </Combobox.ItemIndicator>
                    <span class="select-item-text">{item.name}</span>
                  </Combobox.Item>
                )}
              </Combobox.Collection>
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
