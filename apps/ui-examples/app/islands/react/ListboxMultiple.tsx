import * as React from 'react'
import { Listbox } from '@hamur/ui-react/listbox'
import { play } from './_play'

const toppings = [
  { value: 'cheese', label: 'Cheese' },
  { value: 'mushrooms', label: 'Mushrooms' },
  { value: 'olives', label: 'Olives' },
  { value: 'onions', label: 'Onions' },
  { value: 'peppers', label: 'Peppers' },
  { value: 'tomatoes', label: 'Tomatoes' },
]

export default function ListboxMultipleExample() {
  const [value, setValue] = React.useState<string[]>(['cheese', 'olives'])
  return (
    <div className="field">
      <div id="listbox-toppings-label" className="listbox-label">
        Toppings
      </div>
      <Listbox.Root
        className="listbox"
        multiple
        value={value}
        aria-labelledby="listbox-toppings-label"
        {...play('Root', { onValueChange: setValue })}
      >
        {toppings.map((topping) => (
          <Listbox.Item
            key={topping.value}
            value={topping.value}
            className="listbox-item"
            {...play('Item')}
          >
            <Listbox.ItemIndicator className="listbox-item-indicator" {...play('ItemIndicator')}>
              ✓
            </Listbox.ItemIndicator>
            <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
              {topping.label}
            </Listbox.ItemText>
          </Listbox.Item>
        ))}
      </Listbox.Root>
      <p className="muted">Selected: {value.join(', ') || 'none'}</p>
    </div>
  )
}
