import * as React from 'react'
import { Listbox } from '@hamur/ui-react/listbox'
import { play } from './_play'

interface Method {
  id: string
  name: string
  days: string
}

const methods: Method[] = [
  { id: 'standard', name: 'Standard', days: '5 to 7 days' },
  { id: 'express', name: 'Express', days: '2 days' },
  { id: 'overnight', name: 'Overnight', days: 'Next day' },
]

export default function ListboxObjectValuesExample() {
  // A copy, not the item itself: isItemEqualToValue matches it by id.
  const [value, setValue] = React.useState<Method>({ ...methods[1] })
  return (
    <div className="field">
      <div id="listbox-method-label" className="listbox-label">
        Shipping method
      </div>
      <Listbox.Root
        className="listbox"
        name="shipping"
        value={value}
        isItemEqualToValue={(item: Method, current: Method) => item.id === current.id}
        itemToStringValue={(item: Method) => item.id}
        aria-labelledby="listbox-method-label"
        {...play('Root', { onValueChange: setValue })}
      >
        {methods.map((method) => (
          <Listbox.Item
            key={method.id}
            value={method}
            label={method.name}
            className="listbox-item"
            {...play('Item')}
          >
            <Listbox.ItemIndicator className="listbox-item-indicator" {...play('ItemIndicator')}>
              ✓
            </Listbox.ItemIndicator>
            <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
              {method.name} <span className="muted">{method.days}</span>
            </Listbox.ItemText>
          </Listbox.Item>
        ))}
      </Listbox.Root>
      <p className="muted">
        Value: {value.name}. Submits shipping={value.id}
      </p>
    </div>
  )
}
