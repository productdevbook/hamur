import { Combobox } from '@hamur/ui-react/combobox'
import { play } from './_play'

interface Produce {
  id: string
  label: string
  group: 'Fruits' | 'Vegetables'
}

interface ProduceGroup {
  value: string
  items: Produce[]
}

const produceData: Produce[] = [
  { id: 'fruit-apple', label: 'Apple', group: 'Fruits' },
  { id: 'fruit-banana', label: 'Banana', group: 'Fruits' },
  { id: 'fruit-mango', label: 'Mango', group: 'Fruits' },
  { id: 'fruit-kiwi', label: 'Kiwi', group: 'Fruits' },
  { id: 'fruit-grape', label: 'Grape', group: 'Fruits' },
  { id: 'fruit-orange', label: 'Orange', group: 'Fruits' },
  { id: 'fruit-strawberry', label: 'Strawberry', group: 'Fruits' },
  { id: 'fruit-watermelon', label: 'Watermelon', group: 'Fruits' },
  { id: 'veg-broccoli', label: 'Broccoli', group: 'Vegetables' },
  { id: 'veg-carrot', label: 'Carrot', group: 'Vegetables' },
  { id: 'veg-cauliflower', label: 'Cauliflower', group: 'Vegetables' },
  { id: 'veg-cucumber', label: 'Cucumber', group: 'Vegetables' },
  { id: 'veg-kale', label: 'Kale', group: 'Vegetables' },
  { id: 'veg-pepper', label: 'Bell pepper', group: 'Vegetables' },
  { id: 'veg-spinach', label: 'Spinach', group: 'Vegetables' },
  { id: 'veg-zucchini', label: 'Zucchini', group: 'Vegetables' },
]

function groupProduce(items: Produce[]): ProduceGroup[] {
  const groups: Record<string, Produce[]> = {}
  for (const item of items) (groups[item.group] ??= []).push(item)
  return ['Fruits', 'Vegetables'].map((value) => ({ value, items: groups[value] ?? [] }))
}

const groupedProduce = groupProduce(produceData)

export default function ComboboxGroupedExample() {
  return (
    <Combobox.Root items={groupedProduce} {...play('Root')}>
      <label className="field">
        <span className="select-label">Select produce</span>
        <Combobox.InputGroup className="combobox" {...play('InputGroup')}>
          <Combobox.Input className="combobox-input" placeholder="e.g. Mango" {...play('Input')} />
          <Combobox.Clear
            className="combobox-button"
            aria-label="Clear selection"
            {...play('Clear')}
          >
            ×
          </Combobox.Clear>
          <Combobox.Trigger
            className="combobox-button"
            aria-label="Open popup"
            {...play('Trigger')}
          >
            <Combobox.Icon className="select-icon" {...play('Icon')} />
          </Combobox.Trigger>
        </Combobox.InputGroup>
      </label>
      <Combobox.Portal {...play('Portal')}>
        <Combobox.Positioner className="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Combobox.Popup className="select-popup combobox-popup" {...play('Popup')}>
            <Combobox.Empty className="combobox-empty" {...play('Empty')}>
              No produce found.
            </Combobox.Empty>
            <Combobox.List className="select-list" {...play('List')}>
              <Combobox.Collection {...play('Collection')}>
                {(group: ProduceGroup) => (
                  <Combobox.Group
                    key={group.value}
                    items={group.items}
                    className="select-group"
                    {...play('Group')}
                  >
                    <Combobox.GroupLabel className="select-group-label" {...play('GroupLabel')}>
                      {group.value}
                    </Combobox.GroupLabel>
                    <Combobox.Collection>
                      {(item: Produce) => (
                        <Combobox.Item
                          key={item.id}
                          value={item}
                          className="select-item"
                          {...play('Item')}
                        >
                          <Combobox.ItemIndicator
                            className="select-item-indicator"
                            {...play('ItemIndicator')}
                          >
                            ✓
                          </Combobox.ItemIndicator>
                          <span className="select-item-text">{item.label}</span>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                )}
              </Combobox.Collection>
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
