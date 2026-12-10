import { Listbox } from '@hamur/ui-react/listbox'
import { play } from './_play'

const shipping = [
  { value: 'standard', label: 'Standard' },
  { value: 'express', label: 'Express' },
  { value: 'overnight', label: 'Overnight' },
]
const days = [
  { value: 'monday', label: 'Monday' },
  { value: 'tuesday', label: 'Tuesday' },
  { value: 'saturday', label: 'Saturday', disabled: true },
  { value: 'sunday', label: 'Sunday', disabled: true },
]

export default function ListboxDisabledExample() {
  return (
    <div className="stack">
      <div className="field">
        <div id="listbox-shipping-label" className="listbox-label">
          Shipping (disabled)
        </div>
        <Listbox.Root
          className="listbox"
          disabled
          defaultValue="standard"
          aria-labelledby="listbox-shipping-label"
          {...play('Root')}
        >
          {shipping.map((item) => (
            <Listbox.Item
              key={item.value}
              value={item.value}
              className="listbox-item"
              {...play('Item')}
            >
              <Listbox.ItemIndicator className="listbox-item-indicator" {...play('ItemIndicator')}>
                ✓
              </Listbox.ItemIndicator>
              <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
                {item.label}
              </Listbox.ItemText>
            </Listbox.Item>
          ))}
        </Listbox.Root>
      </div>
      <div className="field">
        <div id="listbox-day-label" className="listbox-label">
          Delivery day
        </div>
        <Listbox.Root className="listbox" aria-labelledby="listbox-day-label" {...play('Root')}>
          {days.map((item) => (
            <Listbox.Item
              key={item.value}
              value={item.value}
              disabled={item.disabled}
              className="listbox-item"
              {...play('Item')}
            >
              <Listbox.ItemIndicator className="listbox-item-indicator" {...play('ItemIndicator')}>
                ✓
              </Listbox.ItemIndicator>
              <Listbox.ItemText className="listbox-item-text" {...play('ItemText')}>
                {item.label}
              </Listbox.ItemText>
            </Listbox.Item>
          ))}
        </Listbox.Root>
      </div>
    </div>
  )
}
