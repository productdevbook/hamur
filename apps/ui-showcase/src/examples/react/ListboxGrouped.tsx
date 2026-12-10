import * as React from 'react'
import { Listbox } from '@hamur/ui-react/listbox'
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
    <div className="field">
      <div id="listbox-produce-label" className="listbox-label">
        Produce
      </div>
      <Listbox.Root className="listbox" aria-labelledby="listbox-produce-label" {...play('Root')}>
        {produce.map((group, index) => (
          <React.Fragment key={group.value}>
            <Listbox.Group className="listbox-group" {...play('Group')}>
              <Listbox.GroupLabel className="listbox-group-label" {...play('GroupLabel')}>
                {group.value}
              </Listbox.GroupLabel>
              {group.items.map((item) => (
                <Listbox.Item
                  key={item.value}
                  value={item.value}
                  className="listbox-item"
                  {...play('Item')}
                >
                  <Listbox.ItemIndicator
                    className="listbox-item-indicator"
                    {...play('ItemIndicator')}
                  >
                    ✓
                  </Listbox.ItemIndicator>
                  <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
                    {item.label}
                  </Listbox.ItemText>
                </Listbox.Item>
              ))}
            </Listbox.Group>
            {index < produce.length - 1 ? (
              <Listbox.Separator className="listbox-separator" {...play('Separator')} />
            ) : null}
          </React.Fragment>
        ))}
      </Listbox.Root>
    </div>
  )
}
