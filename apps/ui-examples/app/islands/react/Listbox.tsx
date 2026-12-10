import { Listbox } from '@hamur/ui-react/listbox'
import { play } from './_play'

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'blueberry', label: 'Blueberry' },
  { value: 'grape', label: 'Grape', disabled: true },
  { value: 'mango', label: 'Mango' },
  { value: 'pineapple', label: 'Pineapple' },
]

export default function ListboxExample() {
  return (
    <div className="field">
      <div id="listbox-fruit-label" className="listbox-label">
        Favorite fruit
      </div>
      <Listbox.Root
        className="listbox"
        defaultValue="banana"
        aria-labelledby="listbox-fruit-label"
        {...play('Root')}
      >
        {fruits.map((fruit) => (
          <Listbox.Item
            key={fruit.value}
            value={fruit.value}
            disabled={fruit.disabled}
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
    </div>
  )
}
