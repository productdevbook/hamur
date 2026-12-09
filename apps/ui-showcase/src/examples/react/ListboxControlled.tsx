import * as React from 'react'
import { Listbox } from '@hamur/ui-react/listbox'
import { play } from '../play'

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'mango', label: 'Mango' },
]

export default function ListboxControlledExample() {
  const [value, setValue] = React.useState('banana')
  const [reason, setReason] = React.useState('none')
  return (
    <div className="field">
      <div id="listbox-controlled-label" className="listbox-label">
        Fruit
      </div>
      <Listbox.Root
        className="listbox"
        value={value}
        aria-labelledby="listbox-controlled-label"
        {...play('Root', {
          onValueChange: (next: string, details: { reason: string }) => {
            setValue(next)
            setReason(details.reason)
          },
        })}
      >
        {fruits.map((fruit) => (
          <Listbox.Item
            key={fruit.value}
            value={fruit.value}
            className="listbox-item"
            {...play('Item')}
          >
            <Listbox.ItemIndicator className="listbox-item-indicator" {...play('ItemIndicator')}>
              ✓
            </Listbox.ItemIndicator>
            <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
              {fruit.label}
            </Listbox.ItemText>
          </Listbox.Item>
        ))}
      </Listbox.Root>
      <button className="button" type="button" onClick={() => setValue('mango')}>
        Pick Mango
      </button>
      <p className="muted">
        Value: {value}. Last reason: {reason}
      </p>
    </div>
  )
}
