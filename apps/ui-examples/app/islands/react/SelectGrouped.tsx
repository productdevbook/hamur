import * as React from 'react'
import { Select } from '@hamur/ui-react/select'
import { play } from './_play'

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
      <div className="field">
        <Select.Label className="select-label" {...play('Label')}>
          Produce
        </Select.Label>
        <Select.Trigger className="select" {...play('Trigger')}>
          <Select.Value className="select-value" placeholder="Select produce" {...play('Value')} />
          <Select.Icon className="select-icon" {...play('Icon')} />
        </Select.Trigger>
      </div>
      <Select.Portal {...play('Portal')}>
        <Select.Positioner className="select-positioner" sideOffset={6} {...play('Positioner')}>
          <Select.Popup className="select-popup" {...play('Popup')}>
            <Select.ScrollUpArrow className="select-scroll-arrow" {...play('ScrollUpArrow')} />
            <Select.List className="select-list" {...play('List')}>
              {groupedProduce.map((group, index) => (
                <React.Fragment key={group.value}>
                  <Select.Group className="select-group" {...play('Group')}>
                    <Select.GroupLabel className="select-group-label" {...play('GroupLabel')}>
                      {group.value}
                    </Select.GroupLabel>
                    {group.items.map((item) => (
                      <Select.Item
                        key={item.value}
                        value={item.value}
                        className="select-item"
                        {...play('Item')}
                      >
                        <Select.ItemIndicator
                          className="select-item-indicator"
                          {...play('ItemIndicator')}
                        >
                          ✓
                        </Select.ItemIndicator>
                        <Select.ItemText className="select-item-text" {...play('ItemText')}>
                          {item.label}
                        </Select.ItemText>
                      </Select.Item>
                    ))}
                  </Select.Group>
                  {index < groupedProduce.length - 1 ? (
                    <Select.Separator className="select-separator" {...play('Separator')} />
                  ) : null}
                </React.Fragment>
              ))}
            </Select.List>
            <Select.ScrollDownArrow className="select-scroll-arrow" {...play('ScrollDownArrow')} />
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
